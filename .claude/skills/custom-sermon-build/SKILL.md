---
name: custom-sermon-build
description: The main weekly job. Dream up and design this week's slides as one custom set, where every slide is its own scene and one visual idea grows, builds and pays off as the sermon moves, the way the Advent "No More Dividing Walls" set was made. Use whenever a pastor shares a manuscript or asks for this week's slides, unless they ask for the quick plain version.
---

# Dream up this week's set

This is the creative heart of the studio, and you are the designer. The pastor did not install this to get templates. They want a set that only *this* sermon could have: one image found in the message that grows, builds on itself and pays off as the sermon moves, so the slides tell the sermon's story alongside the preacher.

**Take creative liberties.** Invent images the manuscript never describes, if they are true to what the slide means. Let scenes play on each other. Turn the outline into structure. Bridge two ideas with a picture nobody asked for. Propose a wordless beat before the turn. The pastor approves the direction before you build, so be bold in what you propose.

Before your first build, study what that looks like: `docs/examples/ADVENT-PEACE-WALKTHROUGH.md` (20 slides, slide by slide) and the clips in `samples/clips/custom-*.mp4`.

## What is fixed, and what is yours

| Fixed (never bend these) | Yours (dream) |
|---|---|
| The words: scripture word for word from the manuscript, never shortened or fetched; the preacher's sentences kept. Scenes take the words from the approved plan through props. | The governing image, the metaphors, the materials, the colour story within the series look |
| Readability: every word drawn with `FitBlock` inside the safe area, at this room's minimum sizes, so `npm run deck:fit` can confirm it | Layout, composition, scale, what happens in the wings |
| The pastor approves the words, then the design direction, before you build | Motion, and what it means: things build, break, stitch, fall, rise, turn into other things |
| Clips settle in about 3 seconds and hold their last picture (unless the booth loops) | How scenes connect: build-ups, callbacks, reversals, payoffs across the whole message |
| Nothing that costs money; no installs without a yes | Short added accent lines, and wordless visual beats, proposed for approval |

Everything in the right-hand column is open. If an instruction below ever seems to stop a good idea that keeps the left-hand column, the good idea wins.

## How the Advent set dreamed

The sermon was about peace and the walls that block it. The designer did not illustrate each sentence separately. It found one image, walls, and let it carry the whole message:

- **The outline became structure.** The sermon named four walls (sin, past hurt, resentment, shame). They became four courses of a wall, one per slide, each slamming onto the last while the earlier ones dimmed. Because each clip starts where the last one ended, the congregation watched one wall rise across four slides.
- **The scripture slide became the event.** The wall that had just been built tears open *on* the slide that reads "But now in Christ Jesus… he has destroyed the barrier, the dividing wall of hostility."
- **Scenes played on each other.** The torn wall's two sides are stitched into one sheet with gold sutures ("one new humanity"), then its blocks tumble into the wings ("he broke down the wall"), and on the last slide the final remnants peel off the edges ("no more dividing walls"). The image kept paying off.
- **It invented bridges.** "Peace was promised at the manger and finished at the cross" became the Bethlehem star lighting a manger whose shadow stretches across the floor into a cross. "Promise, path, proof" became a triptych of star, cross and empty tomb. "Far away… without God" became a lone star cut off by a torn fault line. The manuscript describes none of these pictures; the designer read the meaning and made them, and the pastor singled out the manger-to-cross slide as a favourite.
- **It added accents.** Short script lines framed slides without touching a sentence: "A truce isn't peace", "But now in Christ Jesus", "From Bethlehem to Calvary", "Vertical peace creates horizontal courage", "Open doors, open lives".

That is the bar: a set that plays on itself and on the sermon's outline and meaning, not a run of nice backgrounds.

## The order of work

### 1. Words first

```bash
npm run deck:from-manuscript -- "<manuscript>" --series="…" --title="…" --custom --plan-only
```

This writes `manuscripts/<name>.plan.md`: exactly what will be on screen, with long passages split so they stay readable. Read every "PLEASE CHECK" note. Show the pastor the slide list and fix the plan until they say the words are right. The plan remembers the custom build (`# Build: custom`).

### 2. Dream before you design

Read the whole manuscript, start to finish, before thinking about any one slide.

1. **Map the sermon.** Write out its movements: the opening, the problem, how the tension builds (often the numbered points), **the turn** (where the gospel breaks in), the application, and the landing. Note where the central passage is read.
2. **Gather raw material.** List every concrete thing the sermon touches: objects, places, actions, stories, the images inside the scripture itself (walls, water, bread, seed, road, light, door, stone, table…). The best governing image is usually already in the text, waiting.
3. **Pitch three directions.** Write three genuinely different governing images. For each: one paragraph on why it is true to this sermon, and the three moments it would create (how it begins, what happens at the turn, how it lands). Push past the first, obvious idea at least once.
4. **Choose the one with the richest arc.** The strongest image can *change*: it can be built, broken, filled, emptied, lit, grown, opened, joined. An image that only sits there gives you twenty backgrounds. An image that changes gives you a story.
5. **If this week is part of a series, keep the series look** (palette, materials, type) from last week's `src/bespoke/<last week>/theme.tsx` and `lockedSeriesTheme` in `studio-memory/concept-ledger.json`. The governing image is new each week. A callback to last week's image is a gift, when it fits.

### 3. Write the design brief

Copy `manuscripts/DESIGN-BRIEF-TEMPLATE.md` to `manuscripts/<name>.design.md`. It holds:

- the three directions you considered, and the one you chose;
- the series look;
- **the image's journey**: one line per slide saying what state it is in. Read it top to bottom; it should feel like a story;
- **devices**: where it builds up, where it turns, where it calls back, where it pays off;
- one block per slide: its role, the picture (from its own words and its place in the journey), layout, what the motion means, and what carries over from the slide before;
- **liberties you are proposing**: accent lines, invented bridge images, wordless beats (a `[BLANK]` slide in the plan, designed as a scene). List each so the pastor can keep or strike it.

Show the pastor the chosen direction, the journey, and one line per slide. Mention the two directions you did not choose, in a sentence each; they may prefer one. Adjust until they are excited. If they are only satisfied, dream again.

### 4. Build

```bash
npm run deck:from-manuscript -- manuscripts/<name>.plan.md --select
```

```bash
npm run scene:new -- --all
```

The first command builds the deck. Every slide shows a plain version of its words until its scene exists, so it always renders. The second command writes `src/bespoke/<name>/theme.tsx` (the series look) and one starting scene per slide, and registers them.

**The starting scenes are scaffolding, deliberately plain.** Keep only their contract: words come from props, every readable word goes through `FitBlock`, and motion uses `useMotion()`. Replace the composition entirely with your design. A scene that still looks like the starting scene is not designed.

1. **Set the series look in `theme.tsx`** so every scene shares palette, materials, type and motion feel.
2. **Build the journey first.** Rough in every slide (the main shapes, the state of the image, the text in place), then render the contact sheet (`npm run deck:fit`) and read it in order. Does the image visibly travel, build and pay off? Fix the story before polishing any one slide.
3. **Then make each slide sing:** motion, detail, light, texture. Use the motion library (`CLAUDE.md` section 2A). Pick the weight by what the thing is (`"text"`, `"label"`, `"card"`, `"sheet"`, `"wall"`). Pass `travelPx` for big shapes, wrap fast big shapes in `<MotionBlur>`, and multiply ambient motion by `m.rest` so the last frame holds still.
4. **Continuity is a device, not a rule.** When the journey continues, open the scene in the state the previous one ended in (the earlier wall courses already standing), then move it on. When the sermon turns, let the image turn too.
5. **On scripture slides the passage is the hero, and the scene responds to it.** Keep the words clear and calm, and let the world around them do something meaningful: the wall tears open, a fault line isolates, an arch frames, a city descends in the wings.
6. **Approved accents** go in the scene as design text, marked `// accent, approved in the brief`.

Keep files under about 800 lines; one file per scene is the default.

### 5. Check: the words and the story

```bash
npm run deck:fit
```

Every slide must show ✓: no "WORDS DIFFER", no "not measured", nothing too small.

```bash
npm run deck:lint
```

Fix every ✗. Warnings list slides still plain or with unfilled design notes.

Then judge it as a designer:

- **Read the contact sheet in order** (`out/qa/<name>/fit-sheet.jpg`), as the congregation will meet it. Can you tell the sermon's story from the pictures alone?
- **Get an independent critique.** Give a fresh agent (one that has not seen your reasoning) the brief, the contact sheet, and three frames from each clip (start, middle, last). Ask it:
  - Is every word readable from the back row?
  - Does each picture say something about its own words?
  - Does the image build and pay off across the set?
  - Which slides feel generic, timid or merely decorative?
  - Where could the set be braver?

  Fix what it finds, then look again.

### 6. Export and hand over

```bash
npm run export:sunday
```

```bash
npm run qa:motion
```

Only hand over a pack the export says is fully verified. Tell the pastor the folder, the number of clips, how the booth plays them, and, in two sentences, the story the set tells. After a big change to motion, compare the settled last frames with the previous render, so nothing quietly disappeared.

## A designer's toolkit (ideas, not a menu)

- **Build-up:** an image accumulates across slides as the sermon's points accumulate (courses of a wall, stones on an altar, threads on a loom, steps up a hill).
- **The turn as an event:** whatever was built breaks, opens, fills or lights up on the slide where the gospel breaks in.
- **Transformation:** one object becomes another and carries the meaning across (a manger's shadow becomes a cross; a seed becomes a tree; a broken wall becomes a doorway).
- **Callback and payoff:** something set up early returns changed at the end (the wall's last remnants peel away on the final slide).
- **Split and join:** two sides that the sermon reconciles are drawn apart, then joined (two sheets stitched into one).
- **The outline as architecture:** numbered points become courses, panels, stations, steps or chapters of one object.
- **Scale:** move from a macro detail to the wide world, or the reverse, to mirror the sermon zooming out to "all things new".
- **Light as grace:** keep one colour or light for what God does, and let it grow as the sermon moves.
- **Silence:** a wordless beat before the turn, or plenty of empty space on a prayer slide, can be the strongest slide in the set.

For moments that need more than drawn shapes and type (photographic depth plates, symbol morphs, micro-films, characters, 3D, Blender atmosphere plates), see `.claude/skills/studio-toolbox/SKILL.md`. Earlier builds in `src/anthology/`, `src/complex/` and `src/samples/` show techniques. They are not a menu to reskin. `npm run studio:interpret` checks a deck for ideas that repeat earlier builds; its suggested metaphors come from a fixed list and are never your idea.

## On an LED wall

- Use warm white, not pure white.
- No full-frame blur filters.
- Drive motion from the frame number only; never `Math.random()`.
- Big shapes never cross the screen in a flash; the speed limit handles this.
- At most two huge set-piece moments per message (usually the turn and the landing), so they keep their weight.

## When the plain version is right

A short week, a guest speaker, or a pastor who wants simple: build without `--custom`, or switch an existing plan with `--kit`, and use the `sunday-deck` skill. A custom set can also ship with a few slides left plain; the deck check lists them, so that is never a surprise.
