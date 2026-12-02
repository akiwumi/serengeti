import CloudKit
import UIKit

@MainActor
final class StudySync {
    private let recordID = CKRecord.ID(recordName: "serengeti-study-v1")
    private var lastCloudRecord: CKRecord?
    private var database: CKDatabase? {
        guard let identifier = Bundle.main.object(forInfoDictionaryKey: "StudyCloudContainer") as? String,
              identifier.hasPrefix("iCloud.") else { return nil }
        return CKContainer(identifier: identifier).privateCloudDatabase
    }

    var cloudConfigured: Bool { database != nil }

    func download() async throws -> String? {
        guard let database else { throw Failure.unconfigured }
        do {
            let record = try await database.record(for: recordID)
            lastCloudRecord = record
            guard let file = (record["backup"] as? CKAsset)?.fileURL else { throw Failure.invalid }
            return try Self.read(file)
        } catch let error as CKError where error.code == .unknownItem {
            lastCloudRecord = nil
            return nil
        }
    }

    func upload(_ backup: String) async throws {
        guard let database else { throw Failure.unconfigured }
        let file = try Self.temporaryFile(backup)
        defer { try? FileManager.default.removeItem(at: file.deletingLastPathComponent()) }
        let record = lastCloudRecord ?? CKRecord(recordType: "StudyBackup", recordID: recordID)
        record["backup"] = CKAsset(fileURL: file)
        let results = try await database.modifyRecords(saving: [record], deleting: [], savePolicy: .ifServerRecordUnchanged)
        guard let result = results.saveResults[recordID] else { throw Failure.invalid }
        lastCloudRecord = try result.get()
    }

    func export(_ backup: String, from presenter: UIViewController) throws {
        let file = try Self.temporaryFile(backup)
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = presenter.view
        sheet.completionWithItemsHandler = { _, _, _, _ in
            try? FileManager.default.removeItem(at: file.deletingLastPathComponent())
        }
        presenter.present(sheet, animated: true)
    }

    static func read(_ file: URL) throws -> String {
        let size = try file.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
        guard size > 0 && size <= 30_000_000 else { throw Failure.invalid }
        return try String(contentsOf: file, encoding: .utf8)
    }

    private static func temporaryFile(_ text: String) throws -> URL {
        guard text.utf8.count <= 30_000_000 else { throw Failure.invalid }
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: false)
        let file = folder.appendingPathComponent("Serengeti-study.json")
        try text.write(to: file, atomically: true, encoding: .utf8)
        return file
    }

    enum Failure: Error { case unconfigured, invalid }
}
