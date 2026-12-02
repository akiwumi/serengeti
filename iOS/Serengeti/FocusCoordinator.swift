import ActivityKit
import AppIntents
import Foundation
import SwiftUI
import UIKit
import WidgetKit
#if canImport(AlarmKit)
import AlarmKit
#endif

@MainActor
final class FocusCoordinator {
    private var activityWork: Task<Void, Never>?
    private var lastWidget: StudyWidgetSnapshot?
    private var dismissedSession: String?

    func update(_ timer: [String: Any], allowStart: Bool) {
        let previousWork = activityWork
        let id = timer["id"] as? String
        let paused = timer["state"] as? String == "paused"
        let end = (timer["endAt"] as? Double).map { Date(timeIntervalSince1970: $0 / 1000) }
        let running = timer["state"] as? String == "running" && (end ?? .distantPast) > Date()
        let focus = timer["mode"] as? String == "focus"
        writeCrewImage()
        if #available(iOS 26.0, *) {
            let alarmEnd = focus && running ? end : nil
            Task { await FocusReturnAlarm.shared.update(sessionID: id, end: alarmEnd) }
        }
        activityWork = Task {
            await previousWork?.value
            let active = Activity<FocusActivityAttributes>.activities
            for activity in active where activity.attributes.sessionID != id || !focus || !(running || paused) {
                let final = FocusActivityAttributes.ContentState(deadline: nil, remaining: 0, ended: true)
                await activity.end(ActivityContent(state: final, staleDate: nil), dismissalPolicy: .immediate)
            }
            guard focus, running || paused, let id, ActivityAuthorizationInfo().areActivitiesEnabled else { return }
            let task = [timer["subject"] as? String, timer["topic"] as? String].compactMap { $0 }.filter { !$0.isEmpty }
            let state = FocusActivityAttributes.ContentState(deadline: running ? end : nil,
                remaining: Int((timer["left"] as? Double ?? 0).rounded(.up)), ended: false,
                started: nil, duration: (timer["duration"] as? Double).map { Int($0) },
                task: task.isEmpty ? nil : task.joined(separator: " · "))
            let content = ActivityContent(state: state, staleDate: running ? end : nil)
            if let activity = active.first(where: { $0.attributes.sessionID == id }) {
                await activity.update(content)
            } else if running, allowStart, dismissedSession != id {
                dismissedSession = id
                _ = try? Activity.request(attributes: FocusActivityAttributes(sessionID: id), content: content, pushType: nil)
            }
        }
    }

    func updateWidget(_ summary: [String: Any]) {
        let next = summary["next"] as? [String: Any]
        let family = summary["family"] as? [String: Any]
        writeCalfImage(species: family?["species"] as? String, stage: family?["stage"] as? String)
        let snapshot = StudyWidgetSnapshot(updated: Date(), nextDate: (next?["start"] as? Double).map {
            Date(timeIntervalSince1970: $0 / 1000)
        }, blockID: next?["id"] as? String, familyStage: family?["stage"] as? String, familySpecies: family?["species"] as? String)
        if let lastWidget, lastWidget.blockID == snapshot.blockID, lastWidget.nextDate == snapshot.nextDate,
           lastWidget.familyStage == snapshot.familyStage, lastWidget.familySpecies == snapshot.familySpecies,
           snapshot.updated.timeIntervalSince(lastWidget.updated) < 3600 { return }
        if let defaults = UserDefaults(suiteName: StudyWidgetSnapshot.group),
           let data = try? JSONEncoder().encode(snapshot) {
            defaults.set(data, forKey: StudyWidgetSnapshot.key)
            lastWidget = snapshot
            WidgetCenter.shared.reloadAllTimelines()
        }
    }

    private var calfKey: String?
    private var crewWritten = false

    /// A wide band of the ranger and the animals from the timer wallpaper, for the Live Activity background.
    func writeCrewImage() {
        guard !crewWritten, let target = StudyWidgetSnapshot.crewImageURL,
              let source = Bundle.main.resourceURL?.appendingPathComponent("Prototype/assets/wallpaper.jpg"),
              let image = UIImage(contentsOfFile: source.path), let cg = image.cgImage else { return }
        // The portrait wallpaper (852 x 1846): the faces sit between 45% and 72% of its height.
        let width = CGFloat(cg.width), height = CGFloat(cg.height)
        let crop = CGRect(x: 0, y: height * 0.45, width: width, height: min(width * 0.5, height * 0.55))
        guard let band = cg.cropping(to: crop) else { return }
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let size = CGSize(width: 640, height: 640 * crop.height / crop.width)
        let small = UIGraphicsImageRenderer(size: size, format: format).image { _ in
            UIImage(cgImage: band).draw(in: CGRect(origin: .zero, size: size))
        }
        guard let data = small.jpegData(compressionQuality: 0.72) else { return }
        try? data.write(to: target, options: .atomic)
        crewWritten = true
    }

    /// Crops the calf from the bundled art into a small picture the Lock Screen can show.
    func writeCalfImage(species: String?, stage: String?) {
        let folder = ["giraffe": "masai-giraffe", "elephant": "elephant"][species ?? ""] ?? "plains-zebra"
        let file = ["Juvenile": "04-teenager", "Adult": "05-mom"][stage ?? ""] ?? "01-baby"
        let key = folder + "/" + file
        guard key != calfKey, let target = StudyWidgetSnapshot.calfImageURL,
              let source = Bundle.main.resourceURL?.appendingPathComponent("Prototype/assets/families/\(key).png"),
              let image = UIImage(contentsOfFile: source.path), let cg = image.cgImage else { return }
        // The art stands at the bottom of a 480 × 584 canvas; keep the square around the animal.
        let scale = CGFloat(cg.width) / 480
        let crop = file == "01-baby" ? CGRect(x: 110, y: 324, width: 250, height: 250)
            : CGRect(x: 40, y: 164, width: 410, height: 410)
        guard let cropped = cg.cropping(to: crop.applying(CGAffineTransform(scaleX: scale, y: scale))) else { return }
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let small = UIGraphicsImageRenderer(size: CGSize(width: 120, height: 120), format: format).image { _ in
            UIImage(cgImage: cropped).draw(in: CGRect(x: 0, y: 0, width: 120, height: 120))
        }
        guard let data = small.pngData() else { return }
        try? data.write(to: target, options: .atomic)
        calfKey = key
    }
}

// MARK: - Bring the user back when focus ends

#if canImport(AlarmKit)
@available(iOS 26.0, *)
struct FocusAlarmData: AlarmMetadata {}

/// The alarm's "Open Serengeti" button. Opening the app shows the radio report for the session.
@available(iOS 26.0, *)
struct OpenSerengetiIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Open Serengeti"
    static let openAppWhenRun = true

    @Parameter(title: "Alarm")
    var alarmID: String

    init() { alarmID = "" }
    init(alarmID: String) { self.alarmID = alarmID }

    @MainActor
    func perform() async throws -> some IntentResult {
        StudyDeepLinks.shared.open("focus-done")
        return .result()
    }
}

/// When a focus session finishes, iOS shows a full alert on the Lock Screen with
/// "Open Serengeti", which unlocks into the app. One alarm per running session.
@available(iOS 26.0, *)
@MainActor
final class FocusReturnAlarm {
    static let shared = FocusReturnAlarm()
    private var current: (session: String, end: Date, alarm: UUID)?

    func update(sessionID: String?, end: Date?) async {
        if let current, current.session == sessionID, let end, abs(current.end.timeIntervalSince(end)) < 1 { return }
        let manager = AlarmManager.shared
        for alarm in (try? manager.alarms) ?? [] { try? manager.cancel(id: alarm.id) }
        current = nil
        guard let sessionID, let end, end.timeIntervalSinceNow > 5 else { return }
        if manager.authorizationState == .notDetermined { _ = try? await manager.requestAuthorization() }
        guard manager.authorizationState == .authorized else { return }
        let alert = AlarmPresentation.Alert(
            title: "Focus complete",
            stopButton: AlarmButton(text: "Done", textColor: .white, systemImageName: "checkmark"),
            secondaryButton: AlarmButton(text: "Open Serengeti", textColor: .white, systemImageName: "leaf.fill"),
            secondaryButtonBehavior: .custom)
        let attributes = AlarmAttributes<FocusAlarmData>(presentation: AlarmPresentation(alert: alert),
            metadata: FocusAlarmData(), tintColor: Color(red: 0.75, green: 0.38, blue: 0.23))
        let id = UUID()
        let configuration = AlarmManager.AlarmConfiguration<FocusAlarmData>.alarm(
            schedule: .fixed(end), attributes: attributes,
            secondaryIntent: OpenSerengetiIntent(alarmID: id.uuidString), sound: .default)
        do {
            _ = try await manager.schedule(id: id, configuration: configuration)
            current = (sessionID, end, id)
        } catch {}
    }
}
#endif
