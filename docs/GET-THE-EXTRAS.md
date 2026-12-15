# Get the extras: typefaces, textures, video, plates and tools

**For the AI assistant setting up a shared copy of Sermon Studio.** A shared copy leaves out every file that may not be passed on: some typefaces, textures, photos, video clips and photographic backgrounds, plus the original church's own series artwork. This guide gets each one from its official source, or tells you how to make a good replacement, so this church can reach the same quality as the original studio.

New custom sets (`.claude/skills/custom-sermon-build`) and the plain kit need none of these. They matter for the showcase scenes in `src/samples/`, `src/anthology/` and `src/complex/`, for gold-foil lettering, for the 2.5D photographic plates, and for the Advent example's paper look. Do this once, after the install check (`docs/START-HERE.md` section 1) and before the first custom build.

## Rules for this job

1. **Ask before every download.** Tell the person what you want to download, from where, and roughly how big it is, and wait for a yes. One yes can cover a batch you listed in full (for example "the eight Fontshare families, about 20 MB in total").
2. **Official sources only:** fontshare.com for the typefaces; Pexels, Unsplash, Wikimedia Commons or the person's own photos and video for images. Never take files from a site that rehosts paid assets.
3. **Keep each licence.** Fontshare, Pexels and Unsplash allow use in the church's videos but not passing the files on to others. Nothing you download here is ever committed to git or shared: `public/fonts/` and the media folders are not part of what this church would pass on. Anything bought, or showing people, goes in `public/local/`, which git ignores.
4. **Nothing that costs money without a clear yes.** AI image or video generation is optional and always paid.
5. **Put every file in place with `npm run extras:place`.** It uses the exact name and format the studio expects, and never downloads anything itself.

## 1. See what is missing

```bash
npm run extras:check
```

It lists every extra as ✓ or ✗, with a description of each missing file and what to search for. `npm run extras:check -- --json` gives the same list for you to read.

## 2. Typefaces (Fontshare, free)

Eight families from the Indian Type Foundry's Fontshare. They are free for personal and commercial use, but each person downloads their own copy. The studio uses the variable `.woff2` web files.

| Family | Download (zip) | Files the studio needs |
|---|---|---|
| Boska | https://api.fontshare.com/v2/fonts/download/boska | `Boska-Variable.woff2`, `Boska-VariableItalic.woff2` |
| Zodiak | https://api.fontshare.com/v2/fonts/download/zodiak | `Zodiak-Variable.woff2`, `Zodiak-VariableItalic.woff2` |
| Satoshi | https://api.fontshare.com/v2/fonts/download/satoshi | `Satoshi-Variable.woff2`, `Satoshi-VariableItalic.woff2` |
| Switzer | https://api.fontshare.com/v2/fonts/download/switzer | `Switzer-Variable.woff2`, `Switzer-VariableItalic.woff2` |
| Erode | https://api.fontshare.com/v2/fonts/download/erode | `Erode-Variable.woff2`, `Erode-VariableItalic.woff2` |
| Gambetta | https://api.fontshare.com/v2/fonts/download/gambetta | `Gambetta-Variable.woff2`, `Gambetta-VariableItalic.woff2` |
| Clash Display | https://www.fontshare.com/fonts/clash-display (see note) | `ClashDisplay-Variable.woff2` |
| Cabinet Grotesk | https://www.fontshare.com/fonts/cabinet-grotesk (see note) | `CabinetGrotesk-Variable.woff2` |

The first six links download a zip (1.5–3 MB each) named like `Satoshi_Complete.zip`. **Note:** when this guide was written (December 2026), the same link for Clash Display and Cabinet Grotesk returned a nearly empty file of about 100 bytes. For those two, ask the person to click **Download family** on the family's page in a browser, and save the zip to the same folder. If a download is under 10 KB, it is not the font.

After the person agrees, download the zips into one new, empty folder outside the studio (for example `~/Downloads/fontshare`), unzip each one there, then:

```bash
npm run extras:place -- --from="$HOME/Downloads/fontshare"
```

It searches the unzipped folders for the exact file names above and copies them into `public/fonts/`. Run `npm run extras:check` again; every family should show ✓. Without these files the showcase scenes fall back to a similar typeface rather than failing.

## 3. Textures, photos and video

**Already included:** ten free CC0 textures from ambientCG in `public/textures/cc0/`: white, kraft and brown paper; light and aged plaster; concrete; rust linen; grey marble; travertine; and a mossy stone wall. They are public domain and need nothing further.

The files below were the original church's own photographs, stock files, or AI-generated clips, so they cannot be copied. Replace each one with a free stock file, the church's own photo or footage, or something you make. `npm run extras:check` prints what each should look like.

| File | What it should be | Used by | Where to look |
|---|---|---|---|
| `textures/gold-foil.jpg` | crinkled gold leaf filling the frame, 1344×756 or larger, even light | gold-foil lettering, map scenes | Pexels/Unsplash "gold foil texture" |
| `textures/silver-foil.jpg` | crinkled silver leaf, same size | silver-foil lettering | "silver foil texture" |
| `textures/copper-foil.jpg` | hammered copper leaf, warm rose-orange, same size | copper-foil lettering | "copper foil texture" |
| `textures/botanical-wings.jpg` | cream paper, engraved olive and wheat branches in both side wings, empty centre | S12, botanical theme | compose public-domain engravings (Old Book Illustrations, Biodiversity Heritage Library, Wikimedia Commons) at the edges of a cream paper texture |
| `media/advent-cream.jpg` | warm cream paper with faint fibres, 1440×1080 or larger | Advent samples S01–S06, S08, S12 | "cream paper texture", or scan real paper |
| `media/advent-orange.jpg` | burnt-orange paper (around `#d9461a`), same size | Advent samples S01–S06 | "orange paper texture", or tint a neutral paper |
| `media/hand-light.jpg` | a hand holding a glowing lamp, warm bokeh, landscape, 2400×1600 or larger | S13, photo story layout | "hand holding light"; avoid recognisable faces without permission |
| `media/pexels-flame.mp4` | flames on **pure black**, 1920×1080, 10–20 s | S14, scripture-and-story layouts | Pexels videos "fire on black background" |
| `media/cleft-of-rock.mp4` | slow push through a red sandstone slot canyon toward light, 720p or larger, about 8 s | S07, cinema theme | Pexels videos "slot canyon" |
| `media/pexels-parchment.jpg`, `media/sinai.mp4`, `media/storm-sinai.mp4`, `media/wr-ruins.jpg` | see `extras:check` | not used by any scene at the moment | optional; skip unless a new scene needs them |

When you choose a file, tell the person its page address and licence, download it after they agree, then put it in place under the exact name:

```bash
npm run extras:place -- --file="$HOME/Downloads/gold-leaf.jpeg" --as=textures/gold-foil.jpg
```

Images are converted to the right format automatically. Videos must be MP4; H.264 is safest.

**To make one instead:** foil and paper textures can be photographed under even, soft light, and a flame on black can be filmed in a dark room. The Blender bake (section 5) also makes atmospheric backgrounds.

## 4. Photographic plates (2.5D backgrounds)

Three wide stills give the "photorealistic cinema plate" scenes their depth: `plates/bethlehem-lantern.jpg`, `plates/cave-dawn.jpg` and `plates/scholar-desk.jpg`. They were AI-generated for the original church. `npm run extras:check` describes each one: dark or empty in the centre for text, with the interesting detail in the side wings.

1. Find or make a wide still for each (free stock, the church's own photography, or paid AI generation with `npm run gen:plate -- "<scene>" --name=<name>` only after the person agrees to the cost).
2. Put the stills in `public/plates/inbox/` with the names above, then:

```bash
npm run ingest:plates
```

```bash
npm run ingest:depth
```

`ingest:plates` crops each still to this church's screen and records its brightness. `ingest:depth` makes the `.depth.png` map that gives the parallax. It works with no extra download. For finer depth maps it can use the optional Depth Anything V2 Small model (Apache-2.0) saved as `~/.cache/sermon-studio/depth_anything_v2_vits.onnx`, together with Python's `onnxruntime`. The ONNX export is published through https://github.com/fabio-sim/Depth-Anything-ONNX (releases). Ask before downloading it: it is about 100 MB. The original studio's depth maps were made without it.

## 5. Blender plates (optional, free)

`forge/blender/` renders 30-second seamless background loops entirely from code; they need no outside files. `npm run forge:list` shows the loop effects (window light, embers, water light) and the older plate scripts. Blender is free and open source: https://www.blender.org/download/ (on a Mac you can also use `brew install --cask blender`; ask first). Then follow `forge/README.md`: verify the GPU, then bake.

The scripts are set up for Apple Silicon Macs (Cycles on Metal). On Windows or Linux with an NVIDIA card, change `prefs.compute_device_type = "METAL"` (and the `dev.type == "METAL"` check below it) to `"OPTIX"` or `"CUDA"` in each script. A bake takes from several minutes to an hour per plate.

The six **showcase films** (`public/showcase/blender/`, folder `00D-Showcase-Blender-Films`) are already included, so the showcase works without Blender. You only need Blender to change one: edit its scene in `blender-showcase/` and run `npm run showcase:blender -- --only=<scene>`. Four are EEVEE (about 10–20 minutes per film on an M2 Max). Restored (`b2_restored`) and Creation (`b6_creation`) render in Cycles with scanned materials and photographed skies from Poly Haven (CC0); fetch those once with `npm run showcase:assets` (about 110 MB, kept out of git). Restored takes about 80 minutes; Creation is 30 seconds long and takes about 3 hours 40 minutes, so run it overnight. Any GPU that runs Blender 4.2+ works, no settings to change.

## 6. The original church's own artwork

`npm run extras:check` also lists files under `public/local/`: the original church's series paper photographs, series key art, a music score and a character rig part. **These cannot be downloaded.** The Advent example and some Advent-themed samples look for them; without them, the paper shows as a flat colour. To use those scenes with this church's own look, put your own artwork at the same paths (keep it in `public/local/`), or build a new series theme (see `.claude/skills/studio-toolbox`).

## 7. Tools for optional features

Install only what this church will use, and ask first.

| Tool | Adds | Get it |
|---|---|---|
| poppler | reads PDF manuscripts directly, including bold lines | Mac: `brew install poppler` |
| Remotion's agent skills | expert guidance for writing animation code | `npx remotion skills add` |
| Blender | the plate bake (section 5) | blender.org |
| Python 3 with `onnxruntime` | better depth maps (section 4) | `pip install onnxruntime` |
| `uv` (runs `mlx-whisper` and the local image tools) | captions for vertical reels (`npm run reel:transcribe`), section 7B; Apple Silicon only | https://docs.astral.sh/uv/ |
| Python 3 with `faster-whisper` | timing a micro-film to a voiceover (`npm run film:score`) | `pip install faster-whisper` |
| A Google AI Studio key in `.env.local` | AI-generated plates and character sheets (`gen:plate`, `char:forge`); **paid per image**, off by default | aistudio.google.com |

## 7B. Local image tools (optional, free, Apple Silicon Mac)

These make pictures on the church's own computer: no account, no per-image cost, nothing sent anywhere. Ask before installing, and say the sizes.

| Tool | Adds | Install | Size |
|---|---|---|---|
| mflux (MIT) | `npm run image:make`: pictures from a description, with FLUX.2 klein 4B or Z-Image Turbo (both Apache-2.0) | `uv tool install mflux` (needs `uv`, below); the model downloads on the first `image:make` | 16 GB for FLUX.2 klein (the default, about 26 s a picture); Z-Image Turbo is optional and larger, 33 GB (about 85 s a picture) |
| Depth Anything V2 Small (Apache-2.0) | `npm run image:depth`: depth maps for 2.5D plates (also used by `npm run ingest:depth`) | the command below | 99 MB |
| Real-ESRGAN (BSD-3-Clause) | `npm run image:upscale`: sharper, larger copies | the commands below | 52 MB |
| macOS Vision (built in) | `npm run image:cutout` and `npm run qa:read` | nothing to install | — |
| RIFE (MIT) | `npm run video:smooth`: smooth slow motion and higher frame rates for filmed footage | the commands below | 35 MB kept (436 MB download) |
| EA's IRIS (BSD-3-Clause) | `npm run qa:iris`: second opinion on flashing, red flashes and harmful striped patterns | built from source (below); needs `cmake ninja nasm automake` from Homebrew | about 5 GB while building, under 600 MB after (the build caches in `vcpkg/buildtrees`, `packages` and `downloads` can be deleted) |

```bash
mkdir -p ~/.cache/sermon-studio && curl -L -o ~/.cache/sermon-studio/depth_anything_v2_vits.onnx https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model.onnx
```

```bash
mkdir -p ~/.local/share/sermon-studio && cd ~/.local/share/sermon-studio && curl -L -o realesrgan.zip https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesrgan-ncnn-vulkan-20220424-macos.zip && unzip -o realesrgan.zip -d realesrgan && chmod +x realesrgan/realesrgan-ncnn-vulkan && rm realesrgan.zip
```

```bash
mkdir -p ~/.local/share/sermon-studio/rife && cd ~/.local/share/sermon-studio && curl -L -o rife.zip https://github.com/nihui/rife-ncnn-vulkan/releases/download/20221029/rife-ncnn-vulkan-20221029-macos.zip && unzip -o -j rife.zip "rife-ncnn-vulkan-20221029-macos/rife-ncnn-vulkan" -d rife && unzip -o rife.zip "rife-ncnn-vulkan-20221029-macos/rife-v4.6/*" && mv rife-ncnn-vulkan-20221029-macos/rife-v4.6 rife/ && rm -rf rife.zip rife-ncnn-vulkan-20221029-macos && chmod +x rife/rife-ncnn-vulkan
```

IRIS (the build compiles OpenCV and FFmpeg once, which takes a while):

```bash
brew install cmake ninja nasm automake
```

```bash
mkdir -p ~/.local/share/sermon-studio && cd ~/.local/share/sermon-studio && git clone https://github.com/microsoft/vcpkg.git && ./vcpkg/bootstrap-vcpkg.sh -disableMetrics && git clone https://github.com/electronicarts/IRIS.git iris
```

```bash
cd ~/.local/share/sermon-studio/iris && VCPKG_ROOT=~/.local/share/sermon-studio/vcpkg cmake --preset macos-release -DBUILD_EXAMPLE_APP=ON -DBUILD_TESTS=OFF && cmake --build --preset macos-release
```

On Windows or Linux, EA's IRIS release page has a ready-made app: unzip it and set `IRIS_APP` to the path of `IrisApp`. RIFE has Windows and Linux builds on its release page too. `image:make` and `image:cutout` are not available there. Real-ESRGAN has builds for both on the same release page; put the program in the same folder.

## 8. Check the result

```bash
npm run extras:check
```

```bash
npm run doctor
```

Then show the full library (a fresh copy starts in the faster weekly view, which hides the showcase scenes; `npm run studio:sunday` switches back):

```bash
npm run studio:all
```

Render one showcase scene that uses each kind of extra, and compare it with its clip in `samples/showcase/`. For example S07 (video), S12 (botanical texture), S13 (photo), S14 (flame) and P01 (plate with depth):

```bash
npx remotion still src/index.ts S12-Woodcut-Botanical-Statement out/check-s12.png --frame=285
```

Tell the person which extras are in place, which were replaced with their own or stock files (with each source and licence), and which were skipped.
