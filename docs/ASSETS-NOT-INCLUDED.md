# Artwork and typefaces that are not in this copy

The weekly path (manuscript → Paper & Ink slides) needs **none** of these: that kit draws its paper in code and its typefaces arrive with `npm install`.

The hand-built showcase scenes (`src/anthology/`, `src/samples/`, `src/complex/`, `src/library/`, `src/bespoke/`) were made for one church and use typefaces, photos, video and textures that may not be passed on. Those files were left out. A scene that looks for a missing file either falls back to a plain typeface or stops with a "could not load" message naming the file.

To use one of those scenes, put your own file at the path it expects (below), inside `public/`. Keep anything you bought, and anything showing people, in `public/local/` — that folder is never committed.

## Typefaces (free, but each church downloads its own copy)

These come from Fontshare (fontshare.com). The licence lets you use them free; it does not let anyone hand the files on. Download each family, and save the variable `.woff2` files under `public/fonts/` with exactly these names. Without them the scenes that ask for them use a fallback typeface.

| File to add | Used by |
| --- | --- |
| `public/fonts/Boska-Variable.woff2` | `src/library/tokens/foundryFonts.ts` (loaded for the showcase scenes) |
| `public/fonts/Boska-VariableItalic.woff2` | `src/library/tokens/foundryFonts.ts` (loaded for the showcase scenes) |
| `public/fonts/CabinetGrotesk-Variable.woff2` | `src/library/tokens/foundryFonts.ts` (loaded for the showcase scenes) |
| `public/fonts/ClashDisplay-Variable.woff2` | `src/library/tokens/foundryFonts.ts` (loaded for the showcase scenes) |
| `public/fonts/Erode-Variable.woff2` | `src/library/tokens/foundryFonts.ts` (loaded for the showcase scenes) |
| `public/fonts/Erode-VariableItalic.woff2` | `src/library/tokens/foundryFonts.ts` (loaded for the showcase scenes) |
| `public/fonts/Gambetta-Variable.woff2` | `src/library/tokens/foundryFonts.ts` (loaded for the showcase scenes) |
| `public/fonts/Gambetta-VariableItalic.woff2` | `src/library/tokens/foundryFonts.ts` (loaded for the showcase scenes) |
| `public/fonts/Satoshi-Variable.woff2` | `src/library/tokens/foundryFonts.ts` (loaded for the showcase scenes) |
| `public/fonts/Satoshi-VariableItalic.woff2` | `src/library/tokens/foundryFonts.ts` (loaded for the showcase scenes) |
| `public/fonts/Switzer-Variable.woff2` | `src/library/tokens/foundryFonts.ts` (loaded for the showcase scenes) |
| `public/fonts/Switzer-VariableItalic.woff2` | `src/library/tokens/foundryFonts.ts` (loaded for the showcase scenes) |
| `public/fonts/Zodiak-Variable.woff2` | `src/library/tokens/foundryFonts.ts` (loaded for the showcase scenes) |
| `public/fonts/Zodiak-VariableItalic.woff2` | `src/library/tokens/foundryFonts.ts` (loaded for the showcase scenes) |

## Photos, video and textures

| File the code looks for | What it was | Used by |
| --- | --- | --- |
| `public/media/advent-cream.jpg` | Church's own Advent artwork (not purchased; confirmed by the owner 2026-12-13) | `src/complex/ComplexA.tsx`, `src/complex/ComplexB.tsx`, `src/core/AdventBackdrop.tsx`, `src/core/Materials.tsx`, `src/library/motifs/biblical-map/index.tsx`, `src/samples/StudioSamplesA.tsx`, `src/samples/StudioSamplesB.tsx`, `src/themes/index.tsx` |
| `public/media/advent-orange.jpg` | Church's own Advent artwork (not purchased; confirmed by the owner 2026-12-13) | `src/core/AdventBackdrop.tsx`, `src/core/Materials.tsx` |
| `public/media/cleft-of-rock.mp4` | AI-generated video (Google) | `src/samples/StudioSamplesA.tsx`, `src/themes/index.tsx` |
| `public/media/hand-light.jpg` | unknown | `src/layouts/ScriptureAndStoryLayouts.tsx`, `src/samples/StudioSamplesB.tsx` |
| `public/media/pexels-flame.mp4` | Pexels | `src/layouts/ScriptureAndStoryLayouts.tsx`, `src/samples/StudioSamplesB.tsx` |
| `public/media/pexels-parchment.jpg` | Pexels | — |
| `public/media/sinai.mp4` | unknown | — |
| `public/media/storm-sinai.mp4` | AI-generated video (Google) | — |
| `public/media/story-qr.png` | Church-specific QR code | — |
| `public/media/wr-ruins.jpg` | unknown | — |
| `public/plates/bethlehem-lantern.depth.png` | AI-generated plate (per project docs); depth map companion of bethlehem-lantern.jpg | — |
| `public/plates/bethlehem-lantern.jpg` | AI-generated plate (per project docs) | `src/Root.tsx`, `src/design/MockupStage.tsx`, `src/design/PosterLayouts.tsx`, `src/layouts/CinemagraphLoop.tsx`, `src/layouts/PhotorealisticCinemaPlateLayout.tsx`, `src/samples/AdventTypeVariations.tsx`, `src/samples/PhotorealisticSamples.tsx`, `src/templates/NarrativeMicroFilm.tsx` |
| `public/plates/cave-dawn.depth.png` | AI-generated plate (per project docs); depth map companion of cave-dawn.jpg | — |
| `public/plates/cave-dawn.jpg` | AI-generated plate (per project docs) | `src/Root.tsx`, `src/samples/PhotorealisticSamples.tsx` |
| `public/plates/scholar-desk.depth.png` | AI-generated plate (per project docs); depth map companion of scholar-desk.jpg | — |
| `public/plates/scholar-desk.jpg` | AI-generated plate (per project docs) | `src/design/CarouselPanorama.tsx`, `src/samples/PhotorealisticSamples.tsx` |
| `public/textures/botanical-wings.jpg` | unknown | `src/samples/StudioSamplesB.tsx`, `src/themes/index.tsx` |
| `public/textures/copper-foil.jpg` | unknown | `src/anthology/world06-cartography/CartographyB.tsx`, `src/core/Materials.tsx` |
| `public/textures/gold-foil.jpg` | unknown | `src/anthology/world06-cartography/CartographyB.tsx`, `src/core/Materials.tsx` |
| `public/textures/silver-foil.jpg` | unknown | `src/anthology/world06-cartography/CartographyB.tsx`, `src/core/Materials.tsx` |

## Private artwork (`public/local/`)

These scenes were built around the original church's own series artwork. Supply your own image or audio at the same path, or change the path in the scene.

| File the code looks for | Used by |
| --- | --- |
| `public/local/advent-hope/advent-alt-2.jpg` | `src/library/stages/AdventHopeTheme.tsx`, `src/library/stages/AdventHopeWorshipBackgrounds.tsx`, `src/samples/AdventHopeVariations.tsx` |
| `public/local/advent-hope/advent-bumper-score-90s.mp3` | `src/bespoke/AdventSeriesBumper90s.tsx` |
| `public/local/advent-hope/advent-title-1.jpg` | `src/bespoke/AdventSeriesBumper90s.tsx` |
| `public/local/advent-hope/advent-title-3.jpg` | `src/bespoke/AdventSeriesBumper90s.tsx`, `src/library/stages/AdventHopeTheme.tsx`, `src/library/stages/AdventHopeWorshipBackgrounds.tsx` |
| `public/local/advent-hope/christ-title-1.jpg` | `src/bespoke/AdventSeriesBumper90s.tsx` |
| `public/local/advent-hope/hope-title-1.jpg` | `src/bespoke/AdventSeriesBumper90s.tsx` |
| `public/local/advent-hope/joy-title-1.jpg` | `src/bespoke/AdventSeriesBumper90s.tsx` |
| `public/local/advent-hope/love-title-1.jpg` | `src/bespoke/AdventSeriesBumper90s.tsx` |
| `public/local/advent-hope/peace-title-1.jpg` | `src/bespoke/AdventPeacePartA.tsx`, `src/bespoke/AdventSeriesBumper90s.tsx` |
| `public/local/advent-type/foil-crinkled-gold.jpg` | `src/library/stages/AdventTypeStage.tsx` |
| `public/local/advent-type/hymnal-charcoal.jpg` | `src/library/stages/AdventTypeStage.tsx` |
| `public/local/advent-type/hymnal-crimson.jpg` | `src/library/stages/AdventTypeStage.tsx` |
| `public/local/advent-type/paper-charcoal.jpg` | `src/library/stages/AdventTypeStage.tsx` |
| `public/local/advent-type/paper-cream.jpg` | `src/library/stages/AdventTypeStage.tsx`, `src/samples/AdventTypeVariations.tsx` |
| `public/local/advent-type/paper-crimson.jpg` | `src/library/stages/AdventTypeStage.tsx`, `src/samples/AdventTypeVariations.tsx` |
| `public/local/advent-type/paper-teal.jpg` | `src/library/stages/AdventTypeStage.tsx`, `src/samples/AdventTypeVariations.tsx` |
| `public/local/characters/david/torso.png` | `src/core/PuppetActor.tsx` |

`npm run doctor` counts how many of the listed files are present.
