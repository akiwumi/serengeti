import SwiftUI
import WidgetKit

struct StudyEntry: TimelineEntry {
    let date: Date
    let snapshot: StudyWidgetSnapshot?

    var next: Date? {
        guard let snapshot, date.timeIntervalSince(snapshot.updated) < 86_400,
              let time = snapshot.nextDate, time >= date else { return nil }
        return time
    }
}

struct StudyProvider: TimelineProvider {
    func placeholder(in context: Context) -> StudyEntry { StudyEntry(date: .now, snapshot: nil) }
    func getSnapshot(in context: Context, completion: @escaping (StudyEntry) -> Void) { completion(entry()) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<StudyEntry>) -> Void) {
        let current = entry()
        let fallback = current.next?.addingTimeInterval(60) ?? current.date.addingTimeInterval(3_600)
        completion(Timeline(entries: [current, StudyEntry(date: fallback, snapshot: nil)], policy: .after(fallback)))
    }

    private func entry() -> StudyEntry {
        let defaults = UserDefaults(suiteName: StudyWidgetSnapshot.group)
        let snapshot = defaults?.data(forKey: StudyWidgetSnapshot.key).flatMap {
            try? JSONDecoder().decode(StudyWidgetSnapshot.self, from: $0)
        }
        return StudyEntry(date: .now, snapshot: snapshot)
    }
}

struct NextBlockWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "next-study-block", provider: StudyProvider()) { entry in
            VStack(alignment: .leading, spacing: 4) {
                Label(entry.next == nil ? "Quick focus" : "Next study block", systemImage: "timer")
                    .font(.headline)
                if let time = entry.next {
                    if !Calendar.current.isDateInToday(time) { Text(time, format: .dateTime.weekday(.abbreviated)) }
                    Text(time, style: .time).font(.subheadline)
                } else {
                    Text("Open Serengeti").font(.caption)
                }
            }
            .containerBackground(for: .widget) { Color(red: 0.91, green: 0.93, blue: 0.86) }
            .widgetURL(StudyWidgetSnapshot.route(entry.next == nil ? "widget" : "widget-block", id: entry.next == nil ? nil : entry.snapshot?.blockID))
        }
        .configurationDisplayName("Next study block")
        .description("See your next block or open Today for a quick focus.")
        .supportedFamilies([.accessoryRectangular, .systemSmall])
    }
}

struct FamilyGlanceWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "family-growth", provider: StudyProvider()) { entry in
            VStack(alignment: .leading, spacing: 6) {
                Label("Reserve family", systemImage: "pawprint")
                if let family = entry.snapshot?.familySpecies, let stage = entry.snapshot?.familyStage {
                    Text("\(family.capitalized) · \(stage)").font(.headline)
                } else { Text("Meet your calf").font(.headline) }
            }
            .containerBackground(for: .widget) { Color(red: 0.91, green: 0.93, blue: 0.86) }
            .widgetURL(StudyWidgetSnapshot.route("today"))
        }
        .configurationDisplayName("Family growth")
        .description("A glance at your reserve family’s life stage.")
        .supportedFamilies([.systemSmall])
    }
}
