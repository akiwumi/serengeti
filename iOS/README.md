# Serengeti for iPhone

Open [Serengeti.xcodeproj](Serengeti.xcodeproj) and run the **Serengeti** scheme. The app bundles the shared interface and artwork from `Prototype`. Today, Plan, and the Reserve journal work offline. The 3D renderer loads when someone opens **Explore reserve** and stops when the map is hidden.

## Study backup

Open **Today → Settings → Backup and restore**. Choose **Export backup** and save the file to Files. On the other iPhone, choose **Restore from Files** and select that file. A backup includes the plan, study history, named calf, habitat events, balances, and earned assets. A restore combines study records by ID. If both copies contain different plan or profile edits, Serengeti asks which edits to use. Open **Reserve → Store → Cosmetics and purchases → Restore purchases** for StoreKit entitlements. Choose a study document again when its access grant lives on the original iPhone.

To enable private iCloud sync, add the CloudKit capability to the app target, provision its private iCloud container, and set `SERENGETI_CLOUD_CONTAINER` to that identifier. Deploy the `StudyBackup` record type with a `backup` asset field before distributing it. The user starts sync from the backup screen. [Apple CloudKit](https://developer.apple.com/icloud/cloudkit/)

## Signed-device setup

- Register `group.com.eugeneakiwumi.serengeti` and add it to the app, widget, and Device Activity Monitor profiles.
- Obtain Apple’s Family Controls distribution entitlement for the app and monitor identifiers. In an entitled test build, set `SERENGETI_SHIELD_ENABLED=YES` to exercise the device matrix before enabling app blocking for users. Focus blocks need at least 15 minutes remaining for the expiry schedule. Confirm clearance on pause, end, normal locked expiry, termination, authorization changes, and the switch to a new session. [Apple Family Controls](https://developer.apple.com/documentation/familycontrols/requesting-the-family-controls-entitlement)
- Run [the co-patrol service](../services/copatrol/server.mjs) with Node 22.13 or newer. It binds to loopback by default. Configure a persistent path with `COPATROL_DATABASE` and deploy the service behind HTTPS. Set `SERENGETI_COPATROL_URL` in the app target to the deployed service URL. Debug simulator runs also accept that key as a launch environment variable. Use two physical iPhones to exercise invite sharing, readiness, simultaneous countdown, expiry, blocked partners, and loss of connectivity.

## Verification

```sh
node --test Prototype/tests/*.test.mjs services/copatrol/*.test.mjs
xcrun simctl list devices available
xcodebuild -project iOS/Serengeti.xcodeproj -scheme Serengeti \
  -destination "platform=iOS Simulator,id=$SERENGETI_TEST_DEVICE" \
  -derivedDataPath /tmp/serengeti-test-build CODE_SIGNING_ALLOWED=NO \
  -parallel-testing-enabled NO test
```

Set `SERENGETI_TEST_DEVICE` to an available iPhone simulator UDID. The UI test exercises repeated tab changes, 3D Reserve entry and exit, quick focus, pause and relaunch, and saving an early end to History. The test stores its data separately from the simulator app’s normal data.

On a free provisioning profile, the signed Debug app can run the navigation smoke test without installing the XCTest runner. Launch with `--study-ui-test --fresh-study-ui-test --study-device-smoke`. The app writes a pass or failure and tab timings to `Library/Caches/SerengetiStudySmoke.txt` in its data container. Relaunch without these arguments to use the normal app data again.

Before beta release, verify Lock Screen and Dynamic Island behavior, alert delivery, badges, energy, VoiceOver and larger text on physical iPhones. Test offline study followed by restore and replay on two signed devices. The app records a bounded local log of event types, IDs and timestamps for beta evaluation. Establish the baseline with participants exercising quick focus, planner recovery, and co-patrol.
