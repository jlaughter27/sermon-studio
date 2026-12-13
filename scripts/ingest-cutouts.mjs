import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { buildContactSheet } from "./lib/contactSheet.mjs";

/**
 * Sermon Studio V5.1 — Canva/Slide Portrait Cutout Extractor (`npm run ingest:cutouts`)
 *
 * Extracts spotless transparent PNG cutouts from a folder of exported Canva/Keynote slides:
 *   1. Scans a central crop region to isolate the portrait/photo band
 *   2. BFS flood-fills the outer solid background color to clean transparency (preserving light shirts/faces!)
 *   3. Runs an 8-connected-component size filter to delete 100% of stray cursive descenders & border dots
 *   4. Auto-re-trims & centers every surviving subject cleanly, writing `manifest.json` + `_qa-cutouts.jpg`
 *
 * Usage:
 *   npm run ingest:cutouts -- --input path/to/slides --out public/local/cutouts [--bg=253,250,241] [--min-blob=1500]
 */
const args = process.argv.slice(2);
const getArg = (name, fallback = "") => {
  const prefix = `--${name}=`;
  const hit = args.find((a) => a.startsWith(prefix));
  if (hit) return hit.slice(prefix.length);
  const idx = args.indexOf(`--${name}`);
  if (idx >= 0 && args[idx + 1] && !args[idx + 1].startsWith("--")) return args[idx + 1];
  return fallback;
};

const inputDir = getArg("input");
const outDir = getArg("out", "public/local/cutouts");
if (!inputDir) {
  console.error(
    "Usage: npm run ingest:cutouts -- --input <slides-dir> [--out=public/local/cutouts] [--bg=253,250,241] [--tol=26] [--min-blob=1500]"
  );
  process.exit(1);
}

const absIn = path.resolve(inputDir);
const absOut = path.resolve(outDir);
fs.mkdirSync(absOut, { recursive: true });

const [bgR, bgG, bgB] = getArg("bg", "253,250,241").split(",").map((n) => Number(n) || 250);
const tol = Number(getArg("tol", "28")) || 28;
const minBlob = Number(getArg("min-blob", "1500")) || 1500;

const files = fs
  .readdirSync(absIn)
  .filter((f) => /\.(png|jpg|jpeg)$/i.test(f) && !f.startsWith("_"))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

if (files.length === 0) {
  console.error(`No PNG/JPG files found in ${absIn}`);
  process.exit(1);
}

const isBg = (r, g, b) =>
  Math.abs(r - bgR) <= tol && Math.abs(g - bgG) <= tol && Math.abs(b - bgB) <= tol;

const manifest = {};
const writtenPaths = [];

for (const file of files) {
  const srcPath = path.join(absIn, file);
  const { data, info } = await sharp(srcPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width,
    H = info.height;

  // Default inner safe photo window (30%..76% X, 28%..74% Y)
  const xMin = Math.round(W * 0.28);
  const xMax = Math.round(W * 0.76);
  const yMin = Math.round(H * 0.28);
  const yMax = Math.round(H * 0.74);

  const rowCounts = new Int32Array(H);
  for (let y = yMin; y <= yMax; y++) {
    let cnt = 0;
    for (let x = xMin; x <= xMax; x++) {
      const i = (y * W + x) * 4;
      if (!isBg(data[i], data[i + 1], data[i + 2])) cnt++;
    }
    rowCounts[y] = cnt;
  }

  let bestStart = yMin,
    bestEnd = yMax,
    bestH = 0,
    curStart = -1;
  for (let y = yMin; y <= yMax + 1; y++) {
    const active = y <= yMax && rowCounts[y] > 10;
    if (active && curStart === -1) curStart = y;
    else if (!active && curStart !== -1) {
      const h = y - curStart;
      if (h > bestH) {
        bestH = h;
        bestStart = curStart;
        bestEnd = y - 1;
      }
      curStart = -1;
    }
  }

  if (bestH < 40) {
    console.log(`  - Skipped ${file} (no central portrait band found)`);
    continue;
  }

  let minX = xMax,
    maxX = xMin;
  for (let y = bestStart; y <= bestEnd; y++) {
    for (let x = xMin; x <= xMax; x++) {
      const i = (y * W + x) * 4;
      if (!isBg(data[i], data[i + 1], data[i + 2])) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }

  const pad = 6;
  const x0 = Math.max(0, minX - pad);
  const y0 = Math.max(0, bestStart - pad);
  const cw = Math.min(W - x0, maxX - minX + 1 + pad * 2);
  const ch = Math.min(H - y0, bestEnd - bestStart + 1 + pad * 2);

  const outBuf = Buffer.alloc(cw * ch * 4);
  for (let ly = 0; ly < ch; ly++) {
    for (let lx = 0; lx < cw; lx++) {
      const si = ((y0 + ly) * W + (x0 + lx)) * 4;
      const di = (ly * cw + lx) * 4;
      outBuf[di] = data[si];
      outBuf[di + 1] = data[si + 1];
      outBuf[di + 2] = data[si + 2];
      outBuf[di + 3] = 255;
    }
  }

  // BFS outer background flood-fill
  const bg = new Uint8Array(cw * ch);
  const q = [];
  const pushIfBg = (lx, ly) => {
    if (lx < 0 || lx >= cw || ly < 0 || ly >= ch) return;
    const idx = ly * cw + lx;
    if (bg[idx]) return;
    const di = idx * 4;
    if (isBg(outBuf[di], outBuf[di + 1], outBuf[di + 2])) {
      bg[idx] = 1;
      q.push(idx);
    }
  };
  for (let lx = 0; lx < cw; lx++) {
    pushIfBg(lx, 0);
    pushIfBg(lx, ch - 1);
  }
  for (let ly = 0; ly < ch; ly++) {
    pushIfBg(0, ly);
    pushIfBg(cw - 1, ly);
  }
  for (let h = 0; h < q.length; h++) {
    const cur = q[h];
    const lx = cur % cw,
      ly = (cur - lx) / cw;
    pushIfBg(lx - 1, ly);
    pushIfBg(lx + 1, ly);
    pushIfBg(lx, ly - 1);
    pushIfBg(lx, ly + 1);
  }
  for (let idx = 0; idx < cw * ch; idx++) {
    if (bg[idx]) outBuf[idx * 4 + 3] = 0;
  }

  // 8-connected-component denoising (removes stray cursive descenders & border dots!)
  const visited = new Uint8Array(cw * ch);
  let minOX = cw,
    maxOX = -1,
    minOY = ch,
    maxOY = -1;
  for (let startIdx = 0; startIdx < cw * ch; startIdx++) {
    if (visited[startIdx] || outBuf[startIdx * 4 + 3] === 0) continue;
    const comp = [startIdx];
    visited[startIdx] = 1;
    for (let h = 0; h < comp.length; h++) {
      const cur = comp[h];
      const lx = cur % cw,
        ly = (cur - lx) / cw;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = ly + dy;
        if (ny < 0 || ny >= ch) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = lx + dx;
          if (nx < 0 || nx >= cw) continue;
          const ni = ny * cw + nx;
          if (!visited[ni] && outBuf[ni * 4 + 3] > 0) {
            visited[ni] = 1;
            comp.push(ni);
          }
        }
      }
    }
    if (comp.length < minBlob) {
      for (let k = 0; k < comp.length; k++) outBuf[comp[k] * 4 + 3] = 0;
    } else {
      for (let k = 0; k < comp.length; k++) {
        const idx = comp[k];
        const lx = idx % cw,
          ly = (idx - lx) / cw;
        if (lx < minOX) minOX = lx;
        if (lx > maxOX) maxOX = lx;
        if (ly < minOY) minOY = ly;
        if (ly > maxOY) maxOY = ly;
      }
    }
  }

  if (maxOX < minOX || maxOY < minOY) continue;

  // Auto-re-trim & center
  const tx0 = Math.max(0, minOX - pad);
  const ty0 = Math.max(0, minOY - pad);
  const tx1 = Math.min(cw - 1, maxOX + pad);
  const ty1 = Math.min(ch - 1, maxOY + pad);
  const tw = tx1 - tx0 + 1;
  const th = ty1 - ty0 + 1;
  const trimmed = Buffer.alloc(tw * th * 4);
  for (let ly = 0; ly < th; ly++) {
    const srcOff = ((ty0 + ly) * cw + tx0) * 4;
    outBuf.copy(trimmed, ly * tw * 4, srcOff, srcOff + tw * 4);
  }

  const outName = `${path.basename(file, path.extname(file))}.png`;
  const outPath = path.join(absOut, outName);
  await sharp(trimmed, { raw: { width: tw, height: th, channels: 4 } }).png().toFile(outPath);
  const aspect = Number((tw / th).toFixed(2));
  manifest[outName] = { width: tw, height: th, aspect, isWideGroup: aspect >= 1.65 };
  writtenPaths.push(outPath);
  console.log(`  ✓ ${file} → ${outName} (${tw}×${th}, aspect=${aspect}${aspect >= 1.65 ? ", WIDE" : ""})`);
}

fs.writeFileSync(path.join(absOut, "manifest.json"), JSON.stringify(manifest, null, 2));
if (writtenPaths.length > 0) {
  const qaPath = path.join(absOut, "_qa-cutouts.jpg");
  await buildContactSheet({
    stillPaths: writtenPaths,
    outPath: qaPath,
    cols: Math.min(6, writtenPaths.length),
    tileWidth: 260,
    tileHeight: 220,
    background: { r: 245, g: 240, b: 228, alpha: 1 },
  });
  console.log(`\n✓ Extracted ${writtenPaths.length} spotless cutouts + ${qaPath}`);
}
