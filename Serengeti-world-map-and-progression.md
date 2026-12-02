# Serengeti: world, map and progression

Written 1 December 2026. This replaces the "flat colour throughout" rule in the research document. The animals and characters stay 2.5D, and the world around them becomes 3D with real depth. Rank names, unlock requirements and numbers below are proposals to test in play.

**My recommendation is a soft 3D diorama world that looks as though it was made from the same material as the animals.** The player starts as a trainee ranger caring for one animal family at one outpost. Achievements earn promotions, each promotion gives the warden new abilities and room for more families, and new regions of the Serengeti open on the map as the warden rises through the ranks.

## The art style

The animals have rounded forms, soft gradient shading with no outlines, a faint paper grain, dot eyes with a white catchlight and a warm muted palette. The warden matches them. The environment must look like it belongs to the same world, so it is built in 3D but shaded to look painted.

| Element | Direction |
| --- | --- |
| **Forms** | Rounded and slightly swollen. Acacia canopies are soft flat-topped cushions, kopjes are smooth stacked boulders, grass grows in plump tufts. No sharp edges and no realistic detail |
| **Shading** | Soft two or three step gradients with a gentle rim of light. No shiny highlights. Baked soft shadows where objects meet the ground |
| **Texture** | The same faint paper grain as the animals, laid over everything so the 3D and the 2.5D read as one surface |
| **Palette** | Warm ochre grass, sage woodland, terracotta earth, dusty blue water and a pale warm sky, all slightly muted to match the animals |
| **Depth** | Three layers. A foreground frame of grass and branches, a midground where the animals live, and a background of kopjes and horizon fading into haze. Distance is shown by scale, overlap and atmospheric haze |
| **Camera** | A raised three-quarter view with a narrow lens, so the scene feels like a model on a table. A light depth-of-field blur on the foreground and far horizon sharpens the diorama feeling. Panning gives gentle parallax |
| **Light** | Dawn, midday, golden hour and night, with long shadows at the ends of the day, camp lanterns after dark and rain darkening the ground |

### Putting 2.5D animals into a 3D world

The animals are drawn side-on with their faces turned towards us. That is charming, but it means they cannot walk towards or away from the camera convincingly. The world has to be built around this.

1. Each animal is a flat sprite standing in the 3D scene and always facing the camera, with a soft contact shadow under its feet so it sits on the ground.
2. Animals move across the screen, left or right. Turning around is a quick flip with a small squash.
3. Paths, rivers and grazing areas run across the view rather than into it. Depth comes from placing animals nearer or further away, where they appear larger or smaller.
4. Animals use the life-stage art that already exists. A calf literally grows from the baby drawing to the toddler drawing and onwards as the game calendar moves.
5. Idle movement such as breathing, ear flicks, tail swishes and blinks comes from cutting each animal into parts and rigging them in 2D, in Rive or Spine. The 3D engine places the result in the scene.

This changes the earlier plan. Rive was going to draw everything. It should now handle the animals, the warden and the interface, while a 3D engine renders the world. Unity and Godot both handle this mix of 2D characters in a 3D scene well on phones. Before choosing, prototype the busiest scene with ten animated animals on a lower-end Android phone.

## The map

The overall map is a hand-crafted 3D model of the whole Serengeti, seen from above like a relief map on a table. Regions the player has not reached are covered in drifting cloud and drained of colour. When a region unlocks, the cloud parts and the land fills with colour. The warden's vehicle drives the roads between outposts, and in later chapters the great herd can be seen moving across the map with the seasons.

Tapping an unlocked region zooms down into its 3D scene. The regions follow the real geography of the ecosystem, while the stories, characters and outposts within them are invented.

| Order | Region | What it looks like | Families that live there | How it opens |
| --- | --- | --- | --- | --- |
| 1 | **Seronera Valley** | The heart of the park. A slow river lined with sausage trees, open grass and the first ranger outpost | Zebra, giraffe, warthog, vervet monkey | Start of the game |
| 2 | **Moru Kopjes** | Great granite outcrops rising from the grass, with shade and hidden pools | Lion, rhino | Rank of Ranger |
| 3 | **Southern Plains and Ndutu** | A vast short-grass plain with a shallow lake, where the herds give birth in the rains | Wildebeest, cheetah, spotted hyena, ostrich, gazelle | Rank of Senior Ranger |
| 4 | **Western Corridor** | The Grumeti River winding through woodland towards Lake Victoria, with deep hippo pools | Hippo, elephant | Rank of Head Ranger |
| 5 | **Lobo Hills** | Rolling hills and rocky ridges in the north-east, cooler and greener | Elephant, giraffe, lion | Rank of Assistant Warden |
| 6 | **Northern Serengeti and the Mara River** | Steep riverbanks where the herds make their famous crossing | Wildebeest, zebra, everyone on migration | Rank of Park Warden |
| 7 | **The whole ecosystem** | Every region linked, with the migration moving through all of them over the year | All | Rank of Chief Park Warden |

Each region also needs a story requirement, such as finishing the previous region's chapter, so that rank alone is not enough. This stops a player rushing ahead without learning how the regions work.

## The warden and the ranks

The warden is the player's own character and guide, created during onboarding as a man or a woman with a name and personality of the player's choosing. The warden introduces each region, explains every new ability, reads the radio reports after sessions and reacts to how the animals are doing. With each promotion the uniform changes, so the rank is visible at a glance.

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

When all three are met the warden is called to headquarters for a short promotion scene and receives new insignia, and the map opens its next region. The promotion is permanent. A bad week can make a family vulnerable, but it never costs a rank.

## Families

The life-stage art already defines what a family is. Each species has a baby, toddler, preteen, teenager, mother, father, grandmother and grandfather.

### The first family

The player chooses their first family from the three gentlest Seronera species: zebra, giraffe or elephant. Choosing makes the bond personal from the first session. The player names the baby, and the warden explains its needs for water, food and safety.

A starting family has four members, such as mother, father, grandmother and baby. Over the accelerated game calendar the baby grows through each life stage, new babies arrive once the habitat is healthy enough, and the family grows towards its full size of eight.

### Adding families

Each promotion gives room for one more family, but a new family arrives only when three conditions are met.

1. The warden has a free place at the current rank.
2. A region where that species lives has been unlocked.
3. The habitat in that region is healthy enough to support them.

The new family appears as a scene. The warden spots them through binoculars at the edge of the region, and the player helps them settle over the following sessions. Predators such as lions, cheetahs and hyenas arrive later than grazers because looking after them involves conflict with livestock and more complicated choices.

### Suggested order of species

| Stage | Species |
| --- | --- |
| Start | Zebra, giraffe or elephant, chosen by the player |
| Early | Warthog, vervet monkey, the two starter species not chosen |
| Middle | Lion, rhino, wildebeest, ostrich, gazelle |
| Late | Cheetah, spotted hyena, hippo |

Rhino is placed at Moru Kopjes because the Serengeti's rhinos have been protected there, which gives it a strong rescue story.

## Corrections to the art library

1. **Springbok is not a Serengeti animal.** It lives in southern Africa. The drawing already has the black side stripe of a Thomson's gazelle, which is common on the Serengeti plains. Repaint the horns and rename it Thomson's gazelle.
2. **Backgrounds and halos.** Several of the 2.5D animals in the expanded sheet sit on coloured or blotchy backgrounds, and the elephant family sheet has magenta fringing. Every sprite needs a clean transparent edge before it can stand in a 3D scene.
3. **Missing art.** Vultures appear in the story ideas but have no drawings. Crocodiles would make the Western Corridor and the Mara crossing far more dramatic.
4. **Warden variations.** Each rank needs its own uniform drawing, and the warden needs walking, kneeling with binoculars, radio and celebration poses. The female warden's idle sprite sheet is the only animation so far, and the male warden has not been drawn yet.

## What to build first

One region, Seronera Valley, built as a full 3D scene in this style, with the warden, one chosen family and the overall map showing every other region under cloud. This tests the three hardest questions at once: whether the 2.5D animals sit convincingly in the 3D world, whether the scene runs smoothly on an ordinary phone and whether the locked map makes players want to keep going.
