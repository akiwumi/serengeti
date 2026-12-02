// Serengeti prototype app (iPhone only).
// Hosts the 3D game from ../Prototype in a WKWebView, served from the app bundle
// through a custom URL scheme so ES modules, fetch and storage all work offline.
// The "native" bridge gives the game local notifications for the focus timer,
// keep-awake during focus, haptics, daily study reminders and App Store purchases (StoreKit 2).
import AVFoundation
import StoreKit
import SwiftUI
import UIKit
import UniformTypeIdentifiers
import UserNotifications
import WebKit

@main
struct SerengetiApp: App {
    init() {
        // Game sounds mix with music from other apps instead of stopping it,
        // and stay quiet when the silent switch is on.
        try? AVAudioSession.sharedInstance().setCategory(.ambient, mode: .default, options: [.mixWithOthers])
        try? AVAudioSession.sharedInstance().setActive(true)
        _ = StudyNotifications.shared
    }
    var body: some Scene {
        WindowGroup {
            GameView()
                .ignoresSafeArea(.container)
                .background(Color(red: 0.91, green: 0.86, blue: 0.77))
                .statusBarHidden(false)
                .onOpenURL { StudyDeepLinks.shared.open($0) }
        }
    }
}

struct GameView: UIViewRepresentable {
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    func makeCoordinator() -> NativeBridge { NativeBridge() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("--study-ui-test") { config.websiteDataStore = .nonPersistent() }
        #endif
        config.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: BundleSchemeHandler.scheme)
        config.userContentController.add(context.coordinator, name: "native")
        let textSize = UIFont.preferredFont(forTextStyle: .body).pointSize
        let typography = "document.documentElement.style.fontSize = '\(textSize)px';"
        config.userContentController.addUserScript(WKUserScript(
            source: "document.addEventListener('DOMContentLoaded', () => { \(typography) });",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        #if DEBUG
        // forward page errors to the Xcode console while developing
        let js = """
        (function(){ const send = (m) => { try { webkit.messageHandlers.native.postMessage({ type: 'log', msg: String(m) }); } catch (e) {} };
          window.addEventListener('error', e => send('error: ' + e.message + ' @ ' + e.filename + ':' + e.lineno));
          window.addEventListener('unhandledrejection', e => send('rejection: ' + (e.reason && (e.reason.stack || e.reason))));
          const ce = console.error; console.error = function(...a){ send('console.error: ' + a.join(' ')); ce.apply(console, a); };
          document.addEventListener('DOMContentLoaded', () => send('loaded ' + location.href)); })();
        """
        config.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if StudyDeviceSmoke.enabled {
            try? FileManager.default.removeItem(at: StudyDeviceSmoke.resultURL)
            config.userContentController.addUserScript(WKUserScript(
                source: StudyDeviceSmoke.script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        #endif
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []

        let web = WKWebView(frame: .zero, configuration: config)
        context.coordinator.web = web
        web.uiDelegate = context.coordinator
        web.navigationDelegate = context.coordinator
        web.isOpaque = false
        web.backgroundColor = UIColor(red: 0.91, green: 0.86, blue: 0.77, alpha: 1)
        web.scrollView.isScrollEnabled = false
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        // An app, not a page: quick double taps on buttons must never zoom the interface.
        web.scrollView.minimumZoomScale = 1
        web.scrollView.maximumZoomScale = 1
        web.scrollView.pinchGestureRecognizer?.isEnabled = false
        web.allowsLinkPreview = false
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true }
        #endif
        web.load(URLRequest(url: URL(string: "\(BundleSchemeHandler.scheme)://app/index.html")!))
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        _ = dynamicTypeSize
        let points = UIFont.preferredFont(forTextStyle: .body).pointSize
        uiView.evaluateJavaScript("document.documentElement?.style.setProperty('font-size', '\(points)px');")
    }
}

/// Serves files from the bundled Prototype folder at serengeti://app/...
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "serengeti"
    private let root = Bundle.main.resourceURL!.appendingPathComponent("Prototype").standardizedFileURL
    private let types = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "mjs": "text/javascript; charset=utf-8", "json": "application/json",
                         "png": "image/png", "jpg": "image/jpeg", "svg": "image/svg+xml", "css": "text/css", "md": "text/plain"]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        let path = url.path.isEmpty || url.path == "/" ? "index.html" : String(url.path.dropFirst())
        let file = root.appendingPathComponent(path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            print("[serengeti] missing \(url.absoluteString)")
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let mime = types[file.pathExtension.lowercased()] ?? "application/octet-stream"
        let headers = ["Content-Type": mime, "Content-Length": "\(data.count)", "Cache-Control": "no-store"]
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

/// Messages from the game: timer notifications, reminders, keep-awake, haptics and the App Store.
/// Requests that carry a `rid` get an answer through window.__nativeReply(rid, payload).
final class NativeBridge: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    weak var web: WKWebView?
    private var updates: Task<Void, Never>?
    private let focus = FocusCoordinator()
    private let calendar = StudyCalendar()
    private let materials = StudyMaterials()
    private var readyForPurchases = false
    private let sync = StudySync()
    private let copatrol = StudyCoPatrol()
    private let shield = StudyShield()
    private var currentTimer: [String: Any] = [:]
    private var readyForRoutes = false
    private let study = StudyRepositoryAccess.shared
    private let fixture: Bool = {
        #if DEBUG
        ProcessInfo.processInfo.arguments.contains("--study-ui-test")
        #else
        false
        #endif
    }()

    override init() {
        super.init()
        StudyDeepLinks.shared.receive = { [weak self] route in
            guard let self, self.readyForRoutes else { return }
            StudyDeepLinks.shared.pending = nil
            self.event(["type": "studyRoute", "route": route])
        }
        guard !fixture else { return }
        // purchases approved later (Ask to Buy, interrupted purchases) arrive here
        updates = Task { [weak self] in
            for await result in Transaction.updates {
                guard case .verified(let tx) = result else { continue }
                if tx.revocationDate != nil { await tx.finish() }
                else if self?.readyForPurchases == true { self?.deliver(tx) }
            }
        }
    }
    deinit { updates?.cancel() }

    // Permission is asked for the first time a timer or reminder is set, when the reason is obvious.
    private func withPermission(_ then: @escaping () -> Void) {
        let center = UNUserNotificationCenter.current()
        center.getNotificationSettings { settings in
            if settings.authorizationStatus == .notDetermined {
                center.requestAuthorization(options: [.alert, .sound]) { granted, _ in if granted { then() } }
            } else if settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional {
                then()
            }
        }
    }

    private func js(_ fn: String, _ args: [Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: args), let list = String(data: data, encoding: .utf8) else { return }
        DispatchQueue.main.async { self.web?.evaluateJavaScript("\(fn) && \(fn)(...\(list))") }
    }
    private func reply(_ rid: Any?, _ payload: [String: Any]) { if let rid { js("window.__nativeReply", [rid, payload]) } }
    private func event(_ payload: [String: Any]) { js("window.__nativeEvent", [payload]) }
    private func deliver(_ transaction: StoreKit.Transaction) {
        event(["type": "purchased", "product": transaction.productID, "transaction": String(transaction.id)])
    }

    private var presenter: UIViewController? {
        guard var controller = web?.window?.rootViewController else { return nil }
        while let presented = controller.presentedViewController { controller = presented }
        return controller
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigation: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if navigation.request.url?.scheme == BundleSchemeHandler.scheme,
           navigation.request.url?.host == "app" { decisionHandler(.allow) }
        else { decisionHandler(.cancel) }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let body = message.body as? [String: Any], let type = body["type"] as? String else { return }
        let center = UNUserNotificationCenter.current()
        let rid = body["rid"]
        switch type {
        case "copatrolAvailable":
            Task { reply(rid, ["available": await copatrol.available]) }
        case "copatrolRequest":
            guard let action = body["action"] as? String, let data = body["parameters"] as? [String: Any] else {
                reply(rid, ["status": "error"]); return
            }
            Task {
                do { reply(rid, try await copatrol.call(action, data: data)) }
                catch { reply(rid, ["status": "error"]) }
            }
        case "copatrolShare":
            guard let code = body["code"] as? String, code.range(of: "^[a-zA-Z0-9_-]{43}$", options: .regularExpression) != nil,
                  let presenter else { return }
            let link = StudyWidgetSnapshot.route("invite", id: code)
            let sheet = UIActivityViewController(activityItems: ["Join my Serengeti study co-patrol. Invite code: \(code)", link], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = presenter.view
            presenter.present(sheet, animated: true)
        case "studyCloudAvailable":
            reply(rid, ["available": sync.cloudConfigured])
        case "studyCloudDownload":
            Task {
                do {
                    reply(rid, ["status": "ok", "backup": try await sync.download() as Any? ?? NSNull()])
                } catch { reply(rid, ["status": "error"]) }
            }
        case "studyCloudUpload":
            guard let backup = body["backup"] as? String else { reply(rid, ["status": "error"]); return }
            Task {
                do {
                    try await sync.upload(backup)
                    reply(rid, ["status": "ok"])
                } catch { reply(rid, ["status": "error"]) }
            }
        case "studyExport":
            guard let backup = body["backup"] as? String, let presenter else { reply(rid, ["status": "error"]); return }
            do {
                try sync.export(backup, from: presenter)
                reply(rid, ["status": "ok"])
            } catch { reply(rid, ["status": "error"]) }
        case "studyImport":
            guard let presenter else { reply(rid, ["status": "error"]); return }
            materials.pick(types: [.json], presenting: presenter) { [weak self] url in
                guard let self else { return }
                guard let url else { self.reply(rid, ["status": "cancelled"]); return }
                let scoped = url.startAccessingSecurityScopedResource()
                defer { if scoped { url.stopAccessingSecurityScopedResource() } }
                do {
                    self.reply(rid, ["status": "ok", "backup": try StudySync.read(url)])
                } catch { self.reply(rid, ["status": "error"]) }
            }
        case "studyRoute":
            readyForRoutes = true
            let route = StudyDeepLinks.shared.pending
            StudyDeepLinks.shared.pending = nil
            reply(rid, ["route": route as Any? ?? NSNull()])
        case "focusStatus":
            guard !fixture else { return }
            if let timer = body["timer"] as? [String: Any] {
                currentTimer = timer
                focus.update(timer, allowStart: body["allowStart"] as? Bool ?? true)
                let blocking = shield.update(timer: timer)
                event(["type": "studyShield", "blocking": blocking])
            }
        case "otherAudio":
            // Music or a podcast from another app (Spotify, Apple Music…) is playing right now.
            let session = AVAudioSession.sharedInstance()
            reply(rid, ["playing": session.isOtherAudioPlaying || session.secondaryAudioShouldBeSilencedHint])
        case "studyShieldAvailable":
            reply(rid, ["available": shield.available, "ready": shield.allowlistReady])
        case "studyShieldAllowlist":
            guard let presenter else { reply(rid, ["status": "unavailable"]); return }
            shield.chooseAllowlist(presenter: presenter, current: { [weak self] in self?.currentTimer ?? [:] }) { [weak self] status in
                guard let self else { return }
                self.reply(rid, ["status": status])
                self.event(["type": "studyShield", "blocking": self.shield.update(timer: self.currentTimer)])
            }
        case "studyShieldAuto":
            if body["on"] as? Bool == false { shield.disableAuto() }
            reply(rid, ["ready": shield.allowlistReady])
        case "focusLock":
            // In-app focus lock: dim the screen and let auto-lock turn it off, so the
            // countdown carries on from the Lock Screen Live Activity.
            let on = body["on"] as? Bool ?? false
            DispatchQueue.main.async { FocusDimmer.shared.set(on, screen: self.web?.window?.windowScene?.screen) }
        case "studyShieldSelect":
            guard currentTimer["state"] as? String == "running", let presenter else { reply(rid, ["status": "unavailable"]); return }
            shield.select(timer: currentTimer, presenter: presenter, current: { [weak self] in self?.currentTimer ?? [:] }) { [weak self] status in
                self?.reply(rid, ["status": status])
            }
        case "studyShieldRelease":
            shield.release()
            reply(rid, ["status": "ok"])
        case "notificationPermission":
            Task {
                let granted = await StudyNotifications.shared.permission()
                reply(rid, ["status": granted ? "ok" : "denied"])
            }
        case "studySummary":
            guard !fixture else { return }
            StudyNotifications.shared.refresh(body)
            focus.updateWidget(body)
        case "openLink":
            if let value = body["url"] as? String, let url = URL(string: value),
               ["http", "https"].contains(url.scheme ?? ""), url.host != nil, url.user == nil, url.password == nil {
                UIApplication.shared.open(url)
            }
        case "studyCalendar":
            if let start = body["start"] as? Double, start.isFinite, let minutes = body["minutes"] as? Int, let presenter {
                calendar.add(start: Date(timeIntervalSince1970: start / 1000), minutes: minutes, presenting: presenter)
            }
        case "studyCalendarConflicts":
            Task {
                do {
                    let intervals = try await calendar.busyIntervals()
                    reply(rid, ["status": "ok", "intervals": intervals])
                } catch { reply(rid, ["status": "error"]) }
            }
        case "studyPickDocument":
            guard let id = body["id"] as? String, id.count <= 100, let presenter else { reply(rid, ["status": "error"]); return }
            materials.pick(types: [.item], presenting: presenter) { [weak self] url in
                guard let self else { return }
                guard let url else { self.reply(rid, ["status": "cancelled"]); return }
                do {
                    try self.materials.remember(url, as: id)
                    self.reply(rid, ["status": "ok", "label": url.lastPathComponent])
                } catch { self.reply(rid, ["status": "error"]) }
            }
        case "studyOpenDocument":
            let opened = (body["id"] as? String).flatMap { id in presenter.map {
                materials.open(id: id, presenting: $0)
            }} ?? false
            reply(rid, ["status": opened ? "ok" : "missing"])
        case "studyLoad", "studySave", "studyReset":
            let snapshot = body["snapshot"] as? String
            let legacy = body["legacy"] as? String
            Task {
                do {
                    switch type {
                    case "studyLoad":
                        reply(rid, ["status": "ok", "snapshot": try await study.load() as Any? ?? NSNull()])
                    case "studySave":
                        guard let snapshot else { throw StudyRepository.Failure(operation: "payload") }
                        try await study.save(snapshot, legacy: legacy)
                        reply(rid, ["status": "ok"])
                    default:
                        try await study.reset()
                        if !fixture {
                            await StudyNotifications.shared.reset()
                            shield.release()
                            focus.update([:], allowStart: false)
                        }
                        reply(rid, ["status": "ok"])
                    }
                } catch {
                    reply(rid, ["status": "error"])
                }
            }
        case "schedule":
            let id = body["id"] as? String ?? "timer"
            let seconds = max(1, (body["seconds"] as? NSNumber)?.doubleValue ?? 60)
            StudyNotifications.shared.schedule(id: id, seconds: seconds, title: body["title"] as? String ?? "Serengeti",
                body: body["body"] as? String ?? "", route: body["route"] as? String ?? "today",
                sound: body["sound"] as? Bool ?? true, alert: body["alert"] as? Bool ?? true,
                badge: body["badge"] as? Int)
        case "cancel":
            StudyNotifications.shared.cancel(body["id"] as? String ?? "timer")
        case "remind":
            // daily study reminders at "HH:mm" times chosen in onboarding
            let times = body["times"] as? [String] ?? []
            center.getPendingNotificationRequests { pending in
                center.removePendingNotificationRequests(withIdentifiers: pending.map(\.identifier).filter { $0.hasPrefix("remind-") })
                guard !times.isEmpty else { return }
                let content = UNMutableNotificationContent()
                content.title = body["title"] as? String ?? "Time to focus"
                content.body = body["body"] as? String ?? ""
                content.sound = .default
                self.withPermission {
                    for t in times {
                        let parts = t.split(separator: ":").compactMap { Int($0) }
                        guard parts.count == 2 else { continue }
                        let when = DateComponents(hour: parts[0], minute: parts[1])
                        center.add(UNNotificationRequest(identifier: "remind-\(t)", content: content,
                                                         trigger: UNCalendarNotificationTrigger(dateMatching: when, repeats: true)))
                    }
                }
            }
        case "keepAwake":
            let on = body["on"] as? Bool ?? false
            DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = on }
        case "log":
            print("[web] \(body["msg"] as? String ?? "")")
        #if DEBUG
        case "studySmokeResult":
            if StudyDeviceSmoke.enabled, let result = body["result"] as? String {
                try? result.write(to: StudyDeviceSmoke.resultURL, atomically: true, encoding: .utf8)
                print("[serengeti smoke] \(result)")
            }
        #endif
        case "haptic":
            DispatchQueue.main.async {
                if (body["kind"] as? String) == "success" {
                    UINotificationFeedbackGenerator().notificationOccurred(.success)
                } else {
                    UIImpactFeedbackGenerator(style: .light).impactOccurred()
                }
            }
        case "products":
            let ids = body["ids"] as? [String] ?? []
            Task {
                let list = (try? await Product.products(for: ids)) ?? []
                reply(rid, ["products": list.map { ["id": $0.id, "price": $0.displayPrice, "name": $0.displayName] }])
            }
        case "purchase":
            let id = body["id"] as? String ?? ""
            Task { reply(rid, await purchase(id)) }
        case "storeReady":
            guard !fixture else { return }
            readyForPurchases = true
            Task {
                for await result in Transaction.unfinished {
                    if case .verified(let transaction) = result, transaction.revocationDate == nil { deliver(transaction) }
                }
            }
        case "finishPurchase":
            guard let id = (body["transaction"] as? String).flatMap(UInt64.init) else { return }
            Task {
                for await result in Transaction.unfinished {
                    if case .verified(let transaction) = result, transaction.id == id { await transaction.finish(); return }
                }
            }
        case "restore":
            Task {
                do { try await AppStore.sync() }
                catch { reply(rid, ["status": "error"]); return }
                var ids: [String] = []
                for await result in Transaction.currentEntitlements { if case .verified(let tx) = result { ids.append(tx.productID) } }
                reply(rid, ["status": "ok", "entitlements": ids])
            }
        default:
            break
        }
    }

    /// Buys one product through the App Store sheet. Seeds are only credited for verified transactions.
    private func purchase(_ id: String) async -> [String: Any] {
        guard let product = try? await Product.products(for: [id]).first else { return ["status": "unavailable"] }
        do {
            switch try await product.purchase() {
            case .success(.verified(let tx)):
                return ["status": "purchased", "product": tx.productID, "transaction": String(tx.id)]
            case .success(.unverified):
                return ["status": "failed", "reason": "unverified"]
            case .userCancelled:
                return ["status": "cancelled"]
            case .pending:
                return ["status": "pending"]
            @unknown default:
                return ["status": "failed"]
            }
        } catch {
            return ["status": "failed", "reason": error.localizedDescription]
        }
    }
}

/// Native alert and confirm sheets for the page (WKWebView shows none without a UI delegate).
extension NativeBridge: WKUIDelegate {
    private func present(_ alert: UIAlertController, from web: WKWebView) -> Bool {
        var top = web.window?.rootViewController
        while let next = top?.presentedViewController { top = next }
        guard let top, top.viewIfLoaded?.window != nil, !(top is UIAlertController) else { return false }
        top.present(alert, animated: true)
        return true
    }
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        if !present(a, from: webView) { completionHandler() }
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        if !present(a, from: webView) { completionHandler(false) }
    }
    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        let a = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
        a.addTextField { $0.text = defaultText }
        a.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(nil) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(a.textFields?.first?.text) })
        if !present(a, from: webView) { completionHandler(nil) }
    }
}

#if DEBUG
private enum StudyDeviceSmoke {
    static let enabled = ProcessInfo.processInfo.arguments.contains("--study-device-smoke") &&
        ProcessInfo.processInfo.arguments.contains("--study-ui-test")
    static let resultURL = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("SerengetiStudySmoke.txt")

    static let script = #"""
    document.addEventListener('DOMContentLoaded', async () => {
      const results = [];
      const waitFor = async (selector, expected) => {
        const deadline = Date.now() + 15000;
        while (Date.now() < deadline) {
          const item = document.querySelector(selector);
          if (item && item.getClientRects().length && (!expected || item.textContent.trim() === expected)) return item;
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        throw new Error('Timed out waiting for ' + (expected || selector));
      };
      const paint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const go = async (destination, heading) => {
        const started = performance.now();
        (await waitFor('[data-destination="' + destination + '"]')).click();
        await waitFor('#study-shell h1', heading);
        await paint();
        results.push(heading + ' ' + Math.round(performance.now() - started) + ' ms');
      };
      const report = lines => webkit.messageHandlers.native.postMessage({ type: 'studySmokeResult', result: lines.join('\n') });
      try {
        await waitFor('#study-shell h1', 'Today');
        for (let count = 0; count < 3; count++) {
          await go('plan', 'Plan');
          await go('reserve', 'Reserve');
          await go('today', 'Today');
        }
        await go('reserve', 'Reserve');
        (await waitFor('[data-action="explore"]')).click();
        const back = await waitFor('#reserve-tools button');
        await paint();
        back.click();
        await waitFor('#study-shell h1', 'Reserve');
        results.push('Opened and left 3D Reserve');
        await go('today', 'Today');
        (await waitFor('[data-form="quick"] button')).click();
        await waitFor('#study-shell h1', 'Focus');
        (await waitFor('[data-action="pause"]')).click();
        await waitFor('[data-action="resume"]');
        results.push('Started and paused a persisted focus timer');
        report(['PASS', ...results]);
      } catch (error) {
        report(['FAIL', error.message, ...results]);
      }
    });
    """#
}
#endif

/// Dims the display while the in-app focus lock is up and restores it afterwards.
@MainActor
final class FocusDimmer {
    static let shared = FocusDimmer()
    private var saved: CGFloat?
    private weak var screen: UIScreen?

    private init() {
        NotificationCenter.default.addObserver(forName: UIApplication.willResignActiveNotification, object: nil, queue: .main) { _ in
            MainActor.assumeIsolated { FocusDimmer.shared.set(false, screen: nil) }
        }
    }

    func set(_ on: Bool, screen: UIScreen?) {
        if on, let screen {
            if saved == nil { saved = screen.brightness }
            self.screen = screen
            UIApplication.shared.isIdleTimerDisabled = false
            screen.brightness = min(screen.brightness, 0.12)
        } else if let saved, let target = screen ?? self.screen {
            target.brightness = saved
            self.saved = nil
        }
    }
}
