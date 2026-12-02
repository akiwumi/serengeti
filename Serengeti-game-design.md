# Serengeti: game design document

Combined 1 December 2026 from four earlier documents: the research and app ideas, the features, store and friends research, the world, map and progression design, and the onboarding and study planner. Where they disagreed, the later decision stands and the change is noted.

Gameplay timings, prices, population rules, ranks, character scenarios and unlock requirements are proposals to test in play. Research on other apps was checked between 30 November and 1 December 2026. App Store prices are US listings and vary by country, and several third-party sources disagree with each other, so confirm every price before using it as a benchmark.

## Contents

1. The concept
2. Look and feel
3. Onboarding
4. Who makes the characters
5. The focus loop
6. The study planner
7. The map and regions
8. The warden's ranks
9. Families and populations
10. Setbacks and recovery
11. Weather and seasons
12. Human pressures and communities
13. The store
14. Friends, competition and trading
15. Rules and risks
16. The art library
17. Build order
18. Open questions
19. Sources

## 1. The concept

**Serengeti is a focus timer and study planner set at an animated ranger outpost overlooking a living 3D landscape.** The player creates their own Black African warden, tells the warden what they need, and receives a study plan and a calendar. Every focus session completes conservation work. Over many sessions the habitat recovers, animal families grow, new arrivals appear and babies are born. Achievements earn promotions, each promotion gives the warden new abilities and room for more families, and new regions of the Serengeti open on the map.

The emotional centre is the families themselves: a round, expressive elephant family returning to a restored riverbank, a wide-eyed zebra foal reaching adulthood, sleepy lions settling on a kopje. Individual animals make the outcomes personal. Habitat, migration and community relationships give those outcomes depth.

Three directions were considered.

| Direction | Experience | Strength | Main trade-off |
| --- | --- | --- | --- |
| **Living ranger outpost (chosen)** | A persistent landscape, focus patrols, named animal families, short decisions | Strong emotional attachment with manageable interaction | Needs careful pacing so scenery stays interesting |
| Migration campaign | Each chapter follows seasonal movement across a larger map | Distinctive Serengeti identity and a clear long-term journey | More locations, seasonal art and narrative dependencies |
| Reserve management simulation | Manage staffing, habitats, budgets, community projects and several populations | Deep strategy and replayability | Greater balancing burden and more demands on the user's attention |

The outpost is the core. The map and the warden's promotions carry the player into the migration over time, and a deeper management layer becomes worthwhile if players enjoy the decisions as much as the timer.

The business model is a free game with no ads, a fair two-currency store and a small subscription. Everything that helps a user focus stays free. People pay for looks, comfort and more of the game, never for an advantage over their friends.

### The setting

Serengeti National Park lies in Tanzania within a larger ecosystem connected to neighbouring protected areas and Kenya's Maasai Mara. Its landscapes include open grass plains, woodland, rivers, seasonal waterholes and granite outcrops called kopjes. Rainfall varies geographically. The broad pattern includes short rains around November and longer rains around March and April, with substantial variation. Herd movements follow changing grazing and water. These patterns support a game built around changing habitat and animal movement. The UNEP-WCMC heritage datasheet contains historical figures, so it supplies setting references rather than current population totals.

The map uses the real regions of the ecosystem. The outposts, characters and stories within them are invented.

## 2. Look and feel

This section replaces the original "flat colour throughout" rule. The animals and people stay 2.5D. The world around them is 3D with real depth.

**The world is a soft 3D diorama that looks as though it was made from the same material as the animals.** The animals have rounded forms, soft gradient shading with no outlines, a faint paper grain, dot eyes with a white catchlight and a warm muted palette. The warden matches them. Real photographs are excluded from the game's visual assets.

| Element | Direction |
| --- | --- |
| **Forms** | Rounded and slightly swollen. Acacia canopies are soft flat-topped cushions, kopjes are smooth stacked boulders, grass grows in plump tufts. No sharp edges and no realistic detail |
| **Shading** | Soft two or three step gradients with a gentle rim of light. No shiny highlights. Baked soft shadows where objects meet the ground |
| **Texture** | The same faint paper grain as the animals, laid over everything so the 3D and the 2.5D read as one surface |
| **Palette** | Warm ochre grass, sage woodland, terracotta earth, dusty blue water and a pale warm sky, all slightly muted to match the animals |
| **Depth** | Three layers. A foreground frame of grass and branches, a midground where the animals live, and a background of kopjes and horizon fading into haze. Distance is shown by scale, overlap and atmospheric haze |
| **Camera** | A raised three-quarter view with a narrow lens, so the scene feels like a model on a table. A light blur on the foreground and far horizon sharpens the diorama feeling. Panning gives gentle parallax |
| **Light** | Dawn, midday, golden hour and night, with long shadows at the ends of the day, camp lanterns after dark and rain darkening the ground |

### Putting 2.5D animals into a 3D world

The animals are drawn side-on with their faces turned towards us. That is charming, but it means they cannot walk towards or away from the camera convincingly. The world is built around this.

1. Each animal is a flat sprite standing in the 3D scene and always facing the camera, with a soft contact shadow under its feet so it sits on the ground.
2. Animals move across the screen, left or right. Turning around is a quick flip with a small squash.
3. Paths, rivers and grazing areas run across the view rather than into it. Depth comes from placing animals nearer or further away.
4. Animals use the existing life-stage art. A calf literally grows from the baby drawing to the toddler drawing and onwards as the game calendar moves.
5. Idle movement such as breathing, ear flicks, tail swishes and blinks comes from cutting each animal into parts and rigging them in 2D.

### Character and motion

Keep distinguishing marks consistent as individuals grow. An elephant has oversized ears and a flexible trunk, a lion a soft circular mane, a zebra a compact body with simplified stripes. Restrained squash and stretch, blinks, ear flicks and small anticipation movements give the artwork personality.

Animal reactions are affectionate and readable. An elephant calf splashes after a recovery, zebra ears perk up when a route opens, a lion cub curls beside its parent during rest. Vulnerability shows through quieter movement, drooping posture and a clear status indicator. Serious conservation events use illustrated tracks, damaged equipment, ranger reports and recovery scenes.

During focus the motion stays calm: slow grazing, breathing, grass movement and cloud drift. The session-end report carries the more expressive animation. Players get separate controls for ambience, movement intensity and reduced motion. Interactive controls keep keyboard access, readable text and accessible labels.

### Technology

Rive or Spine animates the animals, the warden and the interface. A 3D engine renders the world. Unity and Godot both handle 2D characters in a 3D scene well on phones. This replaces the original plan for Rive to draw everything.

Rive's data binding connects structured values in the app to visual states, which suits animal behaviour, timer states and controls. The same vocabulary drives the 3D scene.

| Application value | Visual response |
| --- | --- |
| Session progress | The warden moves slowly along the chosen route |
| Time of day | Sky colour, shadows and camp lighting change |
| Water level | Shoreline and animal gathering points shift |
| Vegetation condition | Grass colour and density change |
| Family condition | Animals rest, walk, graze, drink or gather |
| Weather type and intensity | Cloud, wind, rain and dust layers respond |
| Project completion | A short scene reveals the improvement |
| Selected animal | The camera frames it and its journal entry opens |

The saved population, event outcomes, resource totals and authoritative timer live in application state. The animation presents those values. This makes outcomes persist when scenes unload and stops an animation replay from awarding a reward twice.

Large populations are shown by a limited visual sample. A wider herd, changing density, silhouettes and sound convey scale while the field journal holds the count. Idle loops are varied and staggered so animals feel alive.

Complex animation and large assets consume a lot of resources on phones. Prototype the busiest scene with ten animated animals on a lower-end Android phone before choosing the engine or committing to a large asset library. Reuse assets, limit simultaneous animated groups and suspend offscreen work.

## 3. Onboarding

Onboarding runs in three short acts and takes about four minutes. Everything after the warden's name can be skipped and finished later, because a long questionnaire before any play loses people.

### Act one: the warden

The scene opens at dawn on the edge of Seronera Valley. A Land Rover pulls up at an empty outpost and the Chief Park Warden, an older mentor who returns at every promotion, steps out to welcome the new recruit.

The player chooses a male or female warden. Every warden is a Black African man or woman, drawn in the same soft 2.5D style as the animals.

| Choice | Options |
| --- | --- |
| **Warden** | Male or female |
| **Skin tone** | Five deep and medium-deep brown tones with warm undertones. Shading must keep dark skin rich and warm, never grey or flat |
| **Hair** | Short coils, close crop, twists, locs, braids, cornrows, a high puff, a fade, bald, and a headwrap for off-duty scenes. The bush hat sits naturally over each |
| **Face** | Two or three face shapes, eye shapes and smiles, freckles, a gap tooth, dimples, glasses |
| **Facial hair** | None, stubble, a short beard or a moustache, for any warden who wants it |
| **Build** | Slim, average and broad |

Every option is free. The warden's face, body and hair are never sold. Faces and hairstyles need care so that features are varied and specific and never slide into caricature, which is why they are drawn and reviewed as described in section 4.

The player types a name. A row of suggestions sits underneath for anyone who wants help, drawn from across East Africa, such as Amani, Baraka, Neema, Zawadi, Juma and Imani. The name appears on the warden's badge, in radio reports and on the friends list. Names pass through a profanity filter, and the player can change the name once for free.

The player chooses two personality traits from eight. Traits shape how the warden talks, how the warden moves while idle and how the warden reacts to success and setbacks. They give no advantage in leagues or trades.

| Trait | How the warden talks | Idle habit | Small flavour in play |
| --- | --- | --- | --- |
| **Calm** | Unhurried and reassuring. "No rush. The river will still be here." | Sits and watches the horizon | Setback reports are gentle |
| **Cheerful** | Warm and encouraging, celebrates every finished session | Hums and waves at passing animals | Bigger celebrations after sessions |
| **Brave** | Direct and confident, likes a challenge | Checks the perimeter | Suggests stretch goals |
| **Curious** | Asks questions and points things out | Peers through binoculars | Finds extra field-journal facts |
| **Wise** | Speaks in proverbs and reflections | Writes in the field journal | Weekly reflection prompts |
| **Witty** | Dry jokes and teasing | Tosses a pebble, juggles a water bottle | Funnier radio reports |
| **Gentle** | Soft-spoken, very caring with the animals | Kneels to watch small creatures | More close-up animal moments |
| **Determined** | Firm and focused, keeps the player to the plan | Stretches and laces boots | Firmer reminders when sessions are missed |

Two traits combine. A calm and witty warden makes quiet jokes, while a brave and determined warden pushes harder. Every line of dialogue is written in a version for each trait, so eight is the most to launch with. The player can change traits at any time in settings.

### Act two: what the player needs

The Chief Park Warden hands over to the player's new warden, who sits down with them at the outpost table with a notebook. The questions are asked in the warden's own voice, one per screen, mostly as tap answers, and any of them can be skipped.

| # | Question | Answers | What it shapes |
| --- | --- | --- | --- |
| 1 | What brings you to the Serengeti? | Studying for exams or a course, a work project, writing or creative work, building a habit, staying off my phone | Which planner the app builds |
| 2 | What are you working on? | Subjects, courses or projects by name, each with a difficulty from easy to hard | The list the outline is built from |
| 3 | Any deadlines coming up? | Exam dates, coursework deadlines, project launches, or none | Priorities and the countdown |
| 4 | When are you free to focus? | Tap time blocks on a week grid, or import from your calendar | Where sessions can be placed |
| 5 | When is your mind sharpest? | Early morning, late morning, afternoon, evening, late night | Hard subjects go in the sharpest slots |
| 6 | How many hours a week do you want to give this? | A slider, with a suggestion based on deadlines | Weekly total |
| 7 | How long can you focus at a stretch right now? | 10, 15, 25 or 50 minutes | Session length, which grows over time |
| 8 | What usually gets in the way? | Getting started, my phone, losing focus, too much to do, feeling tired | Tips, strict mode and reminders |
| 9 | Do you want a rest day? | Pick days off | Days kept free |
| 10 | How should I remind you? | Times, frequency or none | Notifications |
| 11 | How old are you? | Age bracket | Privacy and social settings for younger players |

Students can also photograph a timetable or a syllabus, or paste the text. An AI model reads it and fills in subjects, topics and dates for the player to check and correct. This is optional and the player always confirms the result.

Calendar access is asked for only when the player taps "import from my calendar", with a plain explanation of what is read. The app reads when the player is busy and never reads event details it does not need.

### Act three: the plan

The warden takes a minute "drawing up the patrol plan" while a short animation plays, then presents the study outline and the calendar described in section 6.

### The first session

The warden says, "Let's start with a short one," and the first session is ten minutes long whatever the player chose, so the first experience is a success. When it ends, the warden reports the first survey of the valley, and the player chooses their first animal family.

## 4. Who makes the characters

This is decided. The people in Serengeti are drawn by African illustrators and reviewed by people from the communities the game shows. A game set in Tanzania, with Black African heroes and real communities around them, should be shaped by the people it depicts.

### The illustrators

The wardens, the Chief Park Warden and every community character are designed by African illustrators, ideally from Tanzania or Kenya, who are paid properly and credited by name in the game and the store listing. They work from the existing style of the animals and the female warden, so the world stays consistent, but they decide how faces, hair, skin and bodies are drawn.

### The reviewers

A small paid panel reviews character sheets, clothing, names, dialogue and story scenes before anything is final.

| Who | What they review |
| --- | --- |
| Tanzanian rangers or former rangers | Uniforms, ranks, equipment and how ranger work is shown |
| Maasai community members | Maasai characters, dress, livestock stories and land |
| Members of the western Serengeti communities, including Ikoma, Kurya and Sukuma | Their characters, farming and wildlife-conflict stories |
| A Swahili speaker and editor | Names, greetings, phrases and translations |
| Tanzanian writers | Dialogue, story arcs and tone |

### How it works

1. Reviewers see sketches early, before any polished art, so changes are cheap.
2. Each character and story scene is signed off before production.
3. Reviewers can stop or change anything they find wrong, and their decision stands.
4. Everyone involved is paid for their time and credited.
5. The panel looks again before each major release, because new regions bring new characters and communities.

This adds time and cost before character art can be finished, so the illustrators and the panel are recruited first, before the male warden and the appearance options are drawn.

## 5. The focus loop

Pomodoro commonly uses 25-minute work intervals and short breaks. Its creator also emphasises planning, interruptions, estimation and a sustainable relationship with work. Research on micro-breaks found benefits for vigour and fatigue, while the overall effect on performance was not statistically significant. Breaks are provided, with flexibility around the exact schedule.

Timer modes are a 25/5 default with a long break after four sessions, a configurable longer session and a short 10-minute session for restarting. The study planner suggests the length, and the player can override it. The app keeps two records: time spent focusing and whether the intended task was achieved. Finishing a timer may still leave a difficult task unfinished, and the app helps the player adjust the next goal.

The timer sits on the warden's radio or field watch. It can also open above the landscape and collapse into a small persistent control.

### One cycle

1. Choose a task, duration and ranger assignment, such as surveying the river corridor. The planner usually suggests all three.
2. Start focus. The warden departs and the landscape settles into slow ambient motion.
3. Complete the session. A brief radio report in the warden's voice explains the work achieved.
4. Make one optional decision taking roughly 15 to 30 seconds, such as assigning the next patrol route.
5. Rest. Animals settle, the warden returns to camp, and interaction can wait until the next briefing.

The player can pause, end early or record an interruption. The countdown recovers correctly after backgrounding, device sleep or reopening the app. Session state and elapsed time are calculated in application logic and validated on the server, never by the device clock alone.

### Features every timer needs

These turn up in nearly every popular timer. Leaving one out makes the app feel unfinished.

1. Pomodoro timer with 25/5 by default and a long break after four sessions.
2. Pause, skip, end early and a clear record of interruptions.
3. A task or tag on each session.
4. Daily and weekly stats, a streak and a history calendar.
5. Notifications and a lock-screen or widget countdown.
6. A few ambient sounds.
7. A visible thing that grows with your effort. In Serengeti, the families and the habitat.
8. Some way to focus alongside friends.

### Why the game helps

Forest makes accumulated focus visible through growing trees and may wither a tree when a strict session is interrupted. Habitica connects habits and tasks to rewards, character progression and group quests. Serengeti borrows visible accumulation and meaningful progression, and expresses them through habitat recovery and animal families.

A controlled gamification study found different effects from different combinations of game elements. Performance feedback supported feelings of competence and task meaningfulness. Avatars, stories and teammates supported relatedness. This is a reason to test visible ecological progress and recurring characters. It does not establish that these particular mechanics will improve focus. The measures that matter are whether players complete useful work and willingly return after an interruption.

## 6. The study planner

The planner turns the onboarding answers into a study outline and a calendar.

### The study outline

The outline breaks each subject or project into topics and estimates how many focus sessions each one needs. The player can edit, reorder, merge or delete anything.

```
Biology, exam 14 January, hard, 18 sessions
  Cells and organelles                 3 sessions
  Genetics                             5 sessions
  Ecology                              4 sessions
  Revision and practice papers         6 sessions
History, essay due 20 December, medium, 8 sessions
  Research                             3 sessions
  Draft                                3 sessions
  Edit and references                  2 sessions
```

Each topic becomes a ranger assignment. Finishing the sessions for Genetics might complete a river survey, so progress on the study plan and progress in the Serengeti are the same thing.

### The calendar

The calendar places sessions into the player's free time using plain rules.

1. **Deadlines first.** Subjects with the nearest deadlines and highest difficulty get the most sessions, and their share rises as the date approaches.
2. **Sharpest hours for the hardest work.** Hard subjects go into the times the player chose as their best.
3. **Spread it out.** Each topic is revisited across several days instead of crammed into one. Spacing practice out and testing yourself are the two techniques with the strongest evidence behind them, so revision sessions are scheduled as self-testing.
4. **Mix it up.** Different subjects alternate within a day, so no day is four hours of one thing.
5. **Start below capacity.** The first week fills only about 70 percent of the hours the player offered. People consistently underestimate how long tasks take, and an achievable first week builds trust in the plan. The load rises each week the player keeps up.
6. **Leave slack.** One free block a week catches anything that slipped. Rest days stay empty.
7. **Plan in specific terms.** Each block says what, when and where, such as "Tuesday 9:00, Genetics, two sessions, at the library". Specific plans of this kind are more likely to be carried out than vague intentions.

The calendar has a week view and a month view with a countdown to each deadline. Every block shows its subject, the number of sessions and the ranger assignment it completes. Tapping a block starts its timer. The plan syncs to Apple, Google or Outlook calendars, so sessions appear beside everything else in the player's life.

### When things change

| What happens | What the planner does |
| --- | --- |
| A session is missed | Moves it into the next slack block and tells the player in one line |
| Several sessions are missed | The warden offers a lighter week and spreads the work towards the deadline |
| The player is ahead | Offers an extra topic, an early revision pass or a day off |
| A deadline is added or moved | Rebuilds the remaining weeks and shows what changed |
| A subject turns out harder than expected | The player marks it, and it gets more sessions |

Every Sunday the warden gives a weekly briefing that shows what was done, how the animals are and the plan for the coming week, and asks the player to confirm it.

## 7. The map and regions

The overall map is a hand-crafted 3D model of the whole Serengeti, seen from above like a relief map on a table. Regions the player has not reached are covered in drifting cloud and drained of colour. When a region unlocks, the cloud parts and the land fills with colour. The warden's vehicle drives the roads between outposts, and in later chapters the great herd can be seen moving across the map with the seasons. Tapping an unlocked region zooms down into its 3D scene.

| Order | Region | What it looks like | Families that live there | How it opens |
| --- | --- | --- | --- | --- |
| 1 | **Seronera Valley** | The heart of the park. A slow river lined with sausage trees, open grass and the first ranger outpost | Zebra, giraffe, warthog, vervet monkey, elephant | Start of the game |
| 2 | **Moru Kopjes** | Great granite outcrops rising from the grass, with shade and hidden pools | Lion, rhino | Rank of Ranger |
| 3 | **Southern Plains and Ndutu** | A vast short-grass plain with a shallow lake, where the herds give birth in the rains | Wildebeest, cheetah, spotted hyena, ostrich, Thomson's gazelle | Rank of Senior Ranger |
| 4 | **Western Corridor** | The Grumeti River winding through woodland towards Lake Victoria, with deep hippo pools | Hippo, elephant | Rank of Head Ranger |
| 5 | **Lobo Hills** | Rolling hills and rocky ridges in the north-east, cooler and greener | Elephant, giraffe, lion | Rank of Assistant Warden |
| 6 | **Northern Serengeti and the Mara River** | Steep riverbanks where the herds make their famous crossing | Wildebeest, zebra, everyone on migration | Rank of Park Warden |
| 7 | **The whole ecosystem** | Every region linked, with the migration moving through all of them over the year | All | Rank of Chief Park Warden |

Each region also needs a story requirement, such as finishing the previous region's chapter, so that rank alone is not enough. This stops a player rushing ahead without learning how the regions work.

## 8. The warden's ranks

The warden is the player's own character and guide. The warden introduces each region, explains every new ability, reads the radio reports after sessions and reacts to how the animals are doing, always in the personality the player chose. With each promotion the uniform changes, so the rank is visible at a glance.

| Rank | Families in the warden's care | New abilities | Visible change |
| --- | --- | --- | --- |
| **Trainee Ranger** | 1 | Foot patrols, binoculars, field journal, water and grass surveys | Plain uniform and bush hat |
| **Ranger** | 2 | Radio, camera traps that show animals at night, first community contact | Shoulder flash and radio on the belt |
| **Senior Ranger** | 3 | Patrol bicycle, de-snaring sweeps, early warning for weather | Rank stripe and a bicycle at the outpost |
| **Head Ranger** | 4 | Land Rover, a ranger team who cover routes while the player rests, veterinary call-outs | New hat badge and a vehicle |
| **Assistant Warden** | 5 | Community partnership projects, habitat restoration, rescue and release of orphaned young | Smart field jacket and a second outpost |
| **Park Warden** | 6 | Aerial surveys by light aircraft, corridor agreements between regions, moving a family to a better region | Warden's insignia and an airstrip on the map |
| **Chief Park Warden** | Up to 8 | Oversight of the whole migration, seasonal planning across every region, mentoring friends' rangers | Full dress uniform and a headquarters building |

### How promotion works

Promotion rewards care, not only time. Each rank asks for three kinds of progress.

1. **Focus.** A total of completed focus sessions, such as 20 for Ranger and 60 for Senior Ranger.
2. **Care.** A milestone with the current families, such as a calf reaching the next life stage or a vulnerable family recovering.
3. **Achievements.** A set number of badges, which can come from streaks, projects, recoveries or helping friends.

When all three are met the warden is called to headquarters by the Chief Park Warden for a short promotion scene and receives new insignia, and the map opens its next region. The promotion is permanent. A bad week can make a family vulnerable, but it never costs a rank.

## 9. Families and populations

The life-stage art defines a family. Each species has a baby, toddler, preteen, teenager, mother, father, grandmother and grandfather.

### The first family

The player chooses their first family from the three gentlest Seronera species: zebra, giraffe or elephant. Choosing makes the bond personal from the first session. The player names the baby, and the warden explains its needs.

A starting family has four members, such as mother, father, grandmother and baby. Over an accelerated game calendar the baby grows through each life stage, new babies arrive once the habitat is healthy enough, and the family grows towards its full size of eight. The game explains that this is a simplified simulation.

### Needs

Each family has a population count, a habitat condition and a resilience score. The first version keeps three visible needs: water, food and safety. Every change comes with a short explanation.

Successful sessions improve conditions or advance a project. Repeated success makes a habitat suitable for arrivals, helps a young animal mature or advances a breeding milestone. Growth is capped by habitat capacity. Later progress can mean a stable population, greater diversity, successful migration or resilience through a difficult season. Predators and scavengers remain part of the living ecosystem without turning routine feeding into a player failure.

The interface uses the right words: herd, pride, family or group. A few individuals have distinguishing features and recurring behaviours. A familiar calf is easier to care about than a rising number.

### Adding families

Each promotion gives room for one more family, but a new family arrives only when three conditions are met.

1. The warden has a free place at the current rank.
2. A region where that species lives has been unlocked.
3. The habitat in that region is healthy enough to support them.

The new family appears as a scene. The warden spots them through binoculars at the edge of the region, and the player helps them settle over the following sessions.

| Stage | Species |
| --- | --- |
| Start | Zebra, giraffe or elephant, chosen by the player |
| Early | Warthog, vervet monkey, the two starter species not chosen |
| Middle | Lion, rhino, wildebeest, ostrich, Thomson's gazelle |
| Late | Cheetah, spotted hyena, hippo, vultures |

Predators arrive later than grazers because looking after them involves conflict with livestock and more complicated choices. Rhino is placed at Moru Kopjes because the Serengeti's rhinos have been protected there, which gives it a strong rescue story.

### Pressures and rewards by species

| Family | Focus reward | Pressure | Visible recovery |
| --- | --- | --- | --- |
| Zebra herd | Improve access to safe grazing | Dry grass and a disrupted route | Herd spreads into restored grassland |
| Elephant family | Support corridor monitoring and coexistence work | Crop conflict near the sector boundary | Family returns along an agreed route |
| Lion pride | Improve monitoring and habitat security | Conflict near livestock areas | Pride rests at its familiar kopje |
| Giraffe group | Restore a woodland patch | Declining browse habitat | Young giraffe joins the group |
| Wildebeest herd | Advance seasonal corridor work | Water and grazing conditions shift | Migrating herd reaches the next habitat |
| Vultures | Complete a poisoning-awareness storyline | A suspected poisoning incident | Birds resume visiting a monitored site |

These are gameplay proposals. Species-specific interventions need ecological review before being presented as educational guidance.

## 10. Setbacks and recovery

Setbacks are recoverable by default. A missed commitment can delay conservation work, leave a route unmonitored or reduce a family's resilience. Sustained unresolved pressure over several active game turns can eventually reduce the local population through departures or unsuccessful breeding. A more demanding mode can add abstract mortality for players who choose it.

| Situation | Consequence | Recovery |
| --- | --- | --- |
| A session ends early | Assignment remains partially complete | Resume later or choose a shorter assignment |
| A daily goal is missed | One planned project is delayed, and the planner reschedules it | Catch up in the next slack block |
| Several commitments are missed | One family enters a vulnerable state | Spend saved supplies or complete a recovery assignment |
| A pressure remains unresolved | Some animals leave the local area | Restore habitat and work toward their return |
| The player takes time away | Duty passes to the ranger team and the simulation pauses | Return to a short briefing |

There is a small limit on unresolved incidents and a cap on cumulative losses. Supplies earned earlier absorb setbacks. A recovery session fits within the player's planned work time. Rest days and leave are explicit parts of the ranger schedule. Setbacks never cost a rank, and recovery supplies are bought with earned points only, so a setback can never be paid away.

Report wording tells the player what happened and offers a useful action: "The river survey is unfinished. The team can cover the northern route while you reschedule."

## 11. Weather and seasons

A simulated seasonal calendar has a visible forecast. Environmental effects resolve at session boundaries so the player can concentrate during work.

| Condition | Animated change | Gameplay effect | Ranger choice |
| --- | --- | --- | --- |
| Short rains | Clouds build, puddles form, grass greens | New grazing becomes available | Survey an opening route |
| Prolonged dry period | Dust rises and water recedes | Animals concentrate around remaining water | Monitor a shared access point |
| Heavy rain | Tracks become muddy and river levels rise | A patrol route becomes temporarily difficult | Delay the route or deploy a prepared team |
| Severe fire | Smoke and a changed vegetation patch | A habitat needs assessment | Coordinate a response and later survey recovery |
| Seasonal transition | Herd density and movement change | A new migration chapter opens | Prepare the next corridor |

Fire deserves ecological nuance because its effects depend on conditions, timing and extent. The IUCN assessment describes a fire-adapted ecosystem alongside risks from damaging hot burns. A fire storyline should distinguish routine management from a severe incident after expert review.

Forecasts turn weather into preparation. A player who completed monitoring work before a dry period sees that preparation help the animals. Optional real weather can later influence atmosphere, with gameplay forecasts kept readable.

## 12. Human pressures and communities

Real Serengeti conservation work involves park authorities, community members, conservation organisations and tourism partners. Documented activities include de-snaring teams, early warnings for wildlife conflict, village land-use planning and support for livelihoods. These are the foundations for assignments.

Story arcs include removing snares with a trained team, coordinating a veterinary response, protecting a migration corridor, managing litter near a camp, investigating a damaged boundary and preparing for vehicle access during rain. Poaching incidents stay abstract, with prevention, reporting, rescue and teamwork providing the interaction.

A richer event might involve a snare found near a migration route. The player allocates the next assignment to a trained sweep, habitat monitoring or a community-led prevention project. Each route has a stated benefit and cost, and follow-up reports show how earlier preparation affected the result.

The wider Serengeti includes several communities. Research describes Maasai pastoralists and western communities including Ikoma, Kurya and Sukuma. A study of benefit sharing found that people weighed conservation benefits against livelihood needs and costs from wildlife incursions. This supports storylines about negotiated priorities, livelihoods and fair access to benefits.

Recurring characters are colleagues and neighbours with expertise: a local ranger, a livestock keeper, a veterinarian, a community representative, a farmer, a cooperative organiser. Each can propose projects, raise concerns and disagree with the player's choices. All of them are drawn and reviewed as described in section 4.

Interactions include jointly selecting an elephant warning system, improving a livestock enclosure, supporting a locally managed nursery or discussing a seasonal corridor. A cooperative can decide how a project budget is used. Agreements kept and projects completed form the basis of each relationship.

For example, a livestock keeper reports lions near an enclosure. The warden meets the local response team and helps choose an agreed intervention. A later report shows fewer livestock incidents alongside continued lion presence. Keeping both outcomes visible gives the decision weight.

## 13. The store

### What other timers charge for

| App | Model | US price | What makes it stand out |
| --- | --- | --- | --- |
| Forest | Free with Forest Plus (since December 2025, per one review) | Plus price not confirmed | A tree grows while you stay off the phone. Plant Together is free, and the whole group's tree dies if anyone gives up. Plus users spend earned coins on up to 5 real trees |
| Focus Friend (Hank Green) | Free, no ads, cosmetic purchases | Pro $1.99 a month, lifetime $29.99, bean skins $2.99 to $5.99 | A bean knits socks while you focus. Purchases only change how the bean and its room look. It climbed the App Store charts in 2025 |
| Finch | Free with Finch Plus | Plus tiers from about $9.99 to $69.99 | A pet bird grows as you look after yourself. Friends connect by code and their birds befriend each other |
| Habitica | Free with subscription and gems | Subscription $4.99 a month, gems from $4.99 | Tasks become an RPG with gear, pets and party quests. Only one party member needs to buy a quest for the whole party to play it |
| Flora | Free, pay to plant real trees | Optional, $0 to $100+ | Friends grow trees together. You can stake money you lose if you pick up the phone, and it funds real planting |
| Study Bunny | Free with coin bundles | $0.99 to $69.99 | A bunny studies with you and coins buy outfits and furniture. Reviewers complain that coins come very slowly |
| YPT (Yeolpumta) | Free | n/a | Study groups show what friends are doing live, with real-time rankings by study category |
| Focusmate | Free for 3 sessions a week | Plus about $8 to $12 a month | Video sessions with a stranger. Paying only removes the weekly cap |
| Flow | Free with Pro | $1.99 a month, $11.99 a year, $29.99 lifetime | A clean Pomodoro timer. Pro adds custom durations, CSV export and calendar sync |
| Focus To-Do | Free with ads | $2.99 a month, $11.99 a year | Timer and task list in one |

The paid layer always falls into six groups.

| What people pay for | Examples | How it works in Serengeti |
| --- | --- | --- |
| Cosmetics | Bean skins, bunny outfits, Habitica gear, tree species | Ranger outfits, outpost décor, animal accessories, landscape themes |
| Control over the timer | Flow Pro custom durations, Forest app blocking | Custom cycles, strict mode, scheduled sessions |
| Insight | Detailed stats, CSV export, calendar sync | Full field reports, yearly review, export |
| More content | Finch Plus exercises, Habitica quests | Extra story chapters, rare species, seasonal events |
| Removal of limits | Focusmate unlimited sessions, no ads | More co-patrol slots, larger shared projects |
| Real-world impact | Forest and Flora real trees | Earned points fund a real conservation partner |

Focus Friend's lifetime price shows users will pay once for a calm app they love. Study Bunny's reviews show that a stingy earned currency makes users feel squeezed and angry.

### Two currencies

| Currency | How you get it | What it buys | Rules |
| --- | --- | --- | --- |
| **Ranger Points** | Completed focus sessions, finished tasks, achievements, daily friend gifts | Most store items, trade fees, recovery supplies | Cannot be bought. The earn rate is generous enough that one focused week buys something nice |
| **Acacia Seeds** | Bought with money, small amounts from the subscription and big milestones | Premium cosmetics, a faster route to points items, gifts to friends | Never expires. Cannot be traded or cashed out |

Most items carry both prices, so a patient player can have nearly everything without paying. A small set of premium cosmetics is sold for Seeds only. Nothing that changes the simulation, the animals' health, the warden's rank or league scores is sold for money. The warden's face, body and hair are always free.

### What is sold

| Category | Examples | Currency |
| --- | --- | --- |
| Ranger wardrobe | Hats, field shirts, rain capes, binoculars, seasonal outfits | Points or Seeds |
| Outpost décor | Lanterns, radio skins, hammocks, flags, tea kettles | Points or Seeds |
| Vehicle and gear | Land Rover paint, bicycle, field-journal covers | Points or Seeds |
| Landscape themes | Golden hour, rainy season, starry night sky | Seeds, or unlocked through events |
| Animal accessories | Collars, flower crowns and bandanas for named individuals | Points or Seeds |
| Recovery supplies | Water bowser, spare fencing, vet kit | Points only |
| Sound packs | Dawn chorus, river at night, distant thunder | Points or Seeds |
| Story chapters | Migration campaign, vulture storyline, new regions' side stories | Included in the subscription or bought once |
| Conservation donation | Points converted into a real donation funded by us, capped per month | Points |

There are no paid mystery boxes. Apple requires the odds for every randomised paid item to be shown before purchase, several European countries treat paid loot boxes as gambling, and they sit badly with a game about patience and care. Free daily surprises earned through focus are fine.

### Prices

| Product | US price |
| --- | --- |
| 100 Seeds | $0.99 |
| 550 Seeds | $4.99 |
| 1,200 Seeds | $9.99 |
| Ranger Pass, monthly | $2.99 |
| Ranger Pass, yearly | $19.99 |
| Ranger Pass, lifetime | $39.99 |
| Story chapter, one-off | $3.99 |

The **Ranger Pass** includes strict mode, custom timer cycles, full field reports and export, every story chapter, extra co-patrol slots, a monthly Seeds allowance and one exclusive seasonal outfit each month. The free game keeps the full timer, the study planner with calendar sync, the core story, every region and rank, all basic stats and friends.

This moves calendar sync out of the Ranger Pass, where the store research first placed it. The planner is central to onboarding, so a plan that cannot reach the player's calendar would feel broken.

## 14. Friends, competition and trading

### Inviting

A friend joins with a link, a QR code or a short ranger code. Both players receive a welcome gift of Points and a matching outpost flag when the new player completes their first three sessions. Rewards wait until then so nobody can farm fake accounts.

### Playing together

| Feature | How it works |
| --- | --- |
| **Co-patrol** | Up to six friends start a session together and their wardens walk the same route. If everyone finishes, the group earns a bonus. If someone leaves early, they lose only their own share and the others keep going. This is deliberately gentler than Forest's rule that one quitter kills everyone's tree |
| **Shared reserve projects** | Friends pool focus minutes into a larger project, such as rebuilding a river crossing, which unlocks a scene and a shared reward for all of them |
| **Ranger radio** | A friend feed with preset messages, stickers and reactions such as "Elephants spotted near your camp" or "Nice patrol". Preset messages keep the app safe for younger users and need no moderation team |
| **Visiting** | Walk around a friend's outpost, meet their warden and families, and leave a footprint or a small gift |
| **Daily gifts** | Send one free gift of Points or a common sticker to each friend per day |
| **Gifting Seeds items** | Buy a premium item for a friend |
| **Live status** | Like YPT, friends see who is focusing right now and on what kind of task, with privacy controls |

### Competing

| Feature | How it works |
| --- | --- |
| **Achievements** | Badges for streaks, total hours, species restored, projects finished, recoveries from setbacks and helping friends, each with bronze, silver and gold levels. They also count towards promotion |
| **Rank** | A friend's rank and uniform are visible on their profile, so promotion is itself a quiet competition |
| **Weekly friend leagues** | Friends are ranked on focus minutes, tasks completed and project contribution. Points are capped per day so nobody can win by leaving the timer running all night |
| **Seasonal migration events** | A month-long event where friends race the herd across the map, with a shared goal and individual leaderboards |
| **Field-journal collection** | Each species, individual and rare sighting fills a page. Friends compare completion |
| **Head-to-head challenges** | Challenge one friend to a goal, such as ten sessions this week. The winner earns a trophy for their outpost |

Leaderboards are friends-only by default. Global rankings can be opt-in later.

### Trading

Trading works best when the things traded are collectables with no effect on the simulation. That keeps it fun, stops a real-money black market and keeps the game inside the app store rules.

| Tradeable | Not tradeable |
| --- | --- |
| Duplicate journal stickers and animal postcards | Acacia Seeds, or anything bought with them |
| Duplicate décor and outfits earned with Points | Subscription items |
| Event collectables | Families, animals and population |
| Seeds and cuttings for outpost gardens | Achievements, badges and rank |

1. Both players must have been friends for at least three days and each have ten completed sessions.
2. Each trade can include up to three items on each side, and both players confirm on a review screen.
3. Each trade costs a small Points fee, which rises for rare items.
4. Each player can make five trades a day.
5. A traded item cannot be traded again for seven days.
6. Nothing can be sold for money or exchanged outside the app.

Pokémon GO is the model. It allows trades only between friends, charges an in-game currency that increases with rarity and blocks re-trading. Those three rules keep a trading system friendly.

## 15. Rules and risks

1. **App store billing.** Apple and Google require their own in-app purchase systems for digital goods and currencies. Two further rules are recalled from Apple's guidelines but not yet confirmed against the current text. Purchased currency must not expire, and gifts of in-app purchase items are allowed as long as only the buyer can be refunded.
2. **Loot boxes.** Odds must be shown for any paid random item. Avoiding paid random items removes the problem.
3. **Children.** Focus timers are very popular with students. The age question in onboarding, preset messages, friends-only contact and parental controls protect younger users and avoid most of the burden of COPPA and the GDPR rules for children.
4. **Calendar and syllabus data.** Calendar access is requested only when needed and reads only busy times. Photographed syllabi are processed for the plan and not kept longer than necessary.
5. **Cheating.** Rewards, ranks, leagues and trades all depend on honest sessions. The server validates session times and caps daily rewards.
6. **Points that are too stingy.** Study Bunny's reviews show how quickly this sours users. Tune the earn rate in testing before launch.
7. **Representation.** Getting Black African and Tanzanian characters wrong would damage the game and hurt the people it depicts. Section 4 is the safeguard.
8. **Performance.** A 3D world with many animated 2.5D animals can be heavy on ordinary phones. Prototype early on a lower-end device.

## 16. The art library

### What exists

| Folder | Contents |
| --- | --- |
| `Animals/serengeti-animal-families/` | 13 species, each with 8 life stages and a family sheet: blue wildebeest, cheetah, elephant, hippopotamus, lion, Masai giraffe, ostrich, plains zebra, rhino, spotted hyena, springbok, vervet monkey, warthog |
| `Animals/serengeti-animals-2.5d/` | One 2.5D drawing of each of the 13 species, plus an expanded sheet |
| `Animals/serengeti/` | An earlier flat SVG and PNG set of 8 species, generated by `build_animals.py`. Superseded by the 2.5D style |
| `Characters/` | The female game warden at full resolution, standing and idle, with an idle sprite sheet |

### Corrections

1. **Springbok is not a Serengeti animal.** It lives in southern Africa. The drawing already has the black side stripe of a Thomson's gazelle, which is common on the Serengeti plains. Repaint the horns and rename it Thomson's gazelle.
2. **Backgrounds and halos.** Several of the 2.5D animals in the expanded sheet sit on coloured or blotchy backgrounds, and the elephant family sheet has magenta fringing. Every sprite needs a clean transparent edge before it can stand in a 3D scene.
3. **The existing warden.** Drawn before the decision in section 4, so it goes to the illustrators and the panel for review like everything else.

### What needs to be made

1. A male warden in the same style as the female warden.
2. Five skin tones, the hairstyles, faces, facial hair and builds for both wardens, cut into parts so they can be combined and animated.
3. A uniform for each of the seven ranks.
4. Warden poses: walking, kneeling with binoculars, radio, celebration, and an idle habit for each of the eight traits.
5. The Chief Park Warden mentor and the community characters.
6. Vultures, which appear in the stories but have no drawings, and crocodiles for the Western Corridor and the Mara crossing.
7. Animals cut into parts for 2D rigging.
8. The 3D environment for each region and the overall map.
9. Dialogue for every line in eight trait voices.

## 17. Build order

### First playable version

The first version tests the whole premise in one region.

1. Onboarding with warden creation, the needs questions, the study outline and the calendar with sync.
2. Seronera Valley as a full 3D scene in the diorama style, with the overall map showing every other region under cloud.
3. One family chosen from zebra, giraffe or elephant, with a short progression arc.
4. The configurable timer, three ranger assignments, two weather states, a saved field journal and one recoverable setback.
5. Two recurring colleagues introduced through one community partnership story.
6. The first two ranks.
7. A store with Ranger Points only, friend invites, co-patrol, the ranger radio and ten achievements.

The first goal is restoring a safe route to water over several sessions. The player sees their family thrive, earns a field-journal entry and is promoted to Ranger, which opens Moru Kopjes, the lions and livestock coexistence.

This version answers the hardest questions. Do the 2.5D animals sit convincingly in the 3D world? Does the scene run smoothly on an ordinary phone? Do players understand the chain from focus to habitat to family, care about the animals and return comfortably after a missed goal? Does the plan feel achievable? Does the locked map make them want to keep going? Watch whether the animation supports concentration, how long decisions take and whether players can explain a population change.

### Second release

Acacia Seeds, the Ranger Pass, weekly leagues, trading and Moru Kopjes, once the earn rate feels fair and people actually play with their friends.

### Later

The remaining regions and ranks, the migration campaign, seasonal events, the syllabus reader if it was not in the first version, ranger equipment customisation, an in-game camera that collects animal portraits and keepsakes, and educational entries explaining the real ecology behind completed storylines.

### A sample week

On Monday the player finishes two Genetics sessions and the warden surveys the river route. On Tuesday another session advances a community-agreed warning project. Wednesday's forecast signals a dry period. On Thursday an interrupted session leaves monitoring unfinished, and the family becomes vulnerable. The planner moves the missed session into Friday's slack block. On Friday the player spends saved supplies and completes a shorter recovery assignment. At Sunday's briefing the route is working, the family is stable and the next week's plan is ready. After further milestones a foal joins the family, and the warden is one step closer to promotion.

## 18. Open questions

1. **The timer's place.** On the warden's radio, as an overlay above the landscape that collapses into a small control, or both.
2. **How harsh setbacks are.** Recoverable by default is decided. Whether to offer the demanding mode with abstract mortality is not.
3. **Engine.** Unity or Godot, decided after the performance prototype.
4. **Prices.** Forest Plus is unconfirmed, and several competitor prices come from sources that disagree. Confirm before final pricing.
5. **Apple rules.** Confirm the gifting and currency-expiry rules against the current App Review Guidelines.
6. **Conservation partner.** Who receives the real donations funded by Ranger Points.
7. **Ecological review.** Species interventions and the fire storyline need expert review before they are presented as education.

## 19. Sources

**Setting and ecology**
- [UNEP-WCMC heritage datasheet, Serengeti National Park](https://world-heritage-datasheets.unep-wcmc.org/datasheet/output/site/serengeti-national-park/)
- [IUCN 2020 assessment, hosted copy](https://obapao.org/sites/default/files/2020-12/Serengeti%20National%20Park%20-%202020%20COA%20-%20en.pdf)
- [Frankfurt Zoological Society, conservation in Tanzania](https://fzs.org/en/programs/tanzania/serengeti-national-park/conservation-in-tanzania-partnering-with-communities-for-people-and-nature/)
- [Kegamba and colleagues, 2023](https://link.springer.com/article/10.1007/s10531-023-02583-1)

**Focus, study and motivation**
- [Francesco Cirillo](https://www.pomodorotechnique.com/francesco-cirillo/)
- [2022 micro-break meta-analysis](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0272460)
- [Sailer and colleagues, 2017](https://doi.org/10.1016/j.chb.2016.12.033)
- [Dunlosky and colleagues, 2013](https://doi.org/10.1177/1529100612453266)
- [Buehler, Griffin and Ross, 1994](https://doi.org/10.1037/0022-3514.67.3.366)
- [Gollwitzer and Sheeran, 2006](https://doi.org/10.1016/S0065-2601(06)38002-1)

**Animation**
- [Rive data binding guide](https://rive.app/blog/getting-started-with-data-binding)
- [Rive performance guidance](https://rive.app/docs/getting-started/best-practices)

**Other apps**
- [Forest](https://forestapp.cc/), [Forest feature list](https://forestapp.cc/llms-full.txt), [Forest App Review, Headway](https://makeheadway.com/blog/forest-app-review/)
- [Focus Friend on the App Store](https://apps.apple.com/US/app/id6742278016), [TechCrunch](https://techcrunch.com/2025/08/18/hank-greens-focus-friend-app-is-climbing-the-app-store-charts-and-its-extremely-cute), [NBC News](https://www.nbcnews.com/tech/tech-news/hank-green-focus-friend-app-rcna225967)
- [Finch on the App Store](https://apps.apple.com/app/id1528595748), [Bustle review of Finch](https://www.bustle.com/wellness/finch-app-review-features-price)
- [Habitica on the App Store](https://apps.apple.com/app/994882113), [Habitica FAQ](https://habitica.com/static/faq), [Habitica wiki: Play to Win, Not Pay to Win](https://habitica.fandom.com/wiki/Play_to_Win,_Not_Pay_to_Win)
- [Flora on the App Store](https://apps.apple.com/app/id1225155794), [Common Sense Media on Flora](https://www.commonsensemedia.org/app-reviews/flora-focus-habit-tracker)
- [Study Bunny on the App Store](https://apps.apple.com/us/app/id1478345385)
- [YPT on the App Store](https://apps.apple.com/us/app/-/id1441909643)
- [Focusmate usage plans](https://focusmate.com/?p=1678), [Toolradar Focusmate pricing](https://toolradar.com/tools/focusmate/pricing)
- [Flow on the App Store](https://apps.apple.com/py/app/flow-pomodoro-study-timer/id1423210932?l=en-GB)
- [ClickUp Pomodoro roundup](https://clickup.com/blog/pomodoro-apps/), [Zapier Pomodoro roundup](https://zapier.com/blog/best-pomodoro-apps/)

**Trading and rules**
- [Bulbapedia: Trade (GO)](https://bulbapedia.bulbagarden.net/wiki/Trade_%28GO%29), [GamesRadar trading guide](https://www.gamesradar.com/pokemon-go-trading-guide)
- [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- [PC Gamer on Apple's loot box rule](https://www.pcgamer.com/apple-now-requires-app-store-games-to-disclose-loot-box-odds/)
