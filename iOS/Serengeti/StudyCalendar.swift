import EventKit
import EventKitUI
import UIKit

final class StudyCalendar: NSObject, EKEventEditViewDelegate {
    private let store = EKEventStore()

    func add(start: Date, minutes: Int, presenting controller: UIViewController) {
        guard (1...120).contains(minutes) else { return }
        let event = EKEvent(eventStore: store)
        event.title = "Study block"
        event.startDate = start
        event.endDate = start.addingTimeInterval(Double(minutes) * 60)
        let editor = EKEventEditViewController()
        editor.eventStore = store
        editor.event = event
        editor.editViewDelegate = self
        controller.present(editor, animated: true)
    }

    func busyIntervals() async throws -> [[String: Double]] {
        guard try await store.requestFullAccessToEvents() else { return [] }
        let start = Date()
        let end = Calendar.current.date(byAdding: .day, value: 7, to: start) ?? start.addingTimeInterval(604_800)
        let predicate = store.predicateForEvents(withStart: start, end: end, calendars: nil)
        return store.events(matching: predicate).filter { $0.availability != .free }.map { event in
            ["start": max(event.startDate, start).timeIntervalSince1970 * 1000,
             "end": min(event.endDate, end).timeIntervalSince1970 * 1000]
        }
    }

    func eventEditViewController(_ controller: EKEventEditViewController, didCompleteWith action: EKEventEditViewAction) {
        controller.dismiss(animated: true)
    }
}
