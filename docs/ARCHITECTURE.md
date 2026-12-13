# What is inside Sermon Studio

Technical notes for people (and assistants) changing the studio itself. To set the studio up or make weekly slides, read [START-HERE.md](START-HERE.md) instead. `CLAUDE.md` in the main folder is the current rule book; where the two disagree, `CLAUDE.md` wins.

The engine is built on Remotion `4.0.549`. Screen size and safe area always come from `church.config.json`, never from numbers written into a scene. Several of the hand-built pieces listed below use typefaces and artwork that are not part of a shared copy; see [ASSETS-NOT-INCLUDED.md](ASSETS-NOT-INCLUDED.md).

## Architecture Highlights
- **Core Engine (`src/core/`):**
  - `WebGLStage.tsx` — Hardened dynamic-viewport WebGL2 shader host with `uLumaCap` center luminance ceiling, React 18 StrictMode-safe context cleanup, and mathematically periodic seamless loops (`frame 0 === frame N`).
  - `Materials.tsx` — 24k Gold, Hammered Silver, and Hammered Copper `<MetallicFoilText metal="gold" | "silver" | "copper" />`, Tegaki live calligraphy, 220-pt torn deckle paper, and `@remotion/paths` self-drawing sparks.
  - `choreography.ts` — 4-beat declarative Motion Grammar (`reverent`, `editorial`, `kinetic`, `tactile`) obeying the Pulpit Motion Budget (0–3.2s reveal → serene seamless hold).
  - `schema.ts` — Zod Studio schemas including first-class `"motif-hero"`, `"greek-hebrew-word-study"`, `"book-chapter-overview"`, and `"photorealistic-cinema-plate"` layouts.
  - `CinemaPlateStage.tsx` — **Photorealistic 2.5D Cinema Plate Engine** (`docs/PHOTOREALISTIC-PLATES.md`): animates ultra-realistic wing-framed stills (`public/plates/`) with slow cinema dolly push, organic `@remotion/noise` candlelight flicker, live WebGL2 volumetric god rays, depth-layered dust motes, and automatic center legibility cushions. Ships with 3 flagship starter plates (`bethlehem-lantern`, `cave-dawn`, `scholar-desk`), drop-folder ingest (`npm run ingest:plates` for stills & 8s Google Flow Veo loops), and a cost-guarded Nano Banana generator (`npm run gen:plate`).
- **Foundry & Biblical Typography (`public/fonts/`, `src/library/tokens/foundryFonts.ts`):**
  - 14 local commercial-safe Fontshare variable upright + true italic `.woff2` fonts (`Boska`, `Zodiak`, `Satoshi`, `Switzer`, `Erode`, `Gambetta`, `Cabinet Grotesk`, `Clash Display`) + `Gentium Plus` (polytonic Greek) & `Frank Ruhl Libre` (RTL Hebrew with HarfBuzz NFC & `<bdi dir="rtl">`).
- **12 Static-Registered Hero Motifs (`src/library/motifs/`):**
  - Signature 4: `cosmic-spark`, `neural-pathways`, `biblical-map`, `foundry-word-whisper`.
  - Biblical 6: `torn-veil-light`, `water-caustics-anchor`, `living-vine-branches`, `architectural-blueprint`, `stained-glass-refraction`, `constellation-promise`.
  - Audio & Data 2: `soundwave-voice` (`@remotion/media-utils`), `vision-charts` (`d3-scale` + `d3-shape` deterministic SVG).
- **Stages & Reels (`src/library/stages/`, `src/reels/`):**
  - `SeriesIntroBumper` (15s `<TransitionSeries>` multi-scene bumper + golden light-leak overlays + sibling `@remotion/media` `<Audio>`).
  - `WorshipLyricPlate` (3 textless seamless loops capped at `<= 20%` center luminance for ProPresenter lyrics).
  - `KidsDioramaStage` (12fps tactile cut-paper diorama for Family/Kids Sundays).
  - `VerticalReel` (`1080×1920` editorial `Satoshi`/`Boska` `LuminanceWave` captions synced to local Apple Silicon `mlx-whisper` via `npm run reel:transcribe`).
- **Church Ops MCP & Closed Learning Loop (`mcp/sermon-studio-mcp/`, `scripts/debrief.mjs`):**
  - 7-tool local MCP server (`fetch_esv_passage`, `verify_esv_verbatim`, `search_visual_registry`, `extract_palette`, `render_preview_frame`, `run_qa_contact_sheet`, `pco_fetch_upcoming_sunday` via Planning Center Services v2).
  - `npm run studio:debrief` — Post-Sunday 60s CLI with cold-start dampened EMA, candidate-constraint guardrail, winner promotion to `Proven Winners`, and atomic JSON writes with `--rollback`.
- **Stage 1 Offline Blender Cycles Metal Forge (`forge/`):**
  - `verify_metal.py` + 6 seamless 30s Cycles Metal plate scripts (`cathedral_dust_gold.py` with full-range `-color_range pc` black for additive `screen`, `obsidian_silk_waves.py`, `candlelit_stone.py`, `deep_nebula.py`, `cathedral_rays.py`, `neural_brain_cycles.py`) + optional `forge/blender-mcp.json`.

## Essential Commands
```bash
npm run studio:fresh                                      # Launch Remotion Studio with Zod controls
npm run catalog:serve                                     # Open Visual Library, Font Pairing Sandbox & Proven Winners
npm run catalog:build                                     # Rebuild registry.generated.ts, registry.json & catalog/index.html
npm run typecheck                                         # 0 TypeScript errors gate
npm run deck:lint                                         # taste.json hard-constraint AST & deck linter
npm run studio:debrief                                    # Post-Sunday 60s learning debrief (--dry-run | --rollback)
npm run reel:transcribe -- clip.mp4 --slug=sunday-clip    # Local MLX-Whisper 48kHz WAV + Caption[] JSON
npm run ingest:plates                                     # Process public/plates/inbox/ stills (2200×810) & Veo loops (30s)
npm run gen:plate -- "scene prompt" --name=slug           # Cost-guarded Nano Banana plate generator (dry-run by default)
npm run render:photo                                      # Render photorealistic 2.5D showcase plates (P01–P03)
npm run qa:complex && npm run render:complex              # QA + render 10 complex 30s showcase pieces (X01–X10)
node scripts/qa-deck.mjs --prefix=W2-                     # 2-frame Visual QA Contact Sheet (f36 + f180)
node scripts/qa-deck.mjs --prefix=WORSHIP- --mode=ambient-loop # Sharp MAE seamless loop verifier
node scripts/render-deck.mjs --prefix=PEACE- --out=peace-w2 --targets=wall,livestream,social
```
