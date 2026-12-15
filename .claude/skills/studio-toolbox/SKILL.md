---
name: studio-toolbox
description: The studio's bigger instruments, for a custom set that needs more than drawn shapes and type. Covers 2.5D photographic depth plates, symbol morphs and passage annotation, micro-films timed to a voiceover, 2D character rigs, 3D scenes, worship background loops, series theme packs, Blender background loops, pitch frames, locally made pictures (generate, cut out, depth, upscale), free textures, hand-drawn passage marks and shader backgrounds. Use while designing a custom set (custom-sermon-build), when planning a new series' look, or when a pastor asks what else the studio can do.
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

`forge/` renders 30-second seamless background loops entirely from code. Install Blender (free; ask first), then:

- `npm run forge:list` and `npm run forge:preview -- <effect>` (four frames in seconds, with a check that the centre stays dark enough for words).
- `npm run forge:render -- <effect>` renders the loop as resumable PNG frames, proves the loop is seamless (frame N+1 must equal frame 1), checks the centre, and encodes the MP4 into `out/forge/<effect>/`. Copy it into `public/plates/` when it earns its place.
- Effects: `window_shafts` (light through a lancet window), `embers_loop` (warm rising specks for a `screen`-blend overlay), `water_caustics` (rippling light lines in the wings). New effects follow the two loop rules in `forge/README.md`.
- The older Cycles scripts (sunbeams and dust, silk folds, candlelit stone, nebula, cathedral rays, a glass brain) still work on Blender 5 but are slower and cannot resume.
- A plate is atmosphere for a series, not the idea of a slide: the scene on top still carries the governing image. `docs/GET-THE-EXTRAS.md` section 5 covers NVIDIA. For interactive work inside Blender, `forge/blender-mcp.json` configures the optional blender-mcp server (ask before installing it).

## Showcase: six Blender films and five slide animations

Studio folders `00D-Showcase-Blender-Films` and `00E-Showcase-Slide-Animation` (code in `src/showcase/`). Use them to show a church what the studio can do, and as starting points: every title, line and reference is a prop you can change in the Studio. The showcase keeps the 1900×700 ultra-wide canvas the films were rendered for, whatever screen `church.config.json` describes.

- **Blender films** (`SHOW-BL-01…06`): The Light Shines (volumetric rays through a cross window), Restored (a real rigid-body collapse played backwards into an arch that frames the sunrise), Peace, Be Still (a storm ocean that falls glass-calm), From a Seed (a tree growing from a glowing seed), Fan into Flame (3,600 embers gathering into a still flame), and Creation (30 s, one unbroken camera move through Genesis 1: darkness over the deep, the first light, the sky, land rising from the sea, grass and trees and flowers, moon and stars and the sunrise, birds; Genesis 1:1 is set word by word at the end). Each film plays once and holds its last frame; the title is set by Remotion inside the safe box, timed to the film's climax.
- The films ship in `public/showcase/blender/`. To change a look, edit its scene in `blender-showcase/<id>.py` (built from code, no .blend files) and run `npm run showcase:blender -- --only=<id>`; check a look first with `--preview --frames=1,60,120` (half-size stills in seconds). The runner records the new length in `src/showcase/blender/films.json`.
- Restored and Creation render in Cycles (path tracing) with scanned Poly Haven materials and photographed skies (CC0): run `npm run showcase:assets` once before re-rendering them (about 110 MB, kept out of git). Creation is the long one: 900 frames, about 15 s each on an M2 Max (about 3 hours 40 minutes), so start it overnight. The other four are EEVEE and need no downloads.
- **Slide animations** (`SHOW-SL-01…05`): gold-leaf title with a raking light, read-along scripture with a hand-drawn mark, a window word cut through a wall, a hinged triptych of three points, a constellation closing slide. Remotion only.
- The Blender films are hero pieces (Tier 4): their story takes 3–5 s before the title lands, longer than the 3 s entrance rule for ordinary slides. Use at most two in a sermon.

## Pictures made on this computer (optional)

For a photographic or painterly world (a hillside fold, an olive tree at dusk, a city gate), make the picture locally instead of hunting stock. These tools are free, have no per-image cost and send nothing out. Install them only with the person's OK (`docs/GET-THE-EXTRAS.md` section 7B).

- **`npm run image:make -- --prompt="…" --name=fold --seed=7`** makes a wall-shaped picture in `public/generated/<deck>/`, with a `.json` of the prompt and seed so it can be made again. It uses FLUX.2 klein 4B (about 26 s on an M2 Max) or `--model=zimage` (Z-Image Turbo: a different look, about 85 s, and a 33 GB download). Use `--size=wide|square|portrait|<W>x<H>` for other screens.
  - Describe the scene, the light and the lens, and end with "no people, no text". Words never come from a model; they come from the plan.
  - Plan where the words will sit: ask for empty sky or a dark, calm area there.
  - Try two or three seeds and show them to the pastor before one goes in a scene.
  - Ask before depicting Jesus, any biblical person's face, or anyone real.
- **`npm run image:cutout -- <image>`** lifts the subject onto transparency, for layering: the tree in front, the words behind its branches.
- **`npm run image:depth -- <image>`** makes the depth map `<DepthPlateStage>` needs for slow 2.5D parallax. It finds the map by name.
- **`npm run image:upscale -- <image> --scale=2`** gives a sharper, larger copy, for parallax room or very wide walls.
- **`npm run video:smooth -- <clip> --slow=2`** (or `--fps=60`) makes smooth slow motion or a higher frame rate from filmed footage, with RIFE. It is for real video in micro-films, loops and worship backgrounds; rendered slides already have every frame.

## Free textures (included)

`public/textures/cc0/` has ten public-domain textures: white, kraft and brown paper; light and aged plaster; concrete; rust linen; grey marble; travertine; and a mossy stone wall.
- Use them as material, not wallpaper: a low-opacity `multiply` or `overlay` layer over a drawn colour ground, scaled up so the grain reads on the wall.
- Keep the centre calm.
- Aged plaster and the stone wall suit wall, building and city worlds; the papers suit scrolls, letters and notes.

## Passage annotation: hand-drawn marks

`@remotion/rough-notation` draws an underline, circle, box, bracket, highlight or strike-through as if by hand, driven by a `progress` from 0 to 1 and a fixed `seed` (repeatable). The clean way to use it is FitBlock's `renderEmphasis`. Words the plan marks with `*…*` get the mark, and the fit is unchanged:

```tsx
const mark = m.move("label", { delay: 36 }).clamped; // starts once the words have settled
// …
renderEmphasis={(text, key) => (
  <Underline key={key} progress={mark} seed={key + 1} color={SERIES.colors.accent} strokeWidth={6}>
    {text}
  </Underline>
)}
```

- Draw the mark after the words are readable, as its own beat, and only on the word the sermon leans on.
- Check that circles and boxes stay inside the safe area.
- A strike-through suits "not this, but this" moments.

## Shader backgrounds: Paper Shaders

`@paper-design/shaders-react` (Apache-2.0) has ready-made GPU backgrounds: mesh gradients, grain gradients, god rays, water, smoke, warp, dithering and more. Always drive them with `usePaperTime(rate, 3)` and wrap them in `<PaperStage>` (`src/core/PaperShader.tsx`). Every render of a frame is then identical, and the motion eases to a stop by 3 s, so the held frame is still.

- Define colour arrays outside the component.
- Keep the centre dark or calm behind words.
- A shader is atmosphere: the governing image still has to be drawn.

## Choosing between ideas: pitch frames

When two or three directions for a slide are all plausible, do not argue in words. `npm run scene:new -- <deck> --slide=<ID> --variants=A,B` makes `<ID>@A.tsx` and `<ID>@B.tsx`; build each as a real attempt; `npm run pitch:frames -- <deck> --slide=<ID>` puts them side by side (early and held frames) in `out/pitch/<deck>/<ID>.jpg`. Show the sheet, let the pastor (or a fresh critic) choose, then `npm run pitch:choose -- <deck> --slide=<ID> --variant=B` keeps the winner and files the rest away.

## Quality gates for big pieces

Before rendering anything long:

- `npm run deck:fit` (every approved word on screen, in order, at readable sizes) and `npm run deck:lint` (house rules).
- `npm run qa:deck:guides` (contact sheet with the safe area drawn) for layouts that are not custom scenes.
- For loops: `node scripts/qa-deck.mjs --prefix=<prefix> --mode=ambient-loop` checks the seam.
- After export: `npm run qa:read` (reads the words back off each finished frame, to catch covered, clipped or faint words) and `npm run qa:motion`. Where IRIS is installed, also run `npm run qa:iris`: EA's analyser adds red flashes, extended flashing and harmful striped patterns. It reports when each clip comes to rest (guide: 3.2 s), fails flashing that breaks the WCAG three-flashes rule, and notes big brightness jumps between slides, slides that look alike, and groups of slides that share one layout.
- Then `npm run critique:packet -- <deck>` and hand `out/critique/<deck>/REVIEW.md` to a fresh agent (the `frame-critic` skill). Measurements settle geometry; the critic judges taste. At most two rounds.
- Look at the frames yourself as well.

## Never

- Fetch or shorten scripture: the words come from the manuscript and the approved plan.
- Spend money (AI images, video, voice) without the pastor's clear yes.
- Use `Math.random()`, frame-delta animation, or full-frame blur filters.
- Put text outside the safe area.
