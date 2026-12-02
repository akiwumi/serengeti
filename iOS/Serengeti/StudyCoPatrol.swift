import Foundation
import Security

actor StudyCoPatrol {
    private let base: URL?
    private let session: URLSession

    init() {
        let configured = Bundle.main.object(forInfoDictionaryKey: "StudyCoPatrolURL") as? String ?? ""
        var url = URL(string: configured)
        #if DEBUG
        if let local = ProcessInfo.processInfo.environment["SERENGETI_COPATROL_URL"], !local.isEmpty {
            url = URL(string: local)
        }
        #endif
        let isLocal = url?.scheme == "http" && ["127.0.0.1", "localhost"].contains(url?.host ?? "")
        base = url?.host != nil && (url?.scheme == "https" || isLocal) ? url : nil
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 10
        config.timeoutIntervalForResource = 15
        session = URLSession(configuration: config, delegate: NoRedirect(), delegateQueue: nil)
    }

    var available: Bool { base != nil }

    func call(_ action: String, data: [String: Any]) async throws -> [String: Any] {
        guard let base, ["invite", "join", "room", "ready", "start", "leave", "block", "report"].contains(action) else {
            throw Failure.unavailable
        }
        let key = "Serengeti.CoPatrol." + base.absoluteString
        let current = Self.loadToken(key)
        let token: String
        if let current { token = current }
        else {
            let result = try await request(base, "identity", payload: [:], token: nil)
            guard let stored = result["token"] as? String, Self.saveToken(stored, key: key) else { throw Failure.unavailable }
            token = stored
        }
        // The native message accepts only the fields needed by the room service.
        let parameters = data.filter { ["code", "id", "minutes", "ready"].contains($0.key) }
        return try await request(base, action, payload: parameters, token: token)
    }

    private func request(_ base: URL, _ action: String, payload: [String: Any], token: String?) async throws -> [String: Any] {
        var request = URLRequest(url: base.appendingPathComponent(action))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let token { request.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
        request.httpBody = try JSONSerialization.data(withJSONObject: payload)
        let (data, response) = try await session.data(for: request)
        guard let response = response as? HTTPURLResponse, response.url?.host == base.host,
              data.count <= 16_384, var result = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            throw Failure.unavailable
        }
        result["status"] = response.statusCode
        return result
    }

    private static func query(_ key: String) -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: key, kSecAttrAccount as String: "device"]
    }

    private static func loadToken(_ key: String) -> String? {
        var query = query(key)
        query[kSecReturnData as String] = true
        var result: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess, let data = result as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    private static func saveToken(_ token: String, key: String) -> Bool {
        var values = query(key)
        values[kSecValueData as String] = Data(token.utf8)
        values[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        return SecItemAdd(values as CFDictionary, nil) == errSecSuccess
    }

    enum Failure: Error { case unavailable }
}

private final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}
