---
name: custom-sermon-build
description: The main weekly job. Design this week's slides as one custom set, where every slide is its own scene and one visual idea runs through the whole message, the way the Advent "No More Dividing Walls" set was built. Use whenever a pastor shares a manuscript or asks for this week's slides, unless they ask for the quick plain version.
---

# Build this week's slides as a custom set

This is what the studio is for. Plain template slides are a fallback for a short week. The goal every week is a set that could only belong to *this* message: one visual idea, born from the sermon, that changes slide by slide as the sermon moves.

**Study the example before your first build:** `docs/examples/ADVENT-PEACE-WALKTHROUGH.md` walks through all 20 slides of a real message. Watch the clips in `samples/clips/custom-*.mp4`.

## What never changes

- **The words come from the approved slide plan.** Scripture is shown word for word as it is in the manuscript, never shortened, never fetched. The preacher's sentences are kept. Scenes receive the words through props; never type them into a scene file.
- **Everything readable is drawn with `FitBlock`** (`src/core/FitText.tsx`) inside the safe area, at this screen's minimum sizes (`useType()` in the series `theme.tsx`). That is how `npm run deck:fit` confirms every word is on screen and readable. A scene that draws text any other way cannot be checked, and the check says so.
- **The preacher approves twice:** the words (the plan) and the ideas (the design brief), before you build.
- **Each clip settles within about 3 seconds and holds its last picture still** (unless the church's booth loops; see `church.config.json`).
- **Nothing that costs money and no new installs without a clear yes.**

## The order of work

### 1. Words first

```bash
npm run deck:from-manuscript -- "<manuscript>" --series="…" --title="…" --custom --plan-only
```

This writes `manuscripts/<name>.plan.md`: exactly what will be on screen, slide by slide, with long passages split so they stay readable. Read every "PLEASE CHECK" note. Show the preacher the slide list and fix the plan until they say the words are right. `--custom` is remembered in the plan (`# Build: custom`).

### 2. Read the whole manuscript as a designer

Read it start to finish before thinking about any single slide. Write down:

- **The governing image.** The one concrete picture the sermon keeps returning to. In the Advent example it was walls: the wall of sin, the walls between people, the dividing wall Christ tore down. Look for it in the central passage, the title, the illustrations, the closing line. If the preacher has one in mind, use theirs.
- **The arc.** Where it opens, where the tension builds, **the turn** (the moment the gospel breaks in: "But now in Christ Jesus…"), and the landing.
- **The series.** If this week belongs to a series, keep its palette, materials and type. Look in `src/bespoke/` for last week's folder and its `theme.tsx`, and at `lockedSeriesTheme` in `studio-memory/concept-ledger.json`. The governing image changes week to week; the series look does not.

### 3. Write the design brief

Copy `manuscripts/DESIGN-BRIEF-TEMPLATE.md` to `manuscripts/<name>.design.md` and fill it in:

- **Series language:** palette (and what each colour means), the material (paper, stone, light, glass…), the type pairing, the motion personality.
- **The motif's arc:** one line per slide saying what state the governing image is in. This is what makes a set feel built "slide after slide" instead of twenty separate graphics.
- **Each slide:** its words (first line from the plan), its role in the arc, a visual idea born from *that slide's own* nouns and verbs, the layout (different from the slide before), what the motion means, and what carries over from the previous slide.
- **Hero moments:** at most two big set pieces per message. Usually the turn and the landing.
- **Accents:** short added lines that frame a slide, like "From Bethlehem to Calvary" or "But now in Christ Jesus". List each one as *added*, so the preacher can approve or strike it. Accents never replace or alter the preacher's sentences.

Then show the preacher the brief: the governing image, the arc, and one line per slide. Adjust until they are excited about it.

### 4. Build

```bash
npm run deck:from-manuscript -- manuscripts/<name>.plan.md --select
```

```bash
npm run scene:new -- --all
```

The first command makes the deck; every slide shows a plain kit version of its words until its scene exists. The second writes `src/bespoke/<name>/theme.tsx` (the series language), one starting scene per slide, and registers them. Starting scenes already take their words from the plan, draw them with `FitBlock`, and move with the motion library. Your job is the design.

1. **Set the series language in `theme.tsx` first** (colours, fonts, the ground), so every scene shares it.
2. **First pass, all slides:** layout, the main shape of each visual idea, text in place. Render the contact sheet (`npm run deck:fit`) and read the arc in order. Does the motif visibly travel from slide to slide?
3. **Second pass, slide by slide:** motion and detail. Use the motion library (`CLAUDE.md` section 2A): pick the weight by what the thing is (`"text"`, `"label"`, `"card"`, `"sheet"`, `"wall"`), pass `travelPx` for large shapes, wrap fast large shapes in `<MotionBlur>`, multiply ambient motion by `m.rest`.
4. **Continuity:** when the arc continues across slides, start each scene where the previous one ended. In the example, slides 5–8 each show the earlier wall courses already in place (dimmed) and add one more; the booth's cut from one clip to the next then feels like one wall being built.
5. **Scripture slides stay quiet.** The motif frames the passage and never competes with it. Highlight a key phrase at most.
6. **Accents** that the preacher approved go in the scene as design text, with a comment `// accent, approved in the brief`.

Files stay under about 800 lines; one file per scene is the default.

### 5. Check

```bash
npm run deck:fit
```

Every slide must show ✓: no "WORDS DIFFER", no "not measured", nothing too small.

```bash
npm run deck:lint
```

Fix every ✗. A `[not-designed-yet]` warning lists slides still showing the plain kit version.

Then look, properly:

- Open the contact sheet (`out/qa/<name>/fit-sheet.jpg`) and read the whole set in order, as the congregation will.
- **Get an independent critique.** Give a fresh agent (one that has not seen your reasoning) the brief, the contact sheet, and three frames from each clip (start, middle, last). Ask it to judge: can every word be read from the back row? Does each slide's picture say something about its own words? Does the governing image travel and develop? Is anything generic, cluttered or just decoration? Fix what it finds, then look again.

### 6. Export and hand over

```bash
npm run export:sunday
```

```bash
npm run qa:motion
```

Only hand over a pack the export says is fully verified. Tell the person the folder, the number of clips, and how the booth plays them. After a big change to motion, compare the settled last frames with the previous render, so nothing quietly disappeared.

## When the plain version is right

A short week, a guest speaker, or a preacher who wants simple: build without `--custom` (or switch with `--kit`), and the `sunday-deck` skill covers the rest. A custom build can also ship with a few slides left plain; the deck check lists them so it is never a surprise.

## Craft notes

- **One image, many states, beats many images.** Twenty unrelated graphics feel like a template library. One idea that changes as the sermon moves feels like the sermon.
- **The picture should be impossible without the words.** "Christmas got them a truce" became two trench fronts with a thin truce wire that snaps; "peace was promised at the manger and finished at the cross" became the star lighting a manger whose shadow stretches into a cross. If a slide's idea would fit any sermon, it is not done.
- **Earlier work is reference, not a menu.** `src/anthology/`, `src/complex/`, `src/samples/` and past series show techniques. Do not reskin them. `npm run studio:interpret` checks a deck for ideas that repeat earlier builds (`studio-memory/concept-ledger.json`). Treat its suggested metaphors as a check, not as your idea.
- **Pacing:** vary the layout every slide, ration the hero moments, give prayer and reflection slides room to breathe.
- **On an LED wall:** warm white instead of pure white, no full-frame blur filters, motion only from the frame number (never `Math.random()`), and big shapes that never cross the screen in a flash.
