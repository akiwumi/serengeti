# Serengeti — research and app possibilities

Research checked 30 November 2026. Working assumption — “modal timer” means a Pomodoro-style focus timer. The concepts below are proposals for discussion. Gameplay timings, population rules, and character scenarios are invented design examples.

Confirmed visual direction — cute animal caricatures and illustrated human characters in 2D, using flat colours throughout. All landscapes, interface objects, weather, and story scenes follow this illustrated style. Real photographs are excluded from the app's visual assets.

**My recommendation is an animated ranger outpost overlooking a living landscape.** Every focus session completes conservation work. Over several sessions, safer habitat supports healthier animal groups, new arrivals, and eventual births. Between sessions, the player makes a short ranger decision with consequences they can later see in the landscape.

The emotional centre could be a round, expressive elephant family returning to a restored riverbank, a wide-eyed zebra foal reaching adulthood, or familiar sleepy lions settling on a kopje. Individual animals make the outcomes personal. Habitat, migration, and community relationships give those outcomes depth.

**Three directions are worth considering.**

| Direction | Experience | Strength | Main trade-off |
| --- | --- | --- | --- |
| Living ranger outpost — recommended | A persistent landscape, focus patrols, named animal groups, short decisions | Strong emotional attachment with manageable interaction | Needs careful pacing so scenery stays interesting |
| Migration campaign | Each chapter follows seasonal movement across a larger map | Distinctive Serengeti identity and a clear long-term journey | More locations, seasonal art, and narrative dependencies |
| Reserve management simulation | Manage staffing, habitats, budgets, community projects, and several populations | Deep strategy and replayability | Greater balancing burden and more demands on the user's attention |

Start with the outpost. Migration can become its first major expansion. A larger management layer becomes worthwhile if users enjoy the decisions as much as the timer.

**The setting offers more variety than a single savanna scene.**

Serengeti National Park lies in Tanzania within a larger ecosystem connected to neighbouring protected areas and Kenya's Maasai Mara. Its landscapes include open grass plains, woodland, rivers, seasonal waterholes, and granite outcrops called kopjes. Rainfall varies geographically. The broad seasonal pattern includes short rains around November and longer rains around March–April, with substantial variation. Herd movements follow changing grazing and water availability. These patterns support a game built around changing habitat conditions and animal movement. The heritage datasheet contains historical figures, so it should supply setting references rather than current population totals. [UNEP-WCMC heritage datasheet](https://world-heritage-datasheets.unep-wcmc.org/datasheet/output/site/serengeti-national-park/)

For the app, use a fictional ranger sector inspired by this landscape. A regional map can distinguish the protected park, neighbouring communities, and connecting habitat. This leaves room for invented stories while making their geography understandable.

**The timer needs its own satisfying rhythm.**

Pomodoro commonly uses 25-minute work intervals and short breaks. Its creator also emphasises planning, interruptions, estimation, and a sustainable relationship with work. Research on micro-breaks found benefits for vigour and fatigue, while the overall performance effect was not statistically significant. These findings support providing breaks, with flexibility around the exact schedule. [Francesco Cirillo](https://www.pomodorotechnique.com/francesco-cirillo/), [2022 micro-break meta-analysis](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0272460)

Proposed timer modes include a 25/5 default, a configurable longer session, and a short 10-minute session for restarting. Users choose a real task and a ranger assignment before starting. Keep two records — time spent focusing and whether the intended task was achieved. Finishing a timer may still leave a difficult task unfinished, and the app can help the user adjust the next goal.

The main timer could sit on the ranger's radio or field watch. If you meant a literal modal overlay, the same timer could open above the landscape and collapse into a small persistent control.

One cycle could work as follows.

1. Choose a task, duration, and assignment, such as surveying the river corridor.
2. Start focus. The ranger departs and the landscape settles into slow ambient motion.
3. Complete the session. A brief radio report explains the work achieved.
4. Make one optional decision taking roughly 15–30 seconds, such as assigning the next patrol route.
5. Rest. Animals settle, the ranger returns to camp, and interaction can wait until the next briefing.

Give the user a clear way to pause, end early, or record an interruption. A displayed countdown should recover correctly after backgrounding, device sleep, or reopening the app. Saving session state and calculating elapsed time belong in application logic.

**Several existing products offer useful precedents.**

Forest makes accumulated focus visible through growing trees and may wither a tree when a strict session is interrupted. Habitica connects habits and tasks to rewards, character progression, health, and group quests. Serengeti could borrow the general principles of visible accumulation and meaningful progression, then express them through habitat recovery and animal relationships. [Forest](https://www.forestapp.cc/), [Habitica FAQ](https://habitica.com/static/faq)

A controlled gamification study found different effects from different combinations of game elements. Performance feedback supported feelings of competence and task meaningfulness. Avatars, stories, and teammates supported relatedness. This provides a reason to test visible ecological progress and recurring characters. It does not establish that these particular Serengeti mechanics will improve focus. [Sailer and colleagues, 2017](https://doi.org/10.1016/j.chb.2016.12.033)

My design inference is to combine choice of assignment, understandable outcomes, and attachment to familiar animals and people. Track whether users complete useful work and willingly return after an interruption when evaluating the concept.

**Population growth can become the long-term reward.**

Give each species a local group with a population count, habitat condition, and resilience. Keep the first version readable with three visible needs — water, food, and safety. Show a short explanation of any change.

Successful sessions improve conditions or advance a project. Repeated success makes a habitat suitable for arrivals, helps a young animal mature, or advances a breeding milestone. Use an accelerated game calendar so biological events can unfold at a satisfying pace. Explain that this is a simplified simulation.

| Animal group | Proposed focus reward | Proposed pressure | Visible recovery |
| --- | --- | --- | --- |
| Zebra herd | Improve access to safe grazing | Dry grass and a disrupted route | Herd spreads into restored grassland |
| Elephant family | Support corridor monitoring and coexistence work | Crop conflict near the sector boundary | Family returns along an agreed route |
| Lion pride | Improve monitoring and habitat security | Conflict near livestock areas | Pride rests at its familiar kopje |
| Giraffe group | Restore a woodland patch | Declining browse habitat | Young giraffe joins the group |
| Wildebeest herd | Advance seasonal corridor work | Water and grazing conditions shift | Migrating herd reaches the next habitat |
| Vultures | Complete a poisoning-awareness storyline | A suspected poisoning incident | Birds resume visiting a monitored site |

These are gameplay proposals. Species-specific interventions would need ecological review before being presented as educational guidance.

Use appropriate names in the interface — herd, pride, family, or group. Give a few individuals distinguishing features and recurring behaviours. A familiar calf is easier to care about than an isolated increase on a counter.

Cap growth through habitat capacity. Later progress can mean a stable population, greater diversity, successful migration, or resilience through a difficult season. Predators and scavengers can remain part of the living ecosystem without turning routine feeding behaviour into a player failure.

**Missed goals should generate a clear recovery path.**

I recommend recoverable setbacks as the default. A missed commitment can delay conservation work, leave a route unmonitored, or reduce the group's resilience. Sustained unresolved pressure over several active game turns can eventually reduce the local population through departures or unsuccessful breeding. A more demanding mode could add abstract mortality after users choose it.

| Situation | Proposed consequence | Player's recovery option |
| --- | --- | --- |
| A session ends early | Assignment remains partially complete | Resume later or choose a shorter assignment |
| A daily goal is missed | One planned project is delayed | Reschedule it within the weekly plan |
| Several commitments are missed | One group enters a vulnerable state | Spend saved supplies or complete a recovery assignment |
| A pressure remains unresolved | Some animals leave the local sector | Restore habitat and work toward their return |
| User takes time away | Duty passes to the ranger team and simulation pauses | Return to a short briefing |

Set a small limit on unresolved incidents and cap cumulative losses. Reserve supplies earned earlier should help absorb setbacks. A recovery session should fit within the user's planned work time. Rest days and leave can be explicit parts of the ranger schedule.

Example report wording could be, “The river survey is unfinished. The team can cover the northern route while you reschedule.” The report tells the user what happened and presents a useful action.

**Weather can change the decisions available.**

Use a simulated seasonal calendar with a visible forecast. Resolve environmental effects at session boundaries so the user can concentrate during work. The following are proposed event mechanics.

| Condition | Animated change | Gameplay effect | Ranger choice |
| --- | --- | --- | --- |
| Short rains | Clouds build, puddles form, grass greens | New grazing becomes available | Survey an opening route |
| Prolonged dry period | Dust rises and water recedes | Animals concentrate around remaining water | Monitor a shared access point |
| Heavy rain | Tracks become muddy and river levels rise | A patrol route becomes temporarily difficult | Delay the route or deploy a prepared team |
| Severe fire | Smoke and a changed vegetation patch | A habitat needs assessment | Coordinate a response and later survey recovery |
| Seasonal transition | Herd density and movement change | A new migration chapter opens | Prepare the next corridor |

Fire deserves ecological nuance because its effects depend on conditions, timing, and extent. The Serengeti heritage assessment describes a fire-adapted ecosystem alongside risks from damaging hot burns. A fire storyline could distinguish routine management from a severe incident after expert review. [IUCN 2020 assessment, hosted copy](https://obapao.org/sites/default/files/2020-12/Serengeti%20National%20Park%20-%202020%20COA%20-%20en.pdf)

Forecasts can turn weather into preparation. A user who completed monitoring work before a dry period should see that preparation help the animals. Eventually, optional real weather could influence atmosphere, with gameplay forecasts remaining readable and paced for the user.

**Poaching and other human pressures can create substantial ranger stories.**

Real Serengeti conservation work includes collaboration among park authorities, community members, conservation organisations, and tourism partners. Documented activities include de-snaring teams, early warnings for wildlife conflict, village land-use planning, and support for livelihoods. These provide practical foundations for assignments. [Frankfurt Zoological Society](https://fzs.org/en/programs/tanzania/serengeti-national-park/conservation-in-tanzania-partnering-with-communities-for-people-and-nature/)

Possible story arcs include removing snares with a trained team, coordinating a veterinary response, protecting a migration corridor, managing litter near a camp, investigating a damaged boundary, or preparing for vehicle access during rain. Keep poaching incidents abstract, with prevention, reporting, rescue, and teamwork providing the interaction.

A richer event could involve a snare found near a migration route. The player allocates the next assignment to a trained sweep, habitat monitoring, or a community-led prevention project. Each route has a stated benefit and cost. Follow-up reports show how earlier preparation affected the result.

**Local communities should have agency and specific priorities.**

The wider Serengeti includes several communities. Research describes Maasai pastoralists and western communities including Ikoma, Kurya, and Sukuma. A study of benefit sharing found that people weighed conservation benefits against livelihood needs and costs from wildlife incursions. This supports storylines about negotiated priorities, livelihoods, and fair access to benefits. [Kegamba and colleagues, 2023](https://link.springer.com/article/10.1007/s10531-023-02583-1)

Write recurring characters as colleagues and neighbours with expertise — a local ranger, livestock keeper, veterinarian, community representative, farmer, or cooperative organiser. Each can propose projects, raise concerns, and disagree with the player's choices. Consultation with Tanzanian writers and people from represented communities would help shape names, language, clothing, and story details.

Potential interactions include jointly selecting an elephant warning system, improving a livestock enclosure, supporting a locally managed nursery, or discussing a seasonal corridor. A cooperative could decide how a project budget is used. Show agreements kept and projects completed as the basis of a relationship.

For example, a livestock keeper reports lions near an enclosure. The ranger meets the local response team and helps choose an agreed intervention. A later report can show fewer livestock incidents alongside continued lion presence. Keeping both outcomes visible gives the decision weight.

**Cute 2D illustration gives the reserve its visual personality.**

Build animals from clear silhouettes, rounded shapes, expressive eyes, and a few recognisable species features. An elephant can have oversized ears and a flexible trunk, a lion a soft circular mane, and a zebra a compact body with simplified stripes. Keep distinguishing marks consistent as individuals grow.

Use a small flat-colour palette for each scene. Warm ochre grass, muted green woodland, dusty terracotta earth, soft blue water, and a pale cream sky are starting suggestions. Distinguish foreground and distance through solid colour blocks, scale, and overlap. Time of day and weather can switch or animate between palettes while preserving flat fills.

Human characters should share the same rounded, illustrated world, with individuality conveyed through posture, expression, work equipment, and carefully researched clothing. Keep cultural features grounded in consultation with represented communities.

Animal reactions can be affectionate and readable. An elephant calf splashes after recovery, zebra ears perk up when a route opens, and a lion cub curls beside its parent during rest. Vulnerability can appear through quieter movement, drooping posture, and an understandable status indicator. Serious conservation events can use illustrated tracks, damaged equipment, ranger reports, and recovery scenes.

Design limbs, tails, ears, trunks, foliage, and interface objects as reusable shapes suited to Rive rigs. Restrained squash and stretch, blinks, ear flicks, and small anticipation movements can give the flat artwork personality. The full illustrated world can feel alive while its motion remains calm during focus.

**Rive can make each system visible through motion.**

Rive's data binding connects structured View Models and their properties to visual elements and state machines. Reusable instances can hold different values for similar components. These capabilities suit animal behaviours, weather transitions, timer states, and responsive controls. Exact integration depends on the chosen platform and runtime. [Rive data binding guide](https://rive.app/blog/getting-started-with-data-binding)

Suggested animation components include the landscape, animal groups, ranger, weather, radio, field journal, and decision controls. Define a small shared vocabulary for animation data before producing many assets.

| Application value | Proposed Rive response |
| --- | --- |
| Session progress | Ranger moves slowly along the chosen route |
| Time of day | Sky colour, shadows, and camp lighting change |
| Water level | Shoreline and animal gathering points shift |
| Vegetation condition | Grass colour and density change |
| Group condition | Animals rest, walk, graze, drink, or gather |
| Weather type and intensity | Cloud, wind, rain, and dust layers respond |
| Project completion | Short scene reveals the improvement |
| Selected animal | Camera framing changes and its journal entry opens |

Keep the saved population, event outcomes, resource totals, and authoritative timer in application state. Rive presents those values and supplies interactions. This makes outcomes persist when scenes unload and keeps an animation replay from awarding a reward twice.

Represent large populations with a limited visual sample. A wider herd, changing density, silhouettes, and sound can convey scale while the journal holds the count. Build varied idle loops and stagger them so animals feel alive.

During focus, use slow grazing, breathing, grass movement, and cloud drift. Let the session-end report carry the more expressive animation. Give users separate controls for ambience, movement intensity, and reduced motion. Interactive controls should retain keyboard access, readable text, and accessible labels.

Rive advises testing on target devices and warns that complex animation and large assets can consume substantial resources. Prototype the busiest landscape on a representative lower-end device before committing to a large asset library. Reuse assets, limit simultaneous animated groups, and suspend offscreen work where the selected runtime permits. [Rive performance guidance](https://rive.app/docs/getting-started/best-practices)

**A first playable version can test the whole premise in one sector.**

Include one landscape with grassland, a river edge, and a kopje. Start with zebra, elephants, and lions. Give each one a recognisable group and a short progression arc. Include a configurable timer, three ranger assignments, two weather states, a saved reserve journal, and one recoverable setback. Introduce two recurring colleagues through one community partnership story.

The first goal could be restoring a safe route to water over several sessions. The player sees the zebra herd return, earns a field-journal entry, and unlocks the elephant family's corridor project. A later chapter introduces lions and livestock coexistence. Births arrive as chapter milestones after the player has learned how habitat, safety, and population relate.

Later possibilities include a migration campaign, additional habitats, an illustrated wildlife field journal, ranger equipment customisation, and cooperative projects. An in-game camera could collect illustrated animal portraits and scene keepsakes. A shared project could accumulate contributions from friends with different personal schedules. Educational entries can explain the real ecology behind completed storylines.

**A sample week shows how the systems connect.**

On Monday, the user completes a focus session and surveys the river route. On Tuesday, another session advances a community-agreed warning project. Wednesday's forecast signals a dry period. On Thursday, an interrupted session leaves monitoring unfinished, and the herd becomes vulnerable. On Friday, the user spends saved supplies and completes a shorter recovery assignment. At the weekly briefing, the route is functioning and the herd remains stable. After further milestones, a foal joins the group.

The first prototype should establish whether users understand that chain, care about the animals, and return comfortably after a missed goal. Observe whether the animation supports concentration, how long decisions take, and whether users can explain a population change. The timer interpretation and preferred consequence level remain open design choices. The visual direction is confirmed as cute 2D caricatures and flat-colour illustration. Rive capability was researched, but runtime integration and device performance have yet to be prototyped.
