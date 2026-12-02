import Foundation

@MainActor
final class StudyDeepLinks {
    static let shared = StudyDeepLinks()
    var pending: String?
    var receive: ((String) -> Void)?

    func open(_ route: String) {
        pending = route
        receive?(route)
    }

    func open(_ url: URL) {
        guard url.scheme == "serengeti-study" else { return }
        switch url.host {
        case "timer":
            let action = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "action" })?.value
            if let action, ["pause", "resume", "end"].contains(action) { open("timer-" + action) } else { open("timer") }
        case "today", "weekly", "widget", "focus-done":
            open(url.host!)
        case "block", "widget-block", "invite":
            guard let code = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "id" })?.value,
                  !code.isEmpty, code.count <= 200 else { return }
            open(url.host! + ":" + code)
        default: break
        }
    }
}
