import UIKit
import UserNotifications

@MainActor
final class StudyNotifications: NSObject, UNUserNotificationCenterDelegate {
    static let shared = StudyNotifications()
    private let center = UNUserNotificationCenter.current()
    private var tasks: [String: Task<Void, Never>] = [:]
    private var lastSummary: String?
    private var completionID: String?
    private var upcomingIDs = Set<String>()

    private override init() {
        super.init()
        center.delegate = self
    }

    func permission() async -> Bool {
        let granted = (try? await center.requestAuthorization(options: [.alert, .sound, .badge])) ?? false
        lastSummary = nil
        return granted
    }

    func cancel(_ id: String) {
        tasks.removeValue(forKey: id)?.cancel()
        center.removePendingNotificationRequests(withIdentifiers: [id])
    }

    func reset() async {
        for id in Array(tasks.keys) { cancel(id) }
        let requests = await center.pendingNotificationRequests()
        let owned = requests.map(\.identifier).filter { $0 == "timer" || $0.hasPrefix("timer:") || $0.hasPrefix("study-") }
        center.removePendingNotificationRequests(withIdentifiers: owned)
        try? await center.setBadgeCount(0)
        lastSummary = nil
        completionID = nil
        upcomingIDs.removeAll()
    }

    func schedule(id: String, seconds: Double, title: String, body: String, route: String,
                  sound: Bool, alert: Bool, badge: Int? = nil) {
        cancel(id)
        let deadline = Date().addingTimeInterval(seconds)
        tasks[id] = Task {
            let settings = await center.notificationSettings()
            guard !Task.isCancelled,
                  [.authorized, .provisional, .ephemeral].contains(settings.authorizationStatus),
                  deadline > Date() else { return }
            let content = UNMutableNotificationContent()
            if alert {
                content.title = title
                content.body = body
                if sound { content.sound = .default }
            }
            if let badge, settings.badgeSetting == .enabled { content.badge = NSNumber(value: badge) }
            if !alert && content.badge == nil { return }
            content.userInfo = ["studyRoute": route]
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, deadline.timeIntervalSinceNow), repeats: false)
            try? await center.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))
        }
    }

    func refresh(_ message: [String: Any]) {
        guard let settings = message["settings"] as? [String: Any],
              let data = try? JSONSerialization.data(withJSONObject: message, options: [.sortedKeys]),
              let signature = String(data: data, encoding: .utf8), signature != lastSummary else { return }
        lastSummary = signature
        let badge = settings["badge"] as? Bool == true ? message["unread"] as? Int ?? 0 : 0
        Task { try? await center.setBadgeCount(badge) }
        let sound = settings["sound"] as? Bool == true
        let calendar = Calendar.current
        let now = Date()
        let currentID = (message["timer"] as? [String: Any])?["id"] as? String
        if let completionID, completionID != currentID { cancel("timer:" + completionID) }
        completionID = currentID
        if let id = currentID, let timer = message["timer"] as? [String: Any], let time = timer["endAt"] as? Double {
            let focus = timer["mode"] as? String == "focus"
            let alert = settings[focus ? "focusComplete" : "breakComplete"] as? Bool == true
            let addBadge = focus && settings["badge"] as? Bool == true
            let seconds = Date(timeIntervalSince1970: time / 1000).timeIntervalSince(now)
            if seconds > 0 && (alert || addBadge) {
                schedule(id: "timer:" + id, seconds: seconds, title: focus ? "Focus complete" : "Break over",
                         body: focus ? "Your study report is ready." : "Ready when you are.",
                         route: focus ? "report:" + id : "today", sound: sound, alert: alert, badge: addBadge ? badge + 1 : nil)
            } else { cancel("timer:" + id) }
        }

        var upcoming = Set<String>()
        if settings["upcoming"] as? Bool == true, let blocks = message["upcoming"] as? [[String: Any]] {
            let lead = settings["lead"] as? Double ?? 10
            for block in blocks.prefix(20) {
                guard let id = block["id"] as? String, let start = block["start"] as? Double else { continue }
                let date = Date(timeIntervalSince1970: start / 1000 - max(1, lead) * 60)
                guard date > now && !Self.inQuietHours(date, settings: settings, calendar: calendar) else { continue }
                let request = "study-upcoming:" + id
                upcoming.insert(request)
                schedule(id: request, seconds: date.timeIntervalSince(now), title: "Study block coming up",
                         body: "Open Serengeti when you’re ready.", route: "block:" + id, sound: sound, alert: true)
            }
        }
        for id in upcomingIDs.subtracting(upcoming) { cancel(id) }
        if upcomingIDs.isEmpty {
            let retained = upcoming.union(currentID.map { ["timer:" + $0] } ?? [])
            Task {
                let requests = await center.pendingNotificationRequests()
                let obsolete = requests.map(\.identifier).filter { id in
                    (id.hasPrefix("study-upcoming") || id.hasPrefix("timer:") || id == "timer") && !retained.contains(id)
                }
                center.removePendingNotificationRequests(withIdentifiers: obsolete)
            }
        }
        upcomingIDs = upcoming

        let time = (settings["weeklyTime"] as? String ?? "17:00").split(separator: ":").compactMap { Int($0) }
        let weekly = DateComponents(hour: time.count == 2 ? time[0] : 17, minute: time.count == 2 ? time[1] : 0,
                                    weekday: settings["weeklyDay"] as? Int ?? 1)
        if settings["weekly"] as? Bool == true,
           let alert = calendar.nextDate(after: now, matching: weekly, matchingPolicy: .nextTime),
           !Self.inQuietHours(alert, settings: settings, calendar: calendar) {
            cancel("study-weekly")
            tasks["study-weekly"] = Task {
                let permission = await center.notificationSettings()
                guard !Task.isCancelled, [.authorized, .provisional, .ephemeral].contains(permission.authorizationStatus) else { return }
                let content = UNMutableNotificationContent()
                content.title = "Weekly study briefing"
                content.body = "Review your week and plan the next block."
                content.userInfo = ["studyRoute": "weekly"]
                if sound { content.sound = .default }
                let trigger = UNCalendarNotificationTrigger(dateMatching: weekly, repeats: true)
                try? await center.add(UNNotificationRequest(identifier: "study-weekly", content: content, trigger: trigger))
            }
        } else { cancel("study-weekly") }
    }

    static func inQuietHours(_ date: Date, settings: [String: Any], calendar: Calendar) -> Bool {
        func minute(_ key: String) -> Int? {
            let parts = (settings[key] as? String)?.split(separator: ":").compactMap { Int($0) } ?? []
            guard parts.count == 2, (0...23).contains(parts[0]), (0...59).contains(parts[1]) else { return nil }
            return parts[0] * 60 + parts[1]
        }
        guard let start = minute("quietStart"), let end = minute("quietEnd"), start != end else { return false }
        let value = calendar.component(.hour, from: date) * 60 + calendar.component(.minute, from: date)
        return start < end ? value >= start && value < end : value >= start || value < end
    }

    // Show alerts while the app is open too; without this iOS drops them silently in the foreground.
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        [.banner, .list, .sound, .badge]
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        let route = response.notification.request.content.userInfo["studyRoute"] as? String ?? "today"
        await MainActor.run { StudyDeepLinks.shared.open(route) }
    }
}
