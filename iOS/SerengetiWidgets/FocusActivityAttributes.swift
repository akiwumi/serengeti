import ActivityKit
import Foundation

struct FocusActivityAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        let deadline: Date?
        let remaining: Int
        let ended: Bool
        /// When the running stretch began and the session length, for the progress bar.
        var started: Date? = nil
        var duration: Int? = nil
        var task: String? = nil
    }

    let sessionID: String
}

struct StudyWidgetSnapshot: Codable, Equatable {
    static let group = "group.com.eugeneakiwumi.serengeti"
    static let key = "study-widget"

    let updated: Date
    let nextDate: Date?
    let blockID: String?
    let familyStage: String?
    let familySpecies: String?

    /// A small picture of the calf, written by the app for the Lock Screen.
    static var calfImageURL: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?.appendingPathComponent("focus-calf.png")
    }

    /// The ranger-and-animals art, cropped wide for the Lock Screen card's background.
    static var crewImageURL: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?.appendingPathComponent("focus-crew.jpg")
    }

    static func route(_ host: String, id: String? = nil, action: String? = nil) -> URL {
        var components = URLComponents()
        components.scheme = "serengeti-study"
        components.host = host
        var items: [URLQueryItem] = []
        if let id { items.append(URLQueryItem(name: "id", value: id)) }
        if let action { items.append(URLQueryItem(name: "action", value: action)) }
        if !items.isEmpty { components.queryItems = items }
        return components.url!
    }
}
