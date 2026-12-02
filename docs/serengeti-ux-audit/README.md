# Serengeti player journey review

Serengeti explains what to tap first. It leaves players to discover how study time, Coins, the calf, and the map relate. The first 10-minute session already earns 8 Coins and helps the calf grow. Showing both results and one next goal would make the value of the session clear.

## What Coins do today

| Player question | Current behavior |
|---|---|
| How do I earn Coins? | A fresh profile starts with 40. The app credits 8 for 10 minutes and 20 for 25 minutes. An early end saves actual focus time and rounds the Coin award to the nearest whole Coin. |
| What can I get with Coins? | Cosmetics and focus sounds. The cheapest current Coin item costs 90, so the first 10-minute session brings a new player's balance to 48. |
| Can I buy Coins? | Coins are earned through play. The separate Acacia Seed packs and Ranger Pass are demo-only in the storefront. The regular Store still shows Seeds and some Seed-only items. |
| How do I advance? | Focus time grows the calf. Stations, the rover, and the boat have separate study milestones. Regions require rank and surveys. None of those unlock checks spend Coins. |

## Where players get stuck

1. **A new player starts with a planting tutorial.** “Start your journey” opens a six-step sequence that starts with planting a seed and includes choosing a ranger before offering a timer. The first actionable focus button gives players no preview of the Coins they'll earn or the first milestone they can reach.
2. **Focus keeps the task clear.** The timer and pause controls give the player one job. Keep the scenic focus session and reveal the reward when the session ends.
3. **The Radio report hides part of the payoff.** It shows minutes saved and growth points. The same saved session can also credit Coins, but the report never displays the amount or the new balance. An early end can earn Coins while contributing zero completed blocks toward the first station. The interface should explain that distinction in plain language.
4. **Wallet takes a detour through the map.** Today → Menu → Wallet loads the 3D reserve along the way. The earn rules sit below a balance dashboard and the ledger. The rules also reference feeding and snares, whose Coin rewards belong to demo gameplay.
5. **The Store gives mixed signals.** The Wallet and cosmetic Store call the balance “Coins”. The earned-rewards screen calls it “Ranger Points” and is also titled “Store”. Station claims live on the rewards screen while cosmetics live in the Store. The latter shows Seed-only items even though regular players have no in-app way to get Seeds.
6. **The map shows gates without a clear next move.** Moru Kopjes requires the first promotion and all three Seronera surveys. The first promotion requires 20 completed focus sessions, five care events or feeds, and two badge levels. Each survey needs 50 minutes of focus assigned to that survey. A generic focus block can grow the calf and earn Coins without advancing any of those surveys.

## Where instructions promise a different action

| Priority | What the player sees | What the app does | Suggested fix |
|---|---|---|---|
| High | **Count the zebra herd**, **Check the Retima hippo pool**, **Rock pool check**, or **Wildebeest calf count** | All surveys use the same assignment-based focus timer. In the regular region view, tapping any animal in a family plays a call and identifies the family. Individual taps cannot record a count. The other named surveys likewise have no inspection or recording step. | Use names such as **Zebra herd survey**, with a visible **Start focus for this survey** button and a progress label like **0 of 50 focus minutes**. Keep the existing saved survey identities when changing display names. If a survey asks for a real count, give it a count control, visible progress, and a completion state. |
| High | **Make this my patrol** | The beacon saves the assignment, flashes a brief message, and closes. To find **Open the timer**, the player must tap the beacon again. Even an assigned timer can show **Unassigned focus** because it displays the study subject and topic, with no patrol fallback. The report omits the credited survey and its progress. | Start the selected survey from the beacon in one tap. Show the survey name on the timer and its remaining minutes on the report. Offer the same control in a plain list for players who cannot find or operate a 3D beacon. |
| High | **Pause** or **End early** | The timer dims the control card after a few seconds. A tap inside the dimmed card can wake the controls and consume the tap. The simulator run reached **End early** and failed to open the confirmation on the first attempt. | Keep these controls operable as they dim, or give the locked view a clearly labeled **Show timer controls** action. |
| High | **Plant an acacia** and **Leave for other apps and your acacia wilts** | The planting step advances an onboarding animation. It does not create an acacia that the regular Reserve tracks. The focus clock can run while the app is backgrounded. The final tutorial screen also describes other apps being blocked even when the Screen Time feature is unavailable. | Show the calf players actually grow. Describe Screen Time blocking when the feature is available and the player has enabled it. |
| High | **Buy a leather field-journal cover** or **Buy a rain cape** | The Store can debit Coins and mark the item owned. The journal cover has no appearance applied to a journal. The cape explicitly says the outfit art is pending, but its Coin purchase control is still offered. | Remove purchase access until each item has a visible effect. Surface already-owned items when that effect is available. |
| Medium | **Launch river patrol** | After the boat is earned and equipped in the Western Corridor, this can launch a scenic boat ride. The voyage itself records no survey progress. | Label it **Take a river ride**. Use **Start river survey** for the separate action that credits focus minutes. |
| Medium | **Use** a purchased sound pack | The Shop toggles its equipped state. The focus player actually reads the soundscape selected in focus settings, so **Use** can leave the current sound playing. | Have **Use** select the soundscape and show that same selection in the timer. |

## Recommended first pass

**Today → Focus → Session saved → Next milestone.** Use four views with clear jobs.

| View | What the player sees |
|---|---|
| Today | **Start 10-minute focus** with “Earn 8 Coins and help your calf grow.” Offer duration and topic as secondary controls. Show one current milestone below the focus button. |
| Session saved | “10 minutes focused · +8 Coins” and the calf's progress. Offer one next action that fits the player's state, such as **Meet your calf**, **Start a survey**, or **Claim your station**. Make reflection optional. |
| Reserve | Show the calf, one next unlock, and its remaining requirements. The first station currently needs 3 completed blocks, on 2 study days, totaling at least 45 minutes. When a survey is next, **Start survey** opens the timer with that survey selected. **Explore map** opens the 3D view. |
| Shop | Use **Coins** consistently. Show the balance, “Earn Coins by focusing,” and available cosmetics. Put the ledger under **Coin history**. Show premium items only when players can acquire them. If monetization returns, direct cosmetic purchases would avoid a second player-facing currency. |

Bring **Today**, **Plan**, and **Reserve** into the primary navigation. Give the balance a direct path to the Shop. Move friends, chats, settings, and detailed stats behind secondary navigation. Use real buttons with accessible names for the balance and map controls, text for lock requirements, and a live announcement for a credited reward.

Use the zebra survey as the first acceptance check. A player should be able to open it from Seronera, see exactly what counts, start it once, see its title while focusing, and see credited minutes against the same survey afterward. Apply that check to every other action that uses an outdoor task verb.

The map uses pointer-driven labels for region and survey actions. Provide an accessible button list for those same actions and show the selected survey in text. The simulator test also found the underlying Today button in the accessibility tree while the welcome dialog visually covered it. Check focus isolation in the dialog and verify both paths with VoiceOver.

### Two ways to simplify progression

- **Clarify the existing rules first.** Show the reward immediately and route each player to a specific milestone. This addresses the confusing journey and preserves the value of saved history, ranks, surveys, and balances.
- **Also reduce the number of gates.** Make the starter station the first visible milestone and give later regions one on-screen goal at a time. This can shorten the path to a first payoff, but it requires deciding how existing unlocks and partial survey progress carry over.

Start with the first option. Use a short first-run test to see whether players can start focus, predict the Coin reward, explain what Coins buy, and start the activity that advances their next unlock. If players can explain the rules but still feel stuck, simplify the gates in the next pass.

## Start screen and accounts

The current welcome buttons enter the reserve tutorial and the local backup screen. Serengeti has a device-local study repository and optional private iCloud backup. It has no configured account service in this workspace.

Use the existing artwork for a button-free splash while the app checks for a saved session. Route straight to **Home** after a successful session restore. Show the separate account welcome screen only when the player needs to create an account or log in. Treat **Today**, with the focus button and next milestone, as Home.

| Player state | Route |
|---|---|
| First launch or signed out | **Splash → Account welcome**, with **Create account** and **Log in**. |
| Creating an account | Collect email and password, confirm the email, then offer a short, skippable setup for the ranger name and first focus session. Continue to **Home**. |
| Returning with a saved session | **Splash → Home**. Restore the session securely from iOS Keychain and refresh it as needed. Route to **Log in** if the saved session is no longer valid. |
| Returning without a saved session | Log in with email and password, then open **Home**. Keep the first-run tutorial out of this route. |
| Forgot password | From **Log in**, request a reset email. Its one-time link opens **Set new password**, then the player can sign in. |
| Managing an account | Put **Sign out** and **Delete account** under **Settings → Account**. Show what deletion removes, verify the player's identity, and require explicit confirmation. Clear account data and revoke sessions after the service confirms deletion. |

After the first successful login on a device with an existing local reserve, offer to bring that reserve into the account. Preserve the plan, study history, named calf, and earned balances. Keep each account's saved progress separate on devices used by more than one person.

Real signup, recovery emails, and deletion require an identity service, email delivery, and a reset link configured for Serengeti. Verify new signup, automatic login on relaunch, a recoverable expired session, password reset, and account deletion with two test accounts before release.

On a cold launch with a valid saved session, the account welcome screen should never flash between the splash and Home. If a focus timer is running or paused, show its current state on Home.

## Weather and lighting

Before the weather update, the Reserve took its lighting from the device clock. It rendered night from 7 p.m. until 5 a.m. and could resume a saved rain spell across launches. Replaying a late-evening launch with a saved rain spell produced both effects. The normal iPhone launch uses the preset-free URL.

**Settings → Weather** now has two independent controls.

| Setting | Options |
|---|---|
| Weather | **Rotating**, **Clear**, **Cloudy**, **Rain**, **Thunderstorm**, **Dry-season dust**, or **Morning mist**. Rotating weather uses all six conditions. A selected condition persists across launches. |
| Lighting | **Day/night cycle**, **Permanent day**, or **Permanent night**. Show **Day length** when the cycle is selected. Use whole hours from 1 to 24 for a complete cycle. |

The default is rotating weather and a one-hour, daylight-first cycle, so an evening player sees a daylight scene on first use. A fixed weather choice can run with cycling or permanent lighting. The map and all region scenes use the same settings.

On the iPhone simulator, I selected Cloudy with permanent night, switched to permanent day, and relaunched. The daytime map kept the saved cloudy setting. The prototype regression tests also verify all six weather conditions, the cycle length, and the migration from an old saved rain spell. [Weather settings](screenshots/11-weather-settings.png)

## Verification

The current iPhone simulator build and shared implementation were used for this review. The 10- and 25-minute examples were reproduced through the session crediting function. The 11 existing prototype tests passed. Production checkout and physical-device VoiceOver and larger text require separate verification.

| Simulator screen | Observation |
|---|---|
| [01 Welcome](screenshots/01-welcome.png) | “Start your journey” starts the tutorial. “I already have a reserve” routes to backup and restore. |
| [02 Plant an acacia](screenshots/02-plant-acacia.png) and [03 Leaving for other apps](screenshots/02b-leave-other-apps.png) | The first-run tutorial introduces a tree mechanic that the regular Reserve does not track. |
| [04 Today](screenshots/03-today.png) | The main focus button is easy to spot. Its reward and the next milestone are missing. |
| [05 Focus](screenshots/04-focus.png) | The timer communicates time remaining, with study controls along the bottom. |
| [06 Menu](screenshots/06-menu.png) | Wallet and Store are visible below the map-backed menu. |
| [07 Wallet](screenshots/07-wallet.png) | The balance is visible. The earning rules follow the totals and ledger. |
| [08 Store](screenshots/09-store.png) | The catalog shows Coins and Seed prices. |
| [09 Map](screenshots/10-map.png) | The simulator rendered night on a late-evening launch. The map shows rank counters and an open region label. |

The simulator run stopped before capturing a saved report and Seronera's detailed scene. Those findings are grounded in the shared implementation.

Source references for [session crediting](../../Prototype/src/study-store.mjs), [Wallet and Store](../../Prototype/src/shop.js), [navigation and Reserve](../../Prototype/src/today.js), [region interactions](../../Prototype/src/scene.js), [focus timer and soundscape](../../Prototype/src/focus.js), [first-run tutorial](../../Prototype/src/intro.js), [territory eligibility](../../Prototype/src/state.js), [promotion and survey requirements](../../Prototype/src/achievements.js), and [station milestones](../../Prototype/data/rewards.json).
