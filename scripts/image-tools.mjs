#!/usr/bin/env node
/**
 * Local image tools: free, on this computer, no per-image cost, nothing sent anywhere.
 *
 *   npm run image:make    -- --prompt="…" [--model=klein|zimage] [--size=wall|wide|square|portrait|<W>x<H>] [--seed=7] [--name=fold]
 *   npm run image:cutout  -- <image>              subject on a transparent background (<name>.cutout.png)
 *   npm run image:depth   -- <image>              depth map for <DepthPlateStage> (<name>.depth.png, white = near)
 *   npm run image:upscale -- <image> [--scale=4]  sharper, larger copy (<name>@<scale>x.png)
 *
 * What each uses (see docs/GET-THE-EXTRAS.md, "Local image tools", to install; ask first):
 *   make     mflux (MIT) with FLUX.2 klein 4B (default; 16 GB, ~26 s a picture on an M2 Max) or Z-Image Turbo
 *            (33 GB, ~85 s), both Apache-2.0; the first run downloads the model
 *   cutout   macOS Vision subject lifting (built in)
 *   depth    Depth Anything V2 Small (Apache-2.0) via onnxruntime, at ~/.cache/sermon-studio/depth_anything_v2_vits.onnx
 *   upscale  Real-ESRGAN ncnn (BSD-3-Clause) at ~/.local/share/sermon-studio/realesrgan/
 *
 * image:make writes to public/generated/<deck>/ with a .json beside each picture (prompt, model,
 * seed), so it can be made again exactly. Generated pictures are this church's own and are not
 * listed for share copies. Never ask a model for words: words come from the slide plan.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import sharp from "sharp";
import { STUDIO_ROOT, getActiveDeckInfo, resolveBin } from "./lib/active-deck.mjs";
import { macTool, macToolsAvailable } from "./lib/mac-tools.mjs";

const [command, ...rest] = process.argv.slice(2);
const flag = (name) => rest.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const positional = rest.find((a) => !a.startsWith("--"));
const fail = (m) => {
  console.error(`\n✗ ${m}\n`);
  process.exit(1);
};
const rel = (p) => path.relative(STUDIO_ROOT, p);
const HOME = os.homedir();
const DEPTH_MODEL = path.join(HOME, ".cache/sermon-studio/depth_anything_v2_vits.onnx");
const ESRGAN = path.join(HOME, ".local/share/sermon-studio/realesrgan");

const MODELS = {
  klein: { bin: "mflux-generate-flux2", args: ["--model", "flux2-klein-4b"], steps: 4, name: "FLUX.2 klein 4B", license: "Apache-2.0" },
  zimage: { bin: "mflux-generate-z-image-turbo", args: [], steps: 9, name: "Z-Image Turbo", license: "Apache-2.0" },
};
// Sizes are multiples of 16, as the models need. "wall" is a little larger than 1900 × 700, for cover-fit.
const SIZES = { wall: [1920, 704], wide: [1920, 1088], square: [1280, 1280], portrait: [1088, 1360] };

const findBin = (name) => {
  for (const dir of [path.join(HOME, ".local/bin"), ...(process.env.PATH ?? "").split(path.delimiter)]) {
    const candidate = path.join(dir, name);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
};
const inputImage = () => {
  if (!positional) fail("Name the image, for example:  npm run image:depth -- public/generated/my-deck/fold-7.png");
  const abs = path.resolve(positional);
  if (!fs.existsSync(abs)) fail(`No image at ${positional}`);
  return abs;
};
const sibling = (abs, suffix) => abs.replace(/\.(png|jpe?g|webp)$/i, "") + suffix;

if (command === "make") {
  const prompt = flag("prompt")?.trim();
  if (!prompt) fail('Describe the picture:  npm run image:make -- --prompt="a dry-stone sheepfold at dawn, no people, no text"');
  const model = MODELS[flag("model") ?? "klein"];
  if (!model) fail(`Models: ${Object.keys(MODELS).join(", ")}`);
  const bin = findBin(model.bin);
  if (!bin) fail(`mflux is not installed. It is free (MIT): see docs/GET-THE-EXTRAS.md, "Local image tools" (ask the person first).`);
  const sizeArg = flag("size") ?? "wall";
  const custom = sizeArg.match(/^(\d+)x(\d+)$/);
  const [width, height] = custom ? [Number(custom[1]), Number(custom[2])].map((n) => Math.round(n / 16) * 16) : SIZES[sizeArg] ?? fail(`Sizes: ${Object.keys(SIZES).join(", ")} or <W>x<H>`);
  const seed = Number(flag("seed") ?? 7);
  const steps = Number(flag("steps") ?? model.steps);
  const deckId = getActiveDeckInfo().deckId;
  const name = (flag("name") ?? prompt.split(/[,.]/)[0]).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "image";
  const outDir = path.join(STUDIO_ROOT, "public/generated", deckId);
  fs.mkdirSync(outDir, { recursive: true });
  const out = path.join(outDir, `${name}-${seed}.png`);
  console.log(`Making ${rel(out)} with ${model.name} (${width}×${height}, seed ${seed}, ${steps} steps)…`);
  const t0 = Date.now();
  const res = spawnSync(bin, [...model.args, "--prompt", prompt, "--width", String(width), "--height", String(height), "--seed", String(seed), "--steps", String(steps), "--output", out], { stdio: ["ignore", "inherit", "inherit"] });
  if (res.status !== 0 || !fs.existsSync(out)) fail("The model did not finish. The first run downloads it (several GB); check the internet connection and disk space.");
  fs.writeFileSync(`${out.replace(/\.png$/, "")}.json`, `${JSON.stringify({ prompt, model: model.name, license: model.license, seed, steps, width, height, made: new Date().toISOString(), tool: "mflux" }, null, 2)}\n`);
  console.log(`\n✓ ${rel(out)}  (${((Date.now() - t0) / 1000).toFixed(0)} s)  — show it to the pastor before it goes in a scene.\n`);
  process.exit(0);
}

if (command === "cutout") {
  if (!macToolsAvailable()) fail("Cutouts use macOS's built-in subject lifting; on other systems use an image editor.");
  const abs = inputImage();
  const out = sibling(abs, ".cutout.png");
  const res = spawnSync(macTool("vision-cutout"), [abs, out], { encoding: "utf8" });
  if (res.status === 3) fail("No clear subject found in that picture (cutouts need a distinct foreground).");
  if (res.status !== 0) fail(`Cutout failed: ${(res.stderr ?? "").trim()}`);
  console.log(`\n✓ ${rel(out)}\n`);
  process.exit(0);
}

if (command === "depth") {
  const abs = inputImage();
  if (!fs.existsSync(DEPTH_MODEL)) fail("The depth model is not installed: see docs/GET-THE-EXTRAS.md, \"Local image tools\". (npm run ingest:depth makes a rougher map without it.)");
  const out = sibling(abs, ".depth.png");
  const py = `
import sys, numpy as np, onnxruntime as ort
from PIL import Image
im = Image.open(sys.argv[1]).convert("RGB")
w0, h0 = im.size
scale = 518 / min(w0, h0)
w, h = max(14, round(w0 * scale / 14) * 14), max(14, round(h0 * scale / 14) * 14)
x = np.asarray(im.resize((w, h), Image.BICUBIC), dtype=np.float32) / 255.0
x = ((x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]).transpose(2, 0, 1)[None].astype(np.float32)
s = ort.InferenceSession(sys.argv[2], providers=["CPUExecutionProvider"])
d = s.run(None, {s.get_inputs()[0].name: x})[0].squeeze()
d = (d - d.min()) / max(1e-6, d.max() - d.min())
Image.fromarray((d * 255).astype(np.uint8)).resize((w0, h0), Image.BICUBIC).save(sys.argv[3])
`;
  // uv runs it in its own small environment (onnxruntime, numpy, pillow), whatever Python is installed.
  const uv = findBin("uv");
  const [cmd, args] = uv
    ? [uv, ["run", "--quiet", "--no-project", "--with", "onnxruntime", "--with", "numpy", "--with", "pillow", "python", "-c", py, abs, DEPTH_MODEL, out]]
    : [resolveBin("python3"), ["-c", py, abs, DEPTH_MODEL, out]];
  const res = spawnSync(cmd, args, { stdio: ["ignore", "inherit", "pipe"], encoding: "utf8" });
  if (res.status !== 0 || !fs.existsSync(out)) fail(`Depth map failed. ${uv ? "" : "Install uv (docs/GET-THE-EXTRAS.md) or add onnxruntime, numpy and pillow to python3. "}${(res.stderr ?? "").trim().split("\n").slice(-1)[0] ?? ""}`);
  console.log(`\n✓ ${rel(out)}  (white = near; <DepthPlateStage plate="…"> finds it by name)\n`);
  process.exit(0);
}

if (command === "upscale") {
  const abs = inputImage();
  const bin = path.join(ESRGAN, "realesrgan-ncnn-vulkan");
  if (!fs.existsSync(bin)) fail("Real-ESRGAN is not installed: see docs/GET-THE-EXTRAS.md, \"Local image tools\".");
  const scale = Number(flag("scale") ?? 4);
  if (![2, 3, 4].includes(scale)) fail("--scale must be 2, 3 or 4");
  const out = sibling(abs, `@${scale}x.png`);
  // The x4 photo model gives the best detail; smaller scales are made by resizing its result down.
  const tmp = sibling(abs, ".x4.tmp.png");
  const res = spawnSync(bin, ["-i", abs, "-o", tmp, "-n", "realesrgan-x4plus", "-s", "4", "-m", path.join(ESRGAN, "models")], { stdio: ["ignore", "ignore", "pipe"], encoding: "utf8" });
  if (res.status !== 0 || !fs.existsSync(tmp)) fail(`Upscale failed: ${(res.stderr ?? "").trim().split("\n").slice(-2).join(" ")}`);
  const meta = await sharp(abs).metadata();
  await sharp(tmp).resize(meta.width * scale, meta.height * scale).png().toFile(out);
  fs.rmSync(tmp, { force: true });
  console.log(`\n✓ ${rel(out)}  (${meta.width * scale}×${meta.height * scale})\n`);
  process.exit(0);
}

fail("Commands: image:make | image:cutout | image:depth | image:upscale");
