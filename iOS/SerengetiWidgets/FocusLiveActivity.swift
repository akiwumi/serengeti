import ActivityKit
import SwiftUI
import UIKit
import WidgetKit

private let ink = Color(red: 0.11, green: 0.07, blue: 0.045)
private let cream = Color(red: 0.98, green: 0.96, blue: 0.9)
private let gold = Color(red: 0.91, green: 0.69, blue: 0.29)

/// The focus timer on the Lock Screen: a dark card that covers the wallpaper behind it and
/// shows only the countdown and its options. Pause and End open Serengeti to do the action.
struct FocusLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: FocusActivityAttributes.self) { context in
            LockScreenFocus(state: context.state, stale: context.isStale)
                .background { CrewBackground() }
                .activityBackgroundTint(ink)
                .activitySystemActionForegroundColor(cream)
                .widgetURL(StudyWidgetSnapshot.route("timer"))
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    CalfBadge(size: 44).padding(.leading, 4)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Countdown(state: context.state, stale: context.isStale)
                        .font(.system(size: 34, weight: .bold, design: .rounded).width(.condensed))
                        .foregroundStyle(cream)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(spacing: 10) {
                        FocusProgress(state: context.state)
                        FocusOptions(state: context.state)
                    }
                }
            } compactLeading: {
                Image(systemName: "leaf.fill").foregroundStyle(gold)
            } compactTrailing: {
                Countdown(state: context.state, stale: context.isStale).frame(maxWidth: 52).foregroundStyle(cream)
            } minimal: {
                Image(systemName: "leaf.fill").foregroundStyle(gold)
            }
            .widgetURL(StudyWidgetSnapshot.route("timer"))
            .keylineTint(gold)
        }
    }
}

private struct LockScreenFocus: View {
    let state: FocusActivityAttributes.ContentState
    let stale: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .center, spacing: 12) {
                CalfBadge(size: 46)
                VStack(alignment: .leading, spacing: 2) {
                    Text(state.task ?? "Serengeti · Focus")
                        .font(.subheadline.weight(.semibold)).foregroundStyle(cream).lineLimit(1)
                    Text(subtitle).font(.caption).foregroundStyle(cream.opacity(0.65))
                }
                Spacer(minLength: 4)
                Countdown(state: state, stale: stale)
                    .font(.system(size: 46, weight: .bold, design: .rounded).width(.condensed))
                    .foregroundStyle(cream)
                    .minimumScaleFactor(0.7)
            }
            FocusProgress(state: state)
            FocusOptions(state: state)
        }
        .padding(16)
    }

    private var subtitle: String {
        if state.ended || stale { return "Focus complete" }
        if state.deadline == nil { return "Paused" }
        return "Phone, Messages and WhatsApp stay open"
    }
}

private struct Countdown: View {
    let state: FocusActivityAttributes.ContentState
    let stale: Bool

    var body: some View {
        Group {
            if state.ended || stale {
                Text("Done")
            } else if let end = state.deadline, end > Date() {
                Text(timerInterval: Date()...end, countsDown: true)
            } else if state.deadline == nil {
                Text("\(state.remaining / 60):\(String(format: "%02d", state.remaining % 60))")
            } else {
                Text("Done")
            }
        }
        .monospacedDigit()
        .multilineTextAlignment(.trailing)
    }
}

private struct FocusProgress: View {
    let state: FocusActivityAttributes.ContentState

    var body: some View {
        if let end = state.deadline, let duration = state.duration, duration > 0, end > Date() {
            let start = end.addingTimeInterval(-Double(duration))
            ProgressView(timerInterval: start...end, countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
                .progressViewStyle(.linear)
                .tint(gold)
        } else {
            let fraction = state.duration.map { $0 > 0 ? 1 - Double(state.remaining) / Double($0) : 0 } ?? 0
            ProgressView(value: state.ended ? 1 : max(0, min(1, fraction)))
                .progressViewStyle(.linear)
                .tint(gold)
        }
    }
}

private struct FocusOptions: View {
    let state: FocusActivityAttributes.ContentState

    var body: some View {
        if !state.ended {
            HStack(spacing: 10) {
                Link(destination: StudyWidgetSnapshot.route("timer", action: state.deadline == nil ? "resume" : "pause")) {
                    Text(state.deadline == nil ? "Resume" : "Pause")
                        .font(.subheadline.weight(.bold))
                        .frame(maxWidth: .infinity, minHeight: 38)
                        .background(cream, in: RoundedRectangle(cornerRadius: 12))
                        .foregroundStyle(ink)
                }
                Link(destination: StudyWidgetSnapshot.route("timer", action: "end")) {
                    Text("End early")
                        .font(.subheadline.weight(.bold))
                        .frame(maxWidth: .infinity, minHeight: 38)
                        .overlay(RoundedRectangle(cornerRadius: 12).stroke(cream.opacity(0.35), lineWidth: 1.5))
                        .foregroundStyle(cream)
                }
            }
        }
    }
}

/// The ranger and the animals behind the countdown, darkened on the left so the text stays readable.
private struct CrewBackground: View {
    var body: some View {
        if let url = StudyWidgetSnapshot.crewImageURL, let image = UIImage(contentsOfFile: url.path) {
            Image(uiImage: image)
                .resizable()
                .scaledToFill()
                .overlay(LinearGradient(colors: [ink.opacity(0.88), ink.opacity(0.6), ink.opacity(0.78)],
                                        startPoint: .top, endPoint: .bottom))
                .accessibilityHidden(true)
        }
    }
}

private struct CalfBadge: View {
    let size: CGFloat

    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: size * 0.3).fill(Color(red: 0.89, green: 0.72, blue: 0.4))
            if let url = StudyWidgetSnapshot.calfImageURL, let image = UIImage(contentsOfFile: url.path) {
                Image(uiImage: image).resizable().scaledToFit().padding(size * 0.06)
            } else {
                Image(systemName: "leaf.fill").foregroundStyle(ink.opacity(0.75)).font(.system(size: size * 0.45))
            }
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}

@main
struct SerengetiWidgets: WidgetBundle {
    var body: some Widget {
        NextBlockWidget()
        FamilyGlanceWidget()
        FocusLiveActivity()
    }
}
