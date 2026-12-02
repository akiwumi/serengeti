import Foundation
import SQLite3

final class StudyRepository {
    private let database: OpaquePointer

    struct Failure: Error {
        let operation: String
    }

    init(url: URL) throws {
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        var handle: OpaquePointer?
        guard sqlite3_open_v2(url.path, &handle, SQLITE_OPEN_CREATE | SQLITE_OPEN_READWRITE | SQLITE_OPEN_FULLMUTEX, nil) == SQLITE_OK,
              let handle else {
            sqlite3_close(handle)
            throw Failure(operation: "open")
        }
        do {
            let schema = """
            CREATE TABLE IF NOT EXISTS study (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                snapshot TEXT NOT NULL,
                legacy TEXT
            )
            """
            guard sqlite3_exec(handle, schema, nil, nil, nil) == SQLITE_OK else { throw Failure(operation: "schema") }
        } catch {
            sqlite3_close(handle)
            throw error
        }
        database = handle
    }

    deinit { sqlite3_close(database) }

    func load() throws -> String? {
        try statement("SELECT snapshot FROM study WHERE id = 1") { query in
            switch sqlite3_step(query) {
            case SQLITE_DONE: return nil
            case SQLITE_ROW:
                guard let text = sqlite3_column_text(query, 0) else { throw Failure(operation: "decode") }
                return String(cString: text)
            default: throw Failure(operation: "load")
            }
        }
    }

    func save(_ snapshot: String, legacy: String?) throws {
        guard let json = try JSONSerialization.jsonObject(with: Data(snapshot.utf8)) as? [String: Any],
              json["studyVersion"] as? Int == 1 else { throw Failure(operation: "validate") }
        let sql = """
        INSERT INTO study (id, snapshot, legacy) VALUES (1, ?, ?)
        ON CONFLICT(id) DO UPDATE SET snapshot = excluded.snapshot, legacy = COALESCE(study.legacy, excluded.legacy)
        """
        try statement(sql) { query in
            let transient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)
            guard sqlite3_bind_text(query, 1, snapshot, -1, transient) == SQLITE_OK else { throw Failure(operation: "bind") }
            if let legacy {
                guard sqlite3_bind_text(query, 2, legacy, -1, transient) == SQLITE_OK else { throw Failure(operation: "bind migration") }
            }
            guard sqlite3_step(query) == SQLITE_DONE else { throw Failure(operation: "save") }
        }
    }

    func reset() throws {
        guard sqlite3_exec(database, "DELETE FROM study", nil, nil, nil) == SQLITE_OK else { throw Failure(operation: "reset") }
    }

    private func statement<T>(_ sql: String, work: (OpaquePointer) throws -> T) throws -> T {
        var query: OpaquePointer?
        guard sqlite3_prepare_v2(database, sql, -1, &query, nil) == SQLITE_OK, let query else {
            sqlite3_finalize(query)
            throw Failure(operation: "prepare")
        }
        defer { sqlite3_finalize(query) }
        return try work(query)
    }
}

actor StudyRepositoryAccess {
    static let shared = StudyRepositoryAccess()
    private var current: StudyRepository?

    private func repository() throws -> StudyRepository {
        if let current { return current }
        let folder = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                                 appropriateFor: nil, create: true)
        var file = folder.appendingPathComponent("Serengeti/study.sqlite")
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("--study-ui-test") {
            file = folder.appendingPathComponent("SerengetiUITests/study.sqlite")
            if ProcessInfo.processInfo.arguments.contains("--fresh-study-ui-test") {
                try? FileManager.default.removeItem(at: file.deletingLastPathComponent())
            }
        }
        #endif
        let opened = try StudyRepository(url: file)
        current = opened
        return opened
    }

    func load() throws -> String? { try repository().load() }
    func save(_ snapshot: String, legacy: String?) throws { try repository().save(snapshot, legacy: legacy) }
    func reset() throws { try repository().reset() }
}
