import XCTest
@testable import Serengeti

final class StudyRepositoryTests: XCTestCase {
    func testSnapshotSurvivesReopeningAndFailedWrite() throws {
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: directory) }
        let file = directory.appendingPathComponent("study.sqlite")
        let snapshot = #"{"studyVersion":1,"sessions":[{"id":"a"}],"habitatEvents":[{"sessionId":"a"}]}"#
        do {
            let repository = try StudyRepository(url: file)
            XCTAssertNil(try repository.load())
            try repository.save(snapshot, legacy: #"{"sessions":[]}"#)
            XCTAssertThrowsError(try repository.save("{}", legacy: nil))
        }
        let repository = try StudyRepository(url: file)
        XCTAssertEqual(try repository.load(), snapshot)
        try repository.reset()
        XCTAssertNil(try repository.load())
    }

    @MainActor
    func testQuietHoursCrossMidnight() {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(secondsFromGMT: 0)!
        let settings = ["quietStart": "22:00", "quietEnd": "08:00"]
        func at(_ hour: Int) -> Date {
            calendar.date(from: DateComponents(year: 2026, month: 12, day: 1, hour: hour))!
        }
        XCTAssertTrue(StudyNotifications.inQuietHours(at(23), settings: settings, calendar: calendar))
        XCTAssertTrue(StudyNotifications.inQuietHours(at(7), settings: settings, calendar: calendar))
        XCTAssertFalse(StudyNotifications.inQuietHours(at(8), settings: settings, calendar: calendar))
    }
}
