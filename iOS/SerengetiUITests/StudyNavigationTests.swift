import XCTest

final class StudyNavigationTests: XCTestCase {
    private let app = XCUIApplication()

    @MainActor
    func testRetimaHippoPoolOpensFromMap() {
        continueAfterFailure = false
        app.launchArguments = ["--study-ui-test", "--fresh-study-ui-test"]
        app.launch()

        let returningRanger = app.buttons["I already have a reserve"]
        XCTAssertTrue(returningRanger.waitForExistence(timeout: 20))
        returningRanger.tap()
        let map = app.buttons["Map"]
        XCTAssertTrue(map.waitForExistence(timeout: 10))
        map.tap()

        let pool = app.buttons["Retima Hippo Pool"]
        XCTAssertTrue(pool.waitForExistence(timeout: 12))
        pool.tap()
        let back = app.buttons["Back to map"]
        XCTAssertTrue(back.waitForExistence(timeout: 12))
        XCTAssertTrue(app.staticTexts["Retima Hippo Pool"].exists)
        XCTAssertTrue(app.staticTexts["Hippo family"].waitForExistence(timeout: 8))

        back.tap()
        XCTAssertTrue(pool.waitForExistence(timeout: 12))

        // The default overview puts the hippo just below the landmark button.
        let hippo = pool.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
            .withOffset(CGVector(dx: 0, dy: app.frame.height * 0.077))
        hippo.tap()
        XCTAssertTrue(back.waitForExistence(timeout: 12))
        XCTAssertTrue(app.staticTexts["Retima Hippo Pool"].exists)
    }

    @MainActor
    func testMapNavigationTipAppearsOnlyOnce() {
        continueAfterFailure = false
        app.launchArguments = ["--study-ui-test", "--fresh-study-ui-test"]
        app.launch()

        let returningRanger = app.buttons["I already have a reserve"]
        XCTAssertTrue(returningRanger.waitForExistence(timeout: 20))
        returningRanger.tap()

        let map = app.buttons["Map"]
        let reset = app.buttons["Reset the view"]
        let tip = app.staticTexts.matching(NSPredicate(
            format: "label CONTAINS %@", "pinch to zoom"
        )).firstMatch
        XCTAssertTrue(map.waitForExistence(timeout: 10))
        map.tap()
        XCTAssertTrue(reset.waitForExistence(timeout: 20))
        XCTAssertTrue(tip.waitForExistence(timeout: 5))

        app.buttons["Home"].tap()
        XCTAssertTrue(app.buttons["Start 10-minute focus"].waitForExistence(timeout: 5))
        map.tap()
        XCTAssertTrue(reset.waitForExistence(timeout: 10))
        XCTAssertFalse(tip.exists)

        app.terminate()
        app.launchArguments = ["--study-ui-test"]
        app.launch()
        XCTAssertTrue(map.waitForExistence(timeout: 20))
        map.tap()
        XCTAssertTrue(reset.waitForExistence(timeout: 20))
        XCTAssertFalse(tip.exists)
    }

    @MainActor
    func testMapAndChatStayInBoundsAfterKeyboardFocus() throws {
        continueAfterFailure = false
        app.launchArguments = ["--study-ui-test", "--fresh-study-ui-test"]
        app.launch()

        let returningRanger = app.buttons["I already have a reserve"]
        XCTAssertTrue(returningRanger.waitForExistence(timeout: 20))
        returningRanger.tap()

        let map = app.buttons["Map"]
        let reset = app.buttons["Reset the view"]
        XCTAssertTrue(map.waitForExistence(timeout: 10))
        map.tap()
        XCTAssertTrue(reset.waitForExistence(timeout: 20))
        XCTAssertTrue(reset.isHittable)
        let originalResetFrame = reset.frame
        XCTAssertGreaterThan(originalResetFrame.minY, 20)
        XCTAssertLessThanOrEqual(originalResetFrame.maxX, app.frame.maxX)

        app.buttons["Menu"].tap()
        let settings = app.buttons["Settings"].firstMatch
        XCTAssertTrue(settings.waitForExistence(timeout: 5))
        XCTAssertTrue(settings.isHittable)
        settings.tap()
        XCTAssertTrue(app.staticTexts["Field watch"].waitForExistence(timeout: 5))

        app.buttons["Friends"].firstMatch.tap()
        let search = app.searchFields["Search rangers by name"]
        XCTAssertTrue(search.waitForExistence(timeout: 5))
        XCTAssertTrue(search.isHittable)
        XCTAssertLessThanOrEqual(search.frame.maxX, app.frame.maxX)
        let accept = app.buttons["Accept"].firstMatch
        XCTAssertTrue(accept.waitForExistence(timeout: 5))
        accept.tap()
        let message = try XCTUnwrap(app.buttons.matching(identifier: "Message")
            .allElementsBoundByIndex.first(where: \.isHittable))
        message.tap()

        let composer = app.textFields["Message"]
        XCTAssertTrue(composer.waitForExistence(timeout: 5))
        composer.tap()
        let keyboard = app.keyboards.firstMatch
        XCTAssertTrue(keyboard.waitForExistence(timeout: 5))
        composer.typeText("Layout check")
        let send = app.webViews.firstMatch.buttons["Send"]
        XCTAssertTrue(send.exists)
        XCTAssertFalse(send.frame.isEmpty)
        XCTAssertLessThanOrEqual(send.frame.maxY, keyboard.frame.minY)

        XCTAssertTrue(map.isHittable)
        map.tap()
        XCTAssertTrue(reset.isHittable)
        XCTAssertEqual(reset.frame.minY, originalResetFrame.minY, accuracy: 1)
        XCTAssertEqual(reset.frame.maxX, originalResetFrame.maxX, accuracy: 1)
    }

    @MainActor
    func testFieldTourStartsChosenFocusWithSoundControls() {
        app.launchArguments = ["--study-ui-test", "--fresh-study-ui-test"]
        app.launch()
        let tour = app.buttons["Take the field tour"]
        XCTAssertTrue(tour.waitForExistence(timeout: 20))
        XCTAssertTrue(app.buttons["Start 10-minute focus"].exists)
        tour.tap()

        XCTAssertTrue(app.staticTexts["What are you focusing on?"].waitForExistence(timeout: 5))
        let intention = app.textFields.firstMatch
        intention.tap()
        intention.typeText("Read chapter three")
        app.buttons["Continue"].tap()

        XCTAssertTrue(app.staticTexts["How long would you like to focus?"].waitForExistence(timeout: 5))
        app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", "25 minutes")).firstMatch.tap()
        app.buttons["Continue"].tap()

        XCTAssertTrue(app.staticTexts["See what your focus grows"].waitForExistence(timeout: 5))
        app.buttons["Start 25-minute focus"].tap()
        XCTAssertTrue(app.staticTexts["of 25 minutes"].waitForExistence(timeout: 8))
        XCTAssertTrue(app.staticTexts["Read chapter three"].exists)
        XCTAssertTrue(app.staticTexts["Seronera Valley"].exists)
        app.buttons["Mute soundscape"].tap()
        XCTAssertTrue(app.buttons["Unmute soundscape"].waitForExistence(timeout: 5))
        app.buttons["Pause"].tap()
        XCTAssertTrue(app.buttons["Resume"].waitForExistence(timeout: 5))
    }

    @MainActor
    func testStudyTabsAndPausedTimerSurviveRelaunch() {
        app.launchArguments = ["--study-ui-test", "--fresh-study-ui-test"]
        app.launch()
        let quick = app.buttons["Start 10-minute focus"]
        XCTAssertTrue(quick.waitForExistence(timeout: 20))
        app.buttons["Settings"].tap()
        XCTAssertTrue(app.staticTexts["Field watch"].waitForExistence(timeout: 5))
        app.buttons["Close"].tap()

        for _ in 0..<3 {
            app.buttons["Plan"].tap()
            XCTAssertTrue(app.staticTexts["This week"].waitForExistence(timeout: 3))
            app.buttons["Reserve"].tap()
            XCTAssertTrue(app.staticTexts["Habitat journal"].waitForExistence(timeout: 3))
            app.buttons["Today"].tap()
            XCTAssertTrue(quick.waitForExistence(timeout: 3))
        }

        app.buttons["Reserve"].tap()
        app.buttons["Explore reserve"].tap()
        let leaveMap = app.buttons["Back to Reserve"]
        XCTAssertTrue(leaveMap.waitForExistence(timeout: 20))
        leaveMap.tap()
        XCTAssertTrue(app.staticTexts["Habitat journal"].waitForExistence(timeout: 5))
        app.buttons["Today"].tap()
        quick.tap()
        let pause = app.buttons["Pause"]
        XCTAssertTrue(pause.waitForExistence(timeout: 8))
        XCTAssertFalse(app.buttons["Store"].exists)
        pause.tap()
        XCTAssertTrue(app.buttons["Resume"].waitForExistence(timeout: 8))

        app.terminate()
        app.launchArguments = ["--study-ui-test"]
        app.launch()
        let resume = app.buttons["Resume"]
        XCTAssertTrue(resume.waitForExistence(timeout: 12))
        resume.tap()
        XCTAssertTrue(pause.waitForExistence(timeout: 8))
        app.buttons["End early"].tap()
        let confirm = app.alerts.buttons["OK"]
        XCTAssertTrue(confirm.waitForExistence(timeout: 5))
        confirm.tap()
        XCTAssertTrue(app.staticTexts["Radio report"].waitForExistence(timeout: 8))
        app.buttons["Close"].tap()
        XCTAssertTrue(quick.waitForExistence(timeout: 5))
        app.buttons["History"].tap()
        XCTAssertTrue(app.staticTexts["Unassigned focus"].waitForExistence(timeout: 5))
    }
}
