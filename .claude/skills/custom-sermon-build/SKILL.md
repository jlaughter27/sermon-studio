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
| The words: scripture word for word from the manuscript, never shortened or fetched; the preacher's sentences kept. Scenes take those words from the approved plan through props; never type the preacher's words or scripture into a scene file. (Approved accents are your design words, so they do live in the scene.) | The governing image, the metaphors, the materials, the colour story within the series look |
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

Add `--translation=KJV` (or whichever) when the manuscript quotes a different translation from the church's usual one; the reader prints the label it used.

This writes `manuscripts/<name>.plan.md`: exactly what will be on screen, with long passages split so they stay readable. Read every "PLEASE CHECK" note. Show the pastor the slide list and fix the plan until they say the words are right. The plan remembers the custom build (`# Build: custom`).

### 2. Dream before you design

Read the whole manuscript, start to finish, before thinking about any one slide.

1. **Map the sermon.** Write out its movements: the opening, the problem, how the tension builds (often the numbered points), **the turn** (where the gospel breaks in), the application, and the landing. Note where the central passage is read.
2. **Gather raw material.** List every concrete thing the sermon touches: objects, places, actions, stories, the images inside the scripture itself (walls, water, bread, seed, road, light, door, stone, table…). The best governing image is usually already in the text, waiting.
3. **Read what this church has said after earlier Sundays:** `npm run retro:show`. Standing rules are rules, "things to avoid" are strong advice, and kept slides are the bar to clear. If last week has no retro, ask the pastor two quick questions first (`sunday-retro`).
4. **Pitch three directions.** Write three genuinely different governing images. For each: one paragraph on why it is true to this sermon, and the three moments it would create (how it begins, what happens at the turn, how it lands). Push past the first, obvious idea at least once.
5. **Choose the one with the richest arc.** The strongest image can *change*: it can be built, broken, filled, emptied, lit, grown, opened, joined. An image that only sits there gives you twenty backgrounds. An image that changes gives you a story.
6. **If this week is part of a series, keep the series look** (palette, materials, type) from the series bible (`manuscripts/series/<series>.md`, made with `series-planner`) and the shared series theme, or last week's `src/bespoke/<last week>/theme.tsx`, and `lockedSeriesTheme` in `studio-memory/concept-ledger.json`. Start from the bible's planned image for this week; the manuscript may overrule it. The governing image is new each week. A callback to last week's image is a gift, when it fits.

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

From here on, slides show their starting scene rather than the plain kit version, and `npm run deck:lint` lists any scene whose design notes still say TODO.

**The starting scenes are scaffolding, deliberately plain.** Keep only their contract: words come from props, every readable word goes through `FitBlock`, and motion uses `useMotion()`. Replace the composition entirely with your design. A scene that still looks like the starting scene is not designed.

1. **Set the series look in `theme.tsx`** so every scene shares palette, materials, type and motion feel.
2. **Build the journey first.** Rough in every slide (the main shapes, the state of the image, the text in place), then render the contact sheet (`npm run deck:fit`) and read it in order. Does the image visibly travel, build and pay off? Fix the story before polishing any one slide.
3. **Then make each slide sing:** motion, detail, light, texture. Give each slide's motion a verb taken from its own words (gathers, tears, rises, settles), not a house fade; the `motion-direction` skill has the vocabulary and timings. Use the motion library (`CLAUDE.md` section 2A). Pick the weight by what the thing is (`"text"`, `"label"`, `"card"`, `"sheet"`, `"wall"`). Pass `travelPx` for big shapes, wrap fast big shapes in `<MotionBlur>`, and multiply ambient motion by `m.rest` so the last frame holds still.
4. **Continuity is a device, not a rule.** When the journey continues, open the scene in the state the previous one ended in (the earlier wall courses already standing), then move it on. When the sermon turns, let the image turn too.
5. **On scripture slides the passage is the hero, and the scene responds to it.** Keep the words clear and calm, and let the world around them do something meaningful: the wall tears open, a fault line isolates, an arch frames, a city descends in the wings.
6. **Approved accents** go in the scene as design text, marked `// accent, approved in the brief`.

**Practical notes:**
- Only files named like a scene id (`SP2-07.tsx`) are registered as scenes. Put shared drawing code (the series marks, a reusable path or object) in `theme.tsx` or any other file name in the same folder.
- Every clip is the same length, set by `proPresenter.loopHoldSeconds` in `church.config.json` (10 seconds unless changed). Finish every beat by about 3 seconds; the rest is the held picture.
- Display faces whose spaces read tight: give `FitBlock` a `font.wordSpacingEm` (for example `0.06`). It is measured, so the fit stays exact.
- To look at a moment mid-animation: `npx remotion still src/index.ts <slide id> out/look.png --frame=45`, or open the Studio (`npm run studio`).
- To export one slide while you work: `npm run export:sunday -- --prefix=<slide id>`.
- Keep files under about 800 lines; one file per scene is the default.
- Torn between two directions for a slide? Build both and compare them as pictures, not words: `npm run scene:new -- <deck> --slide=<ID> --variants=A,B`, then `npm run pitch:frames` (see `studio-toolbox`).

### 5. Check: the words and the story

```bash
npm run deck:fit
```

Every slide must show ✓: no "WORDS DIFFER", no "not measured", nothing too small.

```bash
npm run deck:lint
```

Fix every ✗. Warnings list slides still showing the plain kit version (only before `scene:new`) and scenes whose design notes still say TODO.

Then judge it as a designer:

- **Read the contact sheet in order** (`out/qa/<name>/fit-sheet.jpg`), as the congregation will meet it. Can you tell the sermon's story from the pictures alone?
- **Get an independent critique.** `npm run critique:packet -- <deck>` gathers the brief, the plan, frame strips from every clip (start, 1 s, 2 s, 3 s, held), the journey sheet, a one-eighth-size back-row sheet and the measurements into `out/critique/<deck>/`. Give `REVIEW.md` to a fresh agent that has not seen your reasoning, using the `frame-critic` skill (a different model is better still). It answers a yes/no rubric and lists problems by severity: trust the measurements for sizes and fit, and the critic for taste:
  - Is every word readable from the back row?
  - Does each picture say something about its own words?
  - Does the image build and pay off across the set?
  - Which slides feel generic, timid or merely decorative?
  - Where could the set be braver?

  Fix what it finds, then look again. Two rounds at most; after that, the pastor's eye decides.

### 6. Export and hand over

```bash
npm run export:sunday
```

```bash
npm run qa:read
```

```bash
npm run qa:motion
```

The read-back check reads every slide's words off its finished frame (macOS text recognition) and lists slides where approved words did not read: a word covered, clipped, too faint or lost in texture. Ornate faces can read poorly even when people read them easily, so look before changing anything. The motion check reports when each clip's words are readable ("settles") and when the whole picture reaches its final state ("at rest", guide: about 3 seconds). It fails flashing that breaks the WCAG three-flashes rule (fix it before Sunday: it can trigger seizures; where EA's IRIS is installed, `npm run qa:iris` double-checks flashing, red flashes and striped patterns), and notes large brightness jumps between slides and slides that look alike. Only hand over a pack the export says is fully verified. Tell the pastor the folder, the number of clips, how the booth plays them, and, in two sentences, the story the set tells. After a big change to motion, compare the settled last frames with the previous render, so nothing quietly disappeared.

### 7. Offer the rest of the week

Once the pastor approves the slides, offer the follow-ups with the `sermon-week-kit` skill: social graphics for the week, a small-group guide, a daily devotional, a family page, sermon notes with blanks, a prayer guide, a recap email, YouTube text. Ask once, as a short list they can tick; make only what they choose, and keep every scripture quotation word for word from the manuscript.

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
