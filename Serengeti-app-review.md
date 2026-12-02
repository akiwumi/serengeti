# Serengeti: app review against the leading focus apps

Reviewed 1 December 2026 from the design docs, the prototype code and the screenshots. Competitor comparison draws on the 1 December research (Forest, Focus Friend, Finch, Flora, YPT, Study Bunny) and on Structured, Opal and Tiimo, the leaders in planning and app blocking.

## The core problem

Serengeti is meant to be a focus timer and study planner that happens to have a living world, but the build behaves like a 3D game with a timer tucked inside it. The leading apps all make focus the main thing and keep the world passive. Forest's tree, Focus Friend's bean and Finch's bird all grow while you work, and there is almost nothing to *do* with them between sessions. That restraint is why people trust them.

## Workflow fixes, in order of impact

1. **Make starting a session one tap.** Right now the timer sits in a "Field watch" panel over the map, behind five mode chips and a task dropdown. On iPhone it shrinks to a small pill at the bottom of the region (screenshot 12). The app should open on today's next planned block with a large Start button already set: subject, topic and length chosen by the planner. The world should be what you see after a session, not the home screen.

2. **Stop the world from competing with the work.** Planting grass, harvesting hay, feeding families, clearing snares and free 3D camera control are all things to tap outside a session (`Prototype/src/scene.js:311–363`). For someone who opened the app to avoid their phone, that is just another distraction. Every bit of progress should come from focus minutes. Between sessions, allow the one 15–30 second decision the design doc already specifies, and nothing more.

3. **Get rid of most of the currencies.** The HUD shows coins, hay and field notes as unlabelled icons, and the state also tracks Seeds and XP, plus Focus, Care and Badges for promotion. The design doc says two currencies. Keep Ranger Points and Seeds and drop the rest.

4. **Shorten onboarding to reach the first session in about 60 seconds.** It's currently 18 screens before the first timer (`Prototype/src/onboarding.js:45`), which is where most installs are lost. Ask for the ranger and a name, run the 10-minute first session, then ask the planner questions afterwards, a couple at a time over the first two days.

5. **Put the emotional hook in.** The design centres on choosing your first family and naming the baby, but that isn't built. Families are generic "zebra family" with a hunger meter. A named calf you watch grow is what brings people back. That is Finch's whole model.

6. **Fix battery drain.** The 3D scene renders at full frame rate for the whole 25 minutes while the screen is kept awake (`Prototype/src/main.js:454–473`). People will see Serengeti at the top of their battery settings and delete it. During focus, drop to a still or nearly still frame, or show a calm 2D view of the outpost.

7. **Fix the phone layout.** On iPhone the rank card and survey labels are cut off at the right edge.

## Missing features that keep users with the leaders

| Feature | Who has it | Why it matters |
| --- | --- | --- |
| Live Activity and Dynamic Island countdown | Forest, Focus Friend, Structured | Users expect it now, and it lets them lock the phone without losing the timer |
| Home Screen widgets showing your family, today's plan and streak | Finch, Forest | A daily reminder you see without opening the app. This is Finch's biggest retention lever |
| Real app blocking through the Screen Time API | Forest Deep Focus, Opal, one sec | Strict mode currently only logs that you left the app. Without blocking, "staying off my phone", one of the five onboarding reasons, isn't really served |
| Accounts, iCloud sync and backup | All of them | All progress sits in the web view's localStorage, which iOS can wipe. If a student loses a 60-day streak and a grown family, they won't start again |
| Real friends | YPT, Forest Plant Together | Every friend is simulated. Focusing together is the strongest social reason to come back |
| Missed-session handling and a weekly briefing | Structured, Tiimo (rescheduling), Finch (gentle return) | The design doc covers both, but neither is built. Coming back after a bad week without guilt is what separates apps people keep from apps people abandon |
| Calendar sync | Structured, Flow Pro | It's designed but not built, and it puts the plan alongside the rest of the user's life |
| Streak protection, such as a rest-day freeze | Duolingo, Finch | Losing a streak is the most common moment people quit |

Later, once the above is done: Apple Watch, Focus filters and Shortcuts.

## Features to cut or postpone

- **Hay, grass plots, feeding and field notes:** chores and extra currencies (see point 2).
- **"Preview all regions" button:** it contradicts the rule in `Prototype/src/state.js` that there is no preview. If it's a developer tool, hide it.
- **Five timer mode chips:** the planner should choose the length, with an override behind a tap.
- **Profile photos, searching rangers by name and study groups of 12:** these bring a lot of moderation and child-safety work for v1. Use invite codes and links with the ranger avatar, and keep groups small.
- **Full 3D navigation as the main way to use the app:** keep it for exploring, but it shouldn't be required to get anything done.

## What to keep

The planner is the real advantage. Forest and Focus Friend have nothing like it, and Structured and Tiimo have no world to care about. Also keep the radio report after each session, the "did you finish what you planned?" question, the stats and the rule that setbacks can always be recovered. Together, a planner that builds the week, one-tap sessions and a named family that grows quietly is a product none of the leaders offer.

## First change to make

A one-tap "Start next block" home screen, with the 3D world throttled during focus.
