# Series bible: <series title>

<!-- Written once, before week one, with the pastor. Save as manuscripts/series/<series-slug>.md.
     Every week's design brief starts from this page. Delete these comments as you fill it in. -->

## The series in one line
<What the whole series says, in the pastor's words if possible.>

## Weeks
| Week | Date | Title | Passage | Where the series is by now |
|---|---|---|---|---|
| 1 | | | | |

## The governing world
<The one world, material or motif that can carry every week: a building going up, a road, a river, a garden through the seasons, a table. Say why it fits this series, and what it can do that the others could not.>

Ideas pitched and set aside (so later weeks do not drift back to them):
- 
- 

## How it changes, week by week
<The arc of the motif. Each week moves it on one step, and the last week pays it off. Example: week 1 the foundation is laid; week 2 the walls rise; week 3 a wall cracks; week 4 the door opens.>

| Week | State of the motif | This week's governing image (provisional) | Callback to an earlier week |
|---|---|---|---|
| 1 | | | — |

The weekly manuscript can still overrule the provisional image when it argues for something better. Record the change here.

## Look
- **Palette, and what each colour means:**
  - ground:
  - light:
  - ink:
  - accent (the colour that carries meaning):
- **Materials and textures:** <paper, stone, linen, light; which CC0 textures or forge loops, if any>
- **Type:** <display face, text face, label face, and why>
- **Wings:** <what lives in the outer areas of the wall>

## Motion style
- **Signature easing and feel:**
- **Three durations** (small / medium / large):
- **Entrance pattern:**
- **The one main direction, and what a change of direction will mean:**
- **Kinds of cut between slides** (two or three):

## Series pieces (tick what the pastor wants)
- [ ] Series bumper or title clip
- [ ] Worship backgrounds that match the series (textless, dark centre)
- [ ] A background loop from the forge (`npm run forge:list`)
- [ ] Social look (4×5 and story)
- [ ] Week kit defaults (which handouts every week)

## Where it lives
- Series theme: `src/bespoke/series-<series-slug>/theme.tsx`, which every week's `theme.tsx` re-exports.
- Recorded in `studio-memory/concept-ledger.json` under `lockedSeriesTheme`.
