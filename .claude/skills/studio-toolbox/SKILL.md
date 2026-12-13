---
name: studio-toolbox
description: The studio's bigger instruments, for a custom set that needs more than drawn shapes and type. Covers 2.5D photographic depth plates, symbol morphs and passage annotation, micro-films timed to a voiceover, 2D character rigs, 3D scenes, worship background loops, series theme packs and the Blender plate bake. Use while designing a custom set (custom-sermon-build), when planning a new series' look, or when a pastor asks what else the studio can do.
---

# The studio toolbox

Most custom sets need only drawn shapes, light, paper and type (see `custom-sermon-build`). This is the rest of the kit, for the moments that call for more. Each instrument is a way to carry a governing image, not a look to reskin. Earlier builds that use them (`src/anthology/`, `src/complex/`, `src/samples/`) are reference for technique only.

Pacing: at most two huge set pieces (micro-films, 3D, characters, full cinema plates) per message, so they keep their weight.

## Type and scripture

- `src/core/TypeSystem.tsx`: `TYPE_PROFILES` (paired type systems: sacred-cinema, editorial-exegesis, woodcut-press, ancient-codex, storybook-tactile, modern-swiss) and `MeasuredScriptureBlock` (measured passage setting with hanging quotes and LORD in small caps). For custom scenes, still draw every readable word through `FitBlock` so `npm run deck:fit` can check it.
- `MetallicFoilText` (`src/core/Materials.tsx`): gold, silver or copper foil lettering. It needs the foil textures (`docs/GET-THE-EXTRAS.md`).
- References and verse numbers go in small caps or mono, never in script.

## Visual exegesis

`src/library/stages/VisualExegesisStage.tsx`:

- `PassageAnnotator`: hand-inked underlines, mirror arcs for a chiasm (A ↔ A′), marginal Greek or Hebrew.
- `SymbolMorph`: one symbol becoming another (thorns → crown, sword → plowshare, scroll → cross). This is the "transformation" device made literal.
- `LiturgicalReaderStage`: responsive readings and creeds (LEADER / ALL).

Layouts `greek-hebrew-word-study` and `book-chapter-overview` cover word studies and book overviews.

## Photographic depth plates (2.5D)

`DepthPlateStage` (`src/core/DepthPlateStage.tsx`) moves a wide photograph in depth: parallax, haze and a slow rack focus, with text in the empty centre.

1. Put a wide still in `public/plates/inbox/`.
2. Run `npm run ingest:plates` (crop and brightness) and `npm run ingest:depth` (makes the `.depth.png`).
3. Use layout `photorealistic-cinema-plate`, or `DepthPlateStage` inside a custom scene.

Paid AI stills (`npm run gen:plate -- "<scene>" --name=<name>`) are a dry run unless `--confirm-cost` is passed, and only after the pastor agrees.

## Micro-films and stories

- `NarrativeMicroFilm` (`src/templates/NarrativeMicroFilm.tsx`) with `CinemaCamera` and `CinemaGrade` (`src/core/CinemaCamera.tsx`): multi-shot storytelling for a parable or testimony. `npm run film:score -- <voiceover or script> --out=decks/<name>.json` turns a recording or script into a timed storyboard (local `faster-whisper`, free). Demo: `decks/psalm23-microfilm-sample.json`.
- `ImpactStoryFilm` (`src/templates/ImpactStoryFilm.tsx`): vision Sunday or year-in-review films. Demo: `decks/vision-impact-sample.json`.
- `VerticalReel` (`src/reels/VerticalReel.tsx`): 1080 × 1920 clips with captions from `npm run reel:transcribe -- <clip.mp4> --slug=<name>` (local mlx-whisper, Apple Silicon).

## Characters and 3D

- `PuppetActor` (`src/core/PuppetActor.tsx`): 2D jointed characters at storybook frame rates (built in: shepherd, lamb, dove). New characters: `npm run char:forge -- "<description>" --name=<name>` writes a character bible to `public/local/characters/` (paid image generation only with `--confirm-cost` and the pastor's yes).
- `ThreeSceneStage` (`src/core/ThreeSceneStage.tsx`): `.glb` scenes with frame-locked animation and spline cameras.
- `KidsDioramaStage`: cut-paper shadowbox scenes for family Sundays.

## Worship, loops and bumpers

- `WorshipLyricPlate`: textless seamless loops for lyrics, kept dark in the centre (20% brightness or less) so words stay readable.
- `CinemagraphLoop` and `npm run loop:from-media -- --input <video or image> --seconds=30`: turn a clip or graphic into a seamless loop.
- `SeriesIntroBumper`: a short multi-scene series opener.
- Loops must be exactly periodic: drive motion from `(frame % duration) / duration` with whole-number cycles, so the last frame matches the first.

## A new series look

When a new series starts (before week one):

1. **Decide the look from the series, not from earlier builds:** palette with meaning, material, type pairing, motion feel.
2. **Make the shared parts:**
   - a theme pack in `src/themes/index.tsx`, or a series `theme.tsx` that every week's scenes import (`npm run scene:new` starts one per deck; copy last week's into the new deck folder to keep the series consistent);
   - textures for the wings;
   - plates if the series is photographic;
   - Blender atmosphere plates if wanted.
3. **Check it on every screen the church uses** (`church.config.json` `extraScreens`). Derive sizes from `useVideoConfig()` and `useSafeBox()`, never fixed pixels.

## Blender atmosphere plates (optional)

`forge/blender/` renders 30-second seamless plates entirely from code: sunbeams and dust, silk folds, candlelit stone, nebula, cathedral rays, a glass brain. Install Blender (free), then follow `forge/README.md`. The scripts target Apple Silicon (Cycles on Metal); `docs/GET-THE-EXTRAS.md` section 5 says what to change for NVIDIA. For interactive work inside Blender, `forge/blender-mcp.json` configures the optional blender-mcp server (ask before installing it).

## Quality gates for big pieces

Before rendering anything long:

- `npm run deck:fit` (words and sizes) and `npm run deck:lint` (house rules).
- `npm run qa:deck:guides` (contact sheet with the safe area drawn) for layouts that are not custom scenes.
- For loops: `node scripts/qa-deck.mjs --prefix=<prefix> --mode=ambient-loop` checks the seam.
- After export: `npm run qa:motion`.
- Look at the frames yourself, and get a fresh agent's critique (see `custom-sermon-build`).

## Never

- Fetch or shorten scripture: the words come from the manuscript and the approved plan.
- Spend money (AI images, video, voice) without the pastor's clear yes.
- Use `Math.random()`, frame-delta animation, or full-frame blur filters.
- Put text outside the safe area.
