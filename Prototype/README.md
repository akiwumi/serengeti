# Serengeti prototype

A playable prototype of the focus timer and the 3D game around it. It runs as an iPhone app (`../iOS`) and, for quick iteration, in a browser on a Mac.

## Run it on iPhone (Simulator)

Open `../iOS/Serengeti.xcodeproj` in Xcode, pick an iPhone simulator and press Run. Or from the terminal:

```bash
cd iOS && xcodebuild -project Serengeti.xcodeproj -scheme Serengeti -sdk iphonesimulator -destination 'platform=iOS Simulator,name=iPhone 18 Pro' -derivedDataPath build CODE_SIGNING_ALLOWED=NO build
```

The app is a SwiftUI shell around a WKWebView. It serves this folder from the app bundle at `serengeti://app/`, so it works offline (three.js is bundled in `vendor/`). The native bridge (`src/native.js` ↔ `NativeBridge` in Swift) schedules a local notification when a focus session or break ends, keeps the screen awake while focusing, and plays haptics. Notification permission is asked the first time a timer starts. To run on a real iPhone, set a development team in Xcode's Signing settings.

## Run it in a browser

```bash
cd Prototype
python3 tools/serve.py
```

Then open http://localhost:5174.

## Navigation

On the map and in every region: one finger pans, pinch zooms, a two-finger twist rotates, and two fingers moving up or down together tilt the view. Tap to walk or to pick something. On a Mac: drag pans, scroll or trackpad pinch zooms, right-drag or alt-drag rotates and tilts, shift-scroll tilts.

## What's in it

| Part | Where | What it does |
| --- | --- | --- |
| Focus timer | `src/focus.js` | 25/5 with a long break after 4, Restart 10, Deep 50. Pause, end early, skip break, interruption log, strict mode. Worked out from timestamps, so it survives reloads and sleep |
| Radio report | `src/focus.js` | After each session: rewards, and "did you finish what you planned?" (the second record the design doc asks for) |
| Study planner | `src/focus.js` | Subjects with deadlines and difficulty, topics with session estimates, a week plan from the planner rules. Tap a block to start it |
| Stats | `src/focus.js` | Today against the daily goal, streak, 7-day chart, month history, interruptions, tasks finished as planned, time by subject |
| Settings | `src/focus.js` | Durations, auto-start, strict mode, goal, ambient sound (generated, no audio files), chime, notifications, keep awake, reduce motion, plan hours |
| World map | `src/world.js` | Real Serengeti geography in 3D (1 unit = 1 km). Tap to walk, tap an animal to visit. Locked regions sit under cloud |
| Regions | `src/scene.js` | Six large 3D landscapes with terrain, rivers, lakes, distant hills and sky. Walk anywhere. Grass grows only with focus minutes, fed families write field notes during your next focus minutes, survey points fill with focus sessions |
| Camera | `src/rig.js` | Pan, pinch, twist and tilt, on the map and in regions |
| Sky and weather | `src/sky.js` | Dawn, midday, golden hour, night; clear, cloudy, rain, thunderstorm, dust, mist. Follows the phone's clock and changes by itself; rain fills troughs |
| Badges and ranks | `src/achievements.js` | 14 badges with bronze, silver and gold, most of them study goals. Promotion needs focus sessions, family care and badges |
| Rangers and friends | `src/social.js` | Avatar choice, rank looks and badges, simulated friends on the map, focus together |
| Chat | `src/main.js` | Friends-only chat with quick replies, report and block |
| Menu | `src/hub.js` | The button beside the timer: profile and photo, find my ranger, friends, study groups, messages, wallet, store, timer tabs, ghost mode |
| Profile photos | `src/hub.js`, `src/social.js` | Cropped to a 320px square and kept on the phone. Shown to friends in search, on the map, in chats and groups. Off for under-13s |
| Friends | `src/hub.js` | Search rangers by name, add (simulated acceptance), remove, unblock. Only friends appear on your map |
| Study groups | `src/hub.js` | Create, invite friends (up to 12 rangers), group chat, focus together, remove members, rename, delete |
| Onboarding | `src/onboarding.js` | Ranger, name, the eleven questions, and a study plan built from the answers, then the first session |
| Region access | `src/state.js` | A region opens only when you reach its rank and finish every survey in the region before it. No preview |
| Wallet | `src/shop.js` | Coin and Seed balances, earned today, this week and in total, where coins come from, and every earning and spend with its reason. Tap the coin pill |
| Store | `src/shop.js` | Outpost décor, Land Rover paint, sound packs, outfits, sky theme, recovery supplies (coins only) and a conservation donation. Seed packs and the Ranger Pass go through the App Store (StoreKit 2) in the iPhone app |

## What's simulated

- **Friends and their replies.** `FRIEND_SEED` in `src/social.js` has the shape a live friends service would send. Positions are places on the game map, never real-world locations.
- **The server.** Progress, sessions and chats are saved in the browser. In production the timer is validated on the server, as the design doc says.
- **Friend requests, group invites and replies.** Other rangers are simulated and accept straight away. A live service would deliver requests and messages, and check photos before friends see them.
- **App Store products.** The product IDs (`org.serengeti.seeds.*`, `org.serengeti.pass.*`) aren't set up in App Store Connect yet. Until they are, the app offers a clearly labelled test purchase with no charge. To see the real App Store sheets now, open `../iOS/Serengeti.xcodeproj` in Xcode and press Run: the shared scheme uses `Serengeti.storekit`, a local test store with all seven products. Coins are never sold.
- **Both rangers are stand-in art.** The male ranger (`../Characters/male-ranger/`) was drawn to match the existing female warden, for the African illustrators and community panel to replace or refine.

## Useful URL options

`?menu=friends` (or `profile`, `groups`, `messages`) opens a menu page, `?shop=wallet` or `?shop=store` opens the wallet or store, `?scene=moru` jumps into an open region, `?focus=lobo&dist=60` frames a region on the map, `?panel=planner` opens a tab of the field watch, `?demo` fills two weeks of sample sessions, `?avatar=female&name=Kesi` skips the chooser.

## Rebuilding data and screenshots

- `python3 tools/export_data.py` rebuilds `data/map.json` and `assets/` from `../World/data/serengeti-geo.json` and the animal art.
- `python3 tools/shots.py` captures `shots/` with headless Chrome while the server runs.

Geography © OpenStreetMap contributors (ODbL); Lake Victoria from Natural Earth.
