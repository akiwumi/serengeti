import DeviceActivity
import FamilyControls
import ManagedSettings
import SwiftUI

@MainActor
final class StudyShield {
    private let settings = ManagedSettingsStore(named: .init("serengeti-focus"))
    private let center = DeviceActivityCenter()
    private let shared = UserDefaults(suiteName: StudyWidgetSnapshot.group)
    private var requestedID = UserDefaults.standard.string(forKey: "study-shield-requested")

    var available: Bool {
        (Bundle.main.object(forInfoDictionaryKey: "StudyShieldEnabled") as? String) == "YES" &&
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: StudyWidgetSnapshot.group) != nil
    }

    func select(timer: [String: Any], presenter: UIViewController, current: @escaping () -> [String: Any],
                complete: @escaping (String) -> Void) {
        guard available else { complete("unavailable"); return }
        Task { [weak self] in
            do {
                try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
            } catch { complete("denied"); return }
            guard AuthorizationCenter.shared.authorizationStatus == .approved else { complete("denied"); return }
            let defaults = UserDefaults.standard
            let selection = defaults.data(forKey: "study-shield-selection").flatMap {
                try? JSONDecoder().decode(FamilyActivitySelection.self, from: $0)
            } ?? FamilyActivitySelection()
            let picker = UIHostingController(rootView: ShieldPicker(selection: selection,
                allowlist: defaults.bool(forKey: "study-shield-allowlist")) { [weak self] value, allowlist in
                    presenter.dismiss(animated: true)
                    guard let self, let value else { complete("cancelled"); return }
                    guard self.valid(value, allowlist: allowlist) else { complete("empty"); return }
                    let active = current()
                    guard let id = timer["id"] as? String, active["id"] as? String == id,
                          active["state"] as? String == "running" else { complete("duration"); return }
                    defaults.set(try? JSONEncoder().encode(value), forKey: "study-shield-selection")
                    defaults.set(allowlist, forKey: "study-shield-allowlist")
                    defaults.set(id, forKey: "study-shield-requested")
                    self.requestedID = id
                    if self.update(timer: active) { complete("ok") }
                    else { self.release(); complete("duration") }
                })
            picker.isModalInPresentation = true
            presenter.present(picker, animated: true)
        }
    }

    /// True once the user has chosen the apps that stay open (Messages, WhatsApp, their music app). From then on
    /// every focus session shields everything else automatically. iOS never shields the Phone app.
    var allowlistReady: Bool {
        UserDefaults.standard.bool(forKey: "study-shield-auto") &&
        UserDefaults.standard.data(forKey: "study-shield-selection") != nil
    }

    func chooseAllowlist(presenter: UIViewController, current: @escaping () -> [String: Any],
                         complete: @escaping (String) -> Void) {
        guard available else { complete("unavailable"); return }
        Task { [weak self] in
            do {
                try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
            } catch { complete("denied"); return }
            guard AuthorizationCenter.shared.authorizationStatus == .approved else { complete("denied"); return }
            let defaults = UserDefaults.standard
            let selection = defaults.data(forKey: "study-shield-selection").flatMap {
                try? JSONDecoder().decode(FamilyActivitySelection.self, from: $0)
            } ?? FamilyActivitySelection()
            let picker = UIHostingController(rootView: AllowlistPicker(selection: selection) { [weak self] value in
                presenter.dismiss(animated: true)
                guard let self, let value else { complete("cancelled"); return }
                defaults.set(try? JSONEncoder().encode(value), forKey: "study-shield-selection")
                defaults.set(true, forKey: "study-shield-allowlist")
                defaults.set(true, forKey: "study-shield-auto")
                self.update(timer: current())
                complete("ok")
            })
            picker.isModalInPresentation = true
            presenter.present(picker, animated: true)
        }
    }

    func disableAuto() {
        UserDefaults.standard.set(false, forKey: "study-shield-auto")
        release()
    }

    @discardableResult
    func update(timer: [String: Any]) -> Bool {
        guard available else { return false }
        let id = timer["id"] as? String
        let state = timer["state"] as? String
        if requestedID == nil, shared?.string(forKey: "study-shield-session") == id { requestedID = id }
        guard AuthorizationCenter.shared.authorizationStatus == .approved,
              let id, requestedID == id || allowlistReady, timer["mode"] as? String == "focus" else { release(); return false }
        guard state == "running", let timestamp = timer["endAt"] as? Double else {
            let resume = state == "paused"
            release(clearRequest: !resume)
            return false
        }
        let end = Date(timeIntervalSince1970: timestamp / 1000)
        let endRounded = Date(timeIntervalSince1970: floor(end.timeIntervalSince1970))
        let now = Date()
        if shared?.string(forKey: "study-shield-session") == id,
           shared?.double(forKey: "study-shield-end") == endRounded.timeIntervalSince1970,
           endRounded > now { return true }
        release(clearRequest: false)
        guard endRounded.timeIntervalSince(now) >= 30,
              let data = UserDefaults.standard.data(forKey: "study-shield-selection"),
              let selection = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data) else { return false }
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(secondsFromGMT: 0)!
        let components: Set<Calendar.Component> = [.calendar, .timeZone, .year, .month, .day, .hour, .minute, .second]
        let minimum = now.addingTimeInterval(15 * 60 + 2)
        let intervalEnd = max(endRounded, minimum)
        let padding = Int(intervalEnd.timeIntervalSince(endRounded).rounded())
        let schedule = DeviceActivitySchedule(intervalStart: cal.dateComponents(components, from: now),
            intervalEnd: cal.dateComponents(components, from: intervalEnd), repeats: false,
            warningTime: padding > 0 ? DateComponents(second: padding) : nil)
        guard let interval = schedule.nextInterval, abs(interval.end.timeIntervalSince(intervalEnd)) <= 1 else { return false }
        let activity = DeviceActivityName("study-focus:\(id)")
        do {
            try center.startMonitoring(activity, during: schedule)
        } catch { return false }
        shared?.set(id, forKey: "study-shield-session")
        shared?.set(endRounded.timeIntervalSince1970, forKey: "study-shield-end")
        if UserDefaults.standard.bool(forKey: "study-shield-allowlist") {
            settings.shield.applicationCategories = .all(except: selection.applicationTokens)
            settings.shield.webDomainCategories = .all(except: selection.webDomainTokens)
        } else {
            settings.shield.applications = selection.applicationTokens
            settings.shield.webDomains = selection.webDomainTokens
            if !selection.categoryTokens.isEmpty {
                settings.shield.applicationCategories = .specific(selection.categoryTokens)
                settings.shield.webDomainCategories = .specific(selection.categoryTokens)
            }
        }
        return true
    }

    func release(clearRequest: Bool = true) {
        if clearRequest {
            requestedID = nil
            UserDefaults.standard.removeObject(forKey: "study-shield-requested")
        }
        guard available else { return }
        let id = shared?.string(forKey: "study-shield-session")
        shared?.removeObject(forKey: "study-shield-session")
        shared?.removeObject(forKey: "study-shield-end")
        settings.clearAllSettings()
        if let id { center.stopMonitoring([DeviceActivityName("study-focus:\(id)")]) }
    }

    private func valid(_ selection: FamilyActivitySelection, allowlist: Bool) -> Bool {
        if allowlist { return !selection.applicationTokens.isEmpty }
        return !selection.applicationTokens.isEmpty || !selection.categoryTokens.isEmpty || !selection.webDomainTokens.isEmpty
    }
}

private struct ShieldPicker: View {
    @State var selection: FamilyActivitySelection
    @State var allowlist: Bool
    @State private var choosing = false
    var complete: (FamilyActivitySelection?, Bool) -> Void

    var body: some View {
        NavigationStack {
            Form {
                Toggle("Allow only selected study tools", isOn: $allowlist)
                Text(allowlist ? "Choose your essential apps, including your reader or browser." : "Choose the distractions to block. Leave your study tools unselected.")
                Button("Choose apps and websites") { choosing = true }
                Text("Blocking ends when this session pauses, ends, or reaches its deadline.")
                    .foregroundStyle(.secondary)
            }
            .navigationTitle("App blocking")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { complete(nil, allowlist) } }
                ToolbarItem(placement: .confirmationAction) { Button("Apply") { complete(selection, allowlist) } }
            }
            .familyActivityPicker(isPresented: $choosing, selection: $selection)
        }
    }
}

private struct AllowlistPicker: View {
    @State var selection: FamilyActivitySelection
    @State private var choosing = false
    var complete: (FamilyActivitySelection?) -> Void

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Label("Phone calls always come through.", systemImage: "phone.fill")
                    Label("Choose Messages and WhatsApp so they stay open too.", systemImage: "message.fill")
                    Label("Add your music app, like Spotify or Apple Music, to change songs while you focus.", systemImage: "music.note")
                    Label("Every other app waits until your focus ends.", systemImage: "leaf.fill")
                }
                Section {
                    Button("Choose apps that stay open") { choosing = true }
                    if !selection.applicationTokens.isEmpty {
                        Text("\(selection.applicationTokens.count) chosen").foregroundStyle(.secondary)
                    }
                } footer: {
                    Text("In the list, open Social for WhatsApp, Entertainment for Spotify, and search for Messages and Music. Music you start keeps playing either way. Blocking ends when the timer pauses, ends or runs out.")
                }
            }
            .navigationTitle("During focus")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { complete(nil) } }
                ToolbarItem(placement: .confirmationAction) { Button("Done") { complete(selection) } }
            }
            .familyActivityPicker(isPresented: $choosing, selection: $selection)
        }
    }
}
