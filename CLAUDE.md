# CLAUDE.md — Operating Guide for Sermon Studio V7.0 (Universal Graphic Design & Cinema Engine)

This repository is **Sermon Studio Ultimate (V7.0)** — a universal programmatic graphic design, 300-DPI prepress print, Swiss modular grid (`OKLCH` + `APCA`), panoramic social carousel, 3D physical mockup, 2.5D depth-parallax, 2D IK character, and cinematic micro-film engine.

Read `church.config.json`, `studio-memory/taste.json`, and `studio-memory/concept-ledger.json` before modifying or creating any deck or bespoke slide.

> **First time in this folder?** Run `npm run doctor`. If it says the church has not been set up (or `church.config.json` still shows the placeholder church), stop and follow `docs/START-HERE.md` from the top before making anything: install check, church and screen interview, test pattern on the real screen, then the sample message.
>
> **Weekly Sunday slides — a custom set for the message (the main job).** Follow `.claude/skills/custom-sermon-build/SKILL.md`; study `docs/examples/ADVENT-PEACE-WALKTHROUGH.md` first. You are the designer: take creative liberties. Read the whole manuscript, pitch three governing images, choose the one with the richest arc, and let it build, turn and pay off across the slides. Only the words and readability are fixed. Write a design brief (`manuscripts/DESIGN-BRIEF-TEMPLATE.md`), get the preacher's approval, then design every slide as its own scene:
> `npm run deck:from-manuscript -- "<manuscript>" --custom --plan-only` → preacher approves the words → design brief approved → `npm run deck:from-manuscript -- manuscripts/<name>.plan.md --select` → `npm run scene:new -- --all` → design each scene → `npm run deck:fit` (every slide ✓) → `npm run export:sunday` → `npm run qa:motion`.
> Custom scenes take their words from the plan (props) and draw all readable text with `FitBlock` (`src/core/FitText.tsx`), which **refuses text below the screen's minimum size** and lets `deck:fit` confirm every approved word is on screen — split the text, never bypass the check.
>
> **Bigger instruments** (depth plates, symbol morphs, micro-films, characters, 3D, Blender plates, series looks): `.claude/skills/studio-toolbox/SKILL.md`. **A shared copy** gathers its missing typefaces, textures, video and plates with `docs/GET-THE-EXTRAS.md` and `npm run extras:check`.
>
> **Short week:** the plain **Paper & Ink kit** (`src/kits/paper-ink/`, layouts `kit-*`, skill `sunday-deck`): the same command without `--custom`. It is a fallback, not the goal.
>
> **Motion:** use the motion library (`src/core/motion.ts`) instead of hand-tuned `spring({...})` numbers — see section 2A. Remotion's official skills, when installed (`npx remotion skills add` — optional, ask first), live in `.agents/skills/` and are linked into `.claude/skills/`; read `remotion-markup` before writing animation code.

---

## 0. First Law of Creative Direction — Context-Born Originality (Never Recycle Old Builds!)
- **Previous builds are STRICTLY FOR REFERENCE unless explicitly requested:** Existing compositions in `src/anthology/`, `src/complex/`, `src/samples/`, `src/library/motifs/`, and prior series variations are craft/engineering references—NOT a template menu to reskin (`kintsugi`, `armillary rings`, `parting curtains`, `cut-paper shepherd diorama`, `topographic pilgrim map`, etc. are locked as `"policy": "reference-only"` in `studio-memory/concept-ledger.json`).
- **Context-to-Design Interpretation Per Slide (`src/core/ContextDesignEngine.ts` + `npm run studio:interpret`):** Before designing any slide, analyze THAT slide's exact theological tension, concrete sensory nouns/verbs, and rhetorical role, then synthesize:
  1. A newly invented **`visualMetaphor`** born directly from the slide's text (never recycled from `concept-ledger.json` unless `allowReferenceReuse: true`).
  2. A distinct **`spatialTopology`** (`horizontal-musical-staff`, `wing-loom-convergence`, `diagonal-kenosis-staircase`, `macro-specimen-split`, `asymmetric-negative-void`, `cantilever-counterweight`, `interlocking-typographic-architecture`, etc.) so consecutive slides never default to identical centered `kicker + script + wordmark + subtitle` stacks.
  3. A **`kineticMechanism`** where frame-driven motion physically enacts the meaning rather than generic fade-ups.
- **First-Class Bespoke Scenes in Any Deck:** Every slide of a custom build is `layout: "bespoke-scene"` with a `bespokeSceneId`. Build the deck with `npm run deck:from-manuscript -- <plan> --custom --select` and start scenes with `npm run scene:new -- --all` (writes `src/bespoke/<deck>/`, registers it). Scenes take their words from props and draw them with `FitBlock`. `npm run studio:interpret` is an originality check against `concept-ledger.json`; its suggested metaphors come from a fixed keyword list and are not the design.

---

## 1. Church & Screen Configuration (Never Hardcode Screen Pixels!)
- Active church profile lives in **`church.config.json`** (primary `screen`, optional `extraScreens` for multi-screen buildings such as `1536×512` 3:1 LED wall + `1920×1080` broadcast, safe-box margins, church name, campus badge, default Bible translation, QR URL, and `studioMode`).
- Always derive canvas dimensions and safe zones from `src/core/churchConfig.ts` (`CHURCH_CONFIG`, `computeSafeBox`) and `<SafeBox>` (which reads `useVideoConfig()`).
- To configure for a different church or screen (`1920×1080`, `1900×700`, `1536×512`, `3840×1080`, `1440×1080`, or custom):
  ```bash
  npm run setup:church
  ```

---

## 2. Hard Visual, Performance & Privacy Guardrails (Never Violate)
Enforced automatically by `npm run deck:lint` against `studio-memory/taste.json`:
1. **Safe Box:** All readable text and functional graphics (QR codes) stay strictly inside `<SafeBox>` (horizontal/vertical percentages from `church.config.json`). Full-bleed photography, shaders, dust motes, and botanical art fill the outer wings.
2. **Never set Bible chapter/verse numbers in cursive script:** Always use small-caps serif (`FONTS.CINEMA` / `FONTS.EDITORIAL`) or mono for references. Reserve Tegaki calligraphy for 2–5 word poetic accents.
3. **Lining numerals & auto-sizing typography (V5.1):** Always use `<LiningNumeral>` (`fontVariantNumeric: "lining-nums"`) for big serif stats/counters so descending figures (`3, 4, 5, 7, 9`) never collide with subtitles, and use `<AutoCalligraphy>` / `<AutoTypewriter>` from `src/core/Typography.tsx` for unpredictable real-world names and multi-person groups.
4. **Zero full-frame blur filters (V5.1 Performance Rule — 8×–10× faster renders):** NEVER apply SVG `feGaussianBlur` or CSS `filter: blur()` across full-frame animated layers. Use pure multi-stop radial/linear gradients (`SoftLightCone`, `PeriodicBokeh`, `PeriodicParticles`, `PeriodicSteam` in `src/core/PeriodicMotion.tsx`).
5. **Look at every slide before rendering clips (visual QA gate):** For the weekly path, the contact sheet that `npm run deck:from-manuscript … --select` (or `npm run deck:fit`) writes to `out/qa/<name>/fit-sheet.jpg` is that gate: open it and look at every slide. For hand-built scenes, use `npm run export:sunday:qa` (`--stills-only`) or `npm run qa:deck` and inspect the stitched sheet BEFORE rendering multi-minute MP4 batches.
6. **Anti-halation warm white:** On dark LED backgrounds, use `#f3efe6`–`#fbf7ef` instead of harsh `#ffffff`.
7. **No adjacent duplicate layouts:** Never place the exact same non-scripture layout back-to-back.
8. **Hero pacing (70/20/10):** Max 2 Tier-4 3D/cosmic centerpieces per sermon so they keep emotional weight.
9. **Verbatim scripture:** Never abbreviate or drop words from Scripture passages. Split long passages cleanly at sentence boundaries (~30–36 words/slide).
10. **Deterministic & exact-periodic motion only:** Never use `Math.random()` or R3F `useFrame(delta)`. For looping backgrounds and cinemagraphs, drive every wave and wrap with integer harmonics on `t = (frame % durationInFrames) / durationInFrames` so `frame 0 === frame N` pixel-for-pixel.
11. **Zero fade-to-blank endings (play once, hold the last frame — the default booth standard):** How the booth plays clips is set in `church.config.json` (`proPresenter.playbackBehavior`; ask the church, see `docs/START-HERE.md` question 9). The default is `play-once-hold-last-frame`: export a single `.mp4` per slide (`npm run export:sunday`) that finishes its entrance within `0–3.0s` and stays 100% visible through the final frame, so the presentation program plays it once and holds the last picture. Hold loops (`loop`, `intro-then-loop`) are options for churches whose booth loops clips, never the assumption.
12. **Private vs. Public Repo Hygiene (V5.1):** Store private church events, member photos, volunteer names, financial slides, and purchased Canva/stock packs exclusively inside gitignored `local-events/` and `public/local/` (never commit them to `main`). Run `npm run kit:check-licenses` before pushing to a public GitHub repo.
13. **Cost guardrails:** Never call paid Veo or Nano Banana APIs without `--confirm-cost` and explicit user confirmation in chat. Dry-run first (`npm run gen:plate`).
14. **Reference-only originality (`reference-only-originality` — 10th AST lint rule):** Enforced by `npm run deck:lint` against `studio-memory/concept-ledger.json`. Never clone retired reference metaphors or repeat identical `spatialTopology` across consecutive slides.

---

## 2A. Motion Rules (weight, speed, follow-through, rest)
`src/core/motion.ts` is the one place motion feel is defined. `const m = useMotion()` gives:
1. **Weight — `m.move(weight, { delay })`** returns `{ p, clamped, speedPx, settled, settleFrames }`. Pick the weight by what the thing *is*, not by taste: `"text"` (words: quick, never overshoots), `"label"` (strips, numerals: snaps and overshoots), `"card"` (medium pieces), `"sheet"` (large paper), `"wall"` (whole-frame curtains: heaviest, no overshoot). In hold/loop mode every move is already at rest.
2. **Speed limit — always pass `travelPx` for a large shape.** `m.move("wall", { delay: 4, travelPx: 858 })` slows itself so the shape never crosses the wall faster than about one screen-width per second (`MAX_TRAVEL_PER_SECOND`). Whole-frame shapes that move fast read as a flash on an LED wall.
3. **Motion blur — `<MotionBlur speedPx={move.speedPx}>`** (`src/core/MotionBlur.tsx`) blurs a layer only while it is fast. The moving layer must be **its own component that calls `useMotion()` / `useTimeline()` itself** (the blur redraws children at instants inside the frame; values computed in the parent do not change). See `Peace20Walls` in `src/bespoke/AdventPeacePartB.tsx`.
4. **Follow-through** — things carried by a moving piece trail it with `drag(speedPx)`; when a piece lands, neighbours give a little with `impulse(m.since(landingFrame), { amplitude })`. Hanging things use `pendulum(...)`, dropped things `dropAndBounce(...)`.
5. **Rest** — multiply ambient motion by `m.rest` so a play-once clip ends on a still picture (it stays 1 in hold/loop mode, where motion must be periodic instead).
6. **Measure it:** `npm run qa:motion` after exporting. Guide values: settles ≤ 1.6 s, peak ≤ 14, hold ≤ 0.6, ending ≤ 0.35.

---

## 3. Fast Sunday Sermon Workflow (End-to-End)
The main weekly path is the custom build above (skill `custom-sermon-build`). The steps below are the plain-kit and tooling reference.

1. **Generate a deck from a pastor's manuscript** (PDF or text with `(slide)` marks or bold lines; writes an editable slide plan to `manuscripts/` and measures every text block):
   ```bash
   npm run deck:from-manuscript -- "path/to/sermon.pdf" --series="Series" --title="Message title" --select
   npm run deck:from-manuscript -- manuscripts/<name>.plan.md --select   # rebuild after editing the plan
   npm run deck:fit                                                      # re-measure the active deck's text at any time
   npm test                                                              # manuscript-reader tests (word-for-word guarantees)
   ```
2. **Add photorealistic 2.5D cinema plates (optional):**
   - Use built-in plates (`plates/bethlehem-lantern.jpg`, `plates/cave-dawn.jpg`, `plates/scholar-desk.jpg`) with `layout: "photorealistic-cinema-plate"`.
   - Or drop new stills / Google Flow Veo `.mp4` loops into `public/plates/inbox/` and run `npm run ingest:plates` (auto-crops to active screen ratio and analyzes center luminance into `public/plates/plates.manifest.json`).
   - Or generate via claimed Google AI Studio monthly credits: `npm run gen:plate -- "<scene>" --name=slug --confirm-cost`.
3. **Validate & Visually QA BEFORE full rendering** (hand-built scenes and layouts; the weekly manuscript path already measures text and makes its own contact sheet, and `export:sunday` runs `deck:lint` for you):
   ```bash
   npm run typecheck
   npm run deck:lint
   npm run qa:deck
   ```
   Inspect the generated contact sheet PNG visually to confirm zero text collisions, zero widow words, and strong contrast.
4. **Render & Export Booth-Ready Sunday Handoff Pack (Cached + Multi-Screen + Intro→Loop):**
   ```bash
   npm run export:sunday:qa -- --out=sunday-date          # Fast visual QA contact sheet (SUNDAY-QA-SHEET.jpg) first!
   npm run export:sunday -- --out=sunday-date             # Cached numbered H.264 MP4s + QA sheet + SUNDAY-CUE-SHEET.html
   npm run export:sunday:introloop -- --out=sunday-date   # ProPresenter 7 Dual-Cue: 01a-Intro (3.5s) -> 01b-HoldLoop (zero blink/freeze!)
   npm run export:sunday -- --screen=led-wall-3x1         # Render active deck natively for any extraScreens target!
   npm run export:sunday:alpha -- --out=sunday-alpha      # ProRes 4444 straight alpha .mov for ProPresenter 7
   npm run render:deck:all                                # Wall + 1080p Livestream Lower-Thirds + 9:16 Social
   ```
5. **V6 Cinematic Micro-Films, 2.5D Depth, Visual Exegesis & Character Bible Utilities:**
   ```bash
   # Generate local $0 2.5D depth maps (.depth.png) for WebGL2 <DepthPlateStage> parallax & GPU rack focus:
   npm run ingest:depth

   # Compile a voiceover (.wav/.mp3 via local faster-whisper) or script (.md) into a NarrativeMicroFilm JSON storyboard:
   npm run film:score -- path/to/voiceover-or-script.md --out=decks/my-microfilm.json

   # Scaffold a locked Character Bible & transparent Nano Banana 3 turnaround rig for <PuppetActor>:
   npm run char:forge -- "Biblical shepherd in woven earth-tone tunic" --name=good-shepherd

   # Turn any intro MP4 (auto-extracts last frame) or PNG graphic into a seamless 30s/60s LED wall loop:
   npm run loop:from-media -- --input path/to/intro.mp4 --preset=christmas --seconds=30 --size=1536x512

   # Extract denoised transparent portrait cutouts + manifest + QA sheet from exported Canva/Keynote slides:
   npm run ingest:cutouts -- --input path/to/slides --out=public/local/cutouts
   ```
6. **V7 Universal Graphic Design, 300-DPI Prepress Print, Carousels, Mockups & Editable Handoffs:**
   ```bash
   # Compile 300-DPI Prepress Poster/Flyer (.png + .pdf with /TrimBox, /BleedBox & 0.125" corner crop marks):
   npm run design:print -- --format=letter --brand=swiss-atelier --archetype=swiss-exhibition

   # Render & slice a 4-card seamless 4:5 panoramic social carousel (1080×1350 PNGs + multi-page LinkedIn PDF):
   npm run design:carousel -- --brand=swiss-atelier

   # 1 Brief -> Complete Synchronized Multi-Surface Campaign Kit (Print PDF + Bento + Thumbnail + Story + Carousel):
   npm run design:campaign -- --brand=linear-tech --headline="Design At Speed"

   # Export layered Figma/Illustrator .svg vectors + native live-editable PowerPoint/Keynote (.pptx):
   npm run design:editable

   # Run Computational Graphic Design Critique (Saliency Balance, Margin Safety, Contrast & Negative Space):
   npm run design:critique
   ```

---

## 4. Key Architecture Map
- `church.config.json` — Active church screen (`screen` + optional `extraScreens`) & branding profile
- `src/core/` — `churchConfig.ts`, `TypeSystem.tsx`, `Typography.tsx`, `DepthPlateStage.tsx`, `PuppetActor.tsx`, `ThreeSceneStage.tsx`, `CinemaCamera.tsx`, `PeriodicMotion.tsx`, `constants.ts`, `SafeBox.tsx`, `AutoFitText.tsx`, `Materials.tsx`, `WebGLStage.tsx`, `CinemaPlateStage.tsx`, `choreography.ts`, `schema.ts`
- `src/layouts/` — 28 first-class layouts + `CinemagraphLoop.tsx` (`DeckRenderer.tsx`, `PhotorealisticCinemaPlateLayout.tsx`, `TitleAndTeachingLayouts.tsx`, `ScriptureAndStoryLayouts.tsx`, `StudyAndOverviewLayouts.tsx`)
- `src/library/stages/` — `VisualExegesisStage.tsx` (`PassageAnnotator`, `SymbolMorph`, `LiturgicalReaderStage`), `SeriesIntroBumper.tsx`, `WorshipLyricPlate.tsx`, `KidsDioramaStage.tsx`
- `src/design/` — `ColorScience.ts` (OKLCH scales + APCA `Lc` contrast auto-healer), `BrandProfiles.ts` (5 universal brand systems), `GridSystem.tsx` (`SwissGrid`, `GridCell`, `RotarySeal`, `EditorialSpecTable`, `BentoCard`), `GraphicShaders.tsx` (Risograph, Halftone, Bayer Dither, Duotone, Fluted Glass, Mesh Gradient), `PosterLayouts.tsx`, `CarouselPanorama.tsx`, `MockupStage.tsx` (3D Hardcover Book, Gallery Frame, Laptop & Stage Mockups)
- `src/templates/` — `NarrativeMicroFilm.tsx` (multi-shot cinematic micro-film engine, demo in `decks/psalm23-microfilm-sample.json`) & `ImpactStoryFilm.tsx` (Vision Sunday / Annual Impact film engine, demo in `decks/vision-impact-sample.json`)
- `src/themes/` — Swappable series theme packs (`advent-2026`, `cinema-hebrews`, `editorial-swiss`, `glass-aurora`, `botanical-woodcut`, `illuminated-codex`)
- `src/complex/` — 10 complex 30-second (`900f`) WebGL2 & procedural storytelling showcase pieces (`X01`–`X10`)
- `src/samples/` — 25 core samples (`S01`–`S25`, all registered in `src/Root.tsx`; rendered clips in `samples/showcase/`) + 3 photorealistic 2.5D plate demos (`P01`–`P03`)
- `local-events/` & `public/local/` — **Gitignored** private workspace for church-specific events, member photos & purchased art packs
- `src/kits/paper-ink/` — shareable series kit (`kit-title`, `kit-statement`, `kit-scripture`, `kit-quote`, `kit-question`, `kit-contrast`, `kit-points`, `kit-blank`); paper drawn in code, OFL typefaces, four colourways
- `scripts/lib/manuscript.mjs`, `scripts/manuscript-reader.mjs`, `scripts/fit-check.mjs`, `scripts/qa-motion.mjs`, `scripts/screen-test.mjs`, `scripts/lib/verify.mjs` — manuscript reader, measured fit check, motion check, screen test pattern, clip verification
- `src/core/motion.ts` (+ `motionMath.ts`, `MotionBlur.tsx`) — the motion library: weighted moves, speed limit, follow-through, rest envelope, pendulum / drop-and-bounce physics, speed-gated motion blur
- `docs/START-HERE.md` (new-church setup + weekly steps), `docs/INSTALL-FOR-PASTORS.md`, `docs/ARCHITECTURE.md`, `docs/GET-THE-EXTRAS.md` (shared copies only), `docs/V5.1-RELEASE-NOTES.md`, `docs/PHOTOREALISTIC-PLATES.md`
- `scripts/doctor.mjs` (`npm run doctor`: setup self-check), `scripts/make-share-copy.mjs` (`npm run share:build`: clean copy for another church), `src/core/staticFiles.ts` (ask whether a `public/` file exists before preloading it), `samples/` (rendered examples)

## 5. Studio Speed & Publishing Helpers
- `npm run studio:sunday` — Switch sidebar to active deck + photo plates only (fastest boot)
- `npm run studio:all` — Show full library including 50-design Anthology & 30s showcase
- `npm run kit:check-licenses` — Audit `public/` for private/church-licensed assets before pushing to public GitHub
- `npm run share:build -- --out="../sermon-studio-share"` — Build and check a clean copy for another church (never share this folder itself)
- **Optional files in `public/`:** a shared copy has no licensed typefaces or artwork. Never preload a `public/` file unconditionally at module level; guard it with `staticFileMayExist()` from `src/core/staticFiles.ts` so an absent file cannot cancel every render.
