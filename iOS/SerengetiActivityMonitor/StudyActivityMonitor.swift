import DeviceActivity
import Foundation
import ManagedSettings

/// Releases the focus shield when the session ends, even if Serengeti isn't running.
/// Short sessions use a padded 15-minute interval, so the warning callback marks the real end.
final class StudyActivityMonitor: DeviceActivityMonitor {
    override func intervalWillEndWarning(for activity: DeviceActivityName) {
        super.intervalWillEndWarning(for: activity)
        releaseIfDue(activity)
    }

    override func intervalDidEnd(for activity: DeviceActivityName) {
        super.intervalDidEnd(for: activity)
        releaseIfDue(activity)
    }

    private func releaseIfDue(_ activity: DeviceActivityName) {
        guard let state = UserDefaults(suiteName: "group.com.eugeneakiwumi.serengeti"),
              let id = state.string(forKey: "study-shield-session"),
              activity.rawValue == "study-focus:\(id)",
              state.double(forKey: "study-shield-end") <= Date().timeIntervalSince1970 + 2 else { return }
        ManagedSettingsStore(named: .init("serengeti-focus")).clearAllSettings()
        state.removeObject(forKey: "study-shield-session")
        state.removeObject(forKey: "study-shield-end")
    }
}
