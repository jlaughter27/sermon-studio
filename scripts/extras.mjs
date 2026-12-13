#!/usr/bin/env node
/**
 * The extras a fresh copy of the studio does not include   (see docs/GET-THE-EXTRAS.md)
 *
 *   npm run extras:check                       what is present, what is missing, how to get each
 *   npm run extras:check -- --json             the same, for an assistant to read
 *   npm run extras:place -- --from=<folder>    copy every expected file found in a folder of downloads
 *                                              (searched recursively, e.g. unzipped Fontshare downloads)
 *   npm run extras:place -- --file=<file> --as=<path>
 *                                              put one downloaded or made file in place under the exact
 *                                              name the studio expects (e.g. --as=media/pexels-flame.mp4);
 *                                              images are converted to the right format if needed
 *   add --overwrite to replace a file that is already there
 *
 * It never downloads anything. Downloads are done by the person, or by their assistant after asking.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { EXTRAS, FONT_FAMILIES, OWN_ARTWORK_NOTE } from "./lib/extras.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(ROOT, "public");
const argv = process.argv.slice(2);
const mode = argv[0] === "place" ? "place" : "check";
const flag = (name) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const has = (name) => argv.includes(`--${name}`);
const fail = (message) => {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
};
const present = (rel) => {
  const abs = path.join(PUBLIC, rel);
  return fs.existsSync(abs) && fs.statSync(abs).size > 0;
};

/** Files under public/local/ that scenes look for (the original church's own artwork). */
const ownArtwork = () => {
  const found = new Map();
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(abs);
      else if (/\.(tsx?|mjs)$/.test(entry.name)) {
        for (const m of fs.readFileSync(abs, "utf8").matchAll(/["'`](local\/[A-Za-z0-9_./-]+\.(?:jpe?g|png|webp|mp3|wav|mp4))["'`]/g)) {
          if (!found.has(m[1])) found.set(m[1], new Set());
          found.get(m[1]).add(path.relative(ROOT, abs));
        }
      }
    }
  };
  walk(path.join(ROOT, "src"));
  return [...found.entries()].sort().map(([rel, users]) => ({ path: rel, usedBy: [...users].sort().join(", "), present: present(rel) }));
};

// ── check ─────────────────────────────────────────────────────────────────────
if (mode === "check") {
  const rows = EXTRAS.map((e) => ({ ...e, present: present(e.path) }));
  const own = ownArtwork();
  if (has("json")) {
    console.log(JSON.stringify({ extras: rows, fontFamilies: FONT_FAMILIES, ownArtwork: own, ownArtworkNote: OWN_ARTWORK_NOTE }, null, 2));
    process.exit(0);
  }
  const GROUPS = [
    ["fonts", "Typefaces (Fontshare, free)"],
    ["textures", "Textures"],
    ["media", "Photos and video"],
    ["plates", "Photographic plates (2.5D backgrounds)"],
  ];
  console.log("\nSermon Studio — extras\n");
  for (const [group, title] of GROUPS) {
    const items = rows.filter((r) => r.group === group);
    const have = items.filter((r) => r.present).length;
    console.log(`${title}: ${have} of ${items.length}`);
    if (group === "fonts") {
      for (const fam of FONT_FAMILIES) {
        const missing = fam.files.filter((f) => !present(`fonts/${f}`));
        console.log(`  ${missing.length ? "✗" : "✓"} ${fam.family.padEnd(16)} ${missing.length ? `missing ${missing.join(", ")} · ${fam.download}${fam.viaPage ? " (use the page's Download button)" : ""}` : "in place"}`);
      }
      continue;
    }
    for (const r of items) {
      const how = r.get.type === "generated" ? `made by ${r.get.command}` : r.get.search ? `look for: ${r.get.search.map((s) => `“${s}”`).join(", ")}` : "";
      console.log(`  ${r.present ? "✓" : "✗"} ${r.path.padEnd(34)} ${r.present ? "" : `${r.what}${how ? ` · ${how}` : ""}`}`);
    }
  }
  const ownHave = own.filter((o) => o.present).length;
  console.log(`The original church's own artwork (public/local/): ${ownHave} of ${own.length}`);
  if (ownHave < own.length) console.log(`  ${OWN_ARTWORK_NOTE}`);
  const missing = rows.filter((r) => !r.present).length;
  console.log(missing ? `\n${missing} extra(s) missing. None are needed for new custom sets or the plain kit. To add them: docs/GET-THE-EXTRAS.md\n` : "\n✓ Every extra is in place.\n");
  process.exit(0);
}

// ── place ─────────────────────────────────────────────────────────────────────
const overwrite = has("overwrite");
const copyInto = (from, rel) => {
  const to = path.join(PUBLIC, rel);
  if (fs.existsSync(to) && !overwrite) return `· ${rel} is already there (add --overwrite to replace it)`;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  return `✓ ${rel}`;
};

if (flag("from")) {
  const from = path.resolve(flag("from"));
  if (!fs.existsSync(from) || !fs.statSync(from).isDirectory()) fail(`Not a folder: ${from}`);
  const wanted = new Map(EXTRAS.filter((e) => e.get.type !== "generated").map((e) => [path.basename(e.path).toLowerCase(), e.path]));
  const found = new Map();
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(abs);
      else if (wanted.has(entry.name.toLowerCase()) && !found.has(entry.name.toLowerCase())) found.set(entry.name.toLowerCase(), abs);
    }
  };
  walk(from);
  if (found.size === 0) fail(`None of the expected file names were found in ${from}. Fontshare zips must be unzipped first; other downloads need --file=… --as=…`);
  for (const [name, abs] of found) console.log(copyInto(abs, wanted.get(name)));
  const fontsLeft = EXTRAS.filter((e) => e.group === "fonts" && !present(e.path)).map((e) => path.basename(e.path));
  console.log(fontsLeft.length ? `\nTypefaces still missing: ${fontsLeft.join(", ")}` : "\n✓ All typefaces are in place.");
  process.exit(0);
}

const file = flag("file");
const as = flag("as");
if (!file || !as) fail("Use  --from=<folder>  or  --file=<downloaded file> --as=<path>   (run  npm run extras:check  for the paths)");
const extra = EXTRAS.find((e) => e.path === as.replace(/^public\//, ""));
const isOwn = /^local\//.test(as);
if (!extra && !isOwn) fail(`"${as}" is not one of the extras. Run  npm run extras:check  for the list.`);
if (extra?.get.type === "generated") fail(`${as} is made by ${extra.get.command}, not downloaded.`);
const src = path.resolve(file);
if (!fs.existsSync(src)) fail(`File not found: ${src}`);
const rel = as.replace(/^public\//, "");
const wantExt = path.extname(rel).toLowerCase();
const haveExt = path.extname(src).toLowerCase();

if ([".jpg", ".jpeg", ".png"].includes(wantExt)) {
  const sharp = (await import("sharp")).default;
  const meta = await sharp(src).metadata();
  const to = path.join(PUBLIC, rel);
  if (fs.existsSync(to) && !overwrite) fail(`${rel} is already there (add --overwrite to replace it).`);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const img = sharp(src).rotate();
  await (wantExt === ".png" ? img.png() : img.jpeg({ quality: 92, mozjpeg: true })).toFile(to);
  console.log(`✓ ${rel}  (${meta.width}×${meta.height}${haveExt !== wantExt ? `, converted from ${haveExt}` : ""})`);
  if (extra) console.log(`  should be: ${extra.what}`);
  process.exit(0);
}

if (wantExt === ".mp4") {
  if (haveExt !== ".mp4") fail(`${rel} must be an .mp4 video. Convert it first, or download the MP4 version.`);
  let info = "";
  try {
    info = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name,width,height:format=duration", "-of", "csv=p=0", src], { encoding: "utf8" }).trim().replace(/\n/g, " · ");
  } catch {
    info = "(ffprobe not available to check it)";
  }
  console.log(copyInto(src, rel), ` ${info}`);
  if (/^(?!h264)/.test(info) && !info.startsWith("(")) console.log("  ! Not H.264. Rendering usually still works; if a scene fails to load it, re-encode to H.264.");
  if (extra) console.log(`  should be: ${extra.what}`);
  process.exit(0);
}

console.log(copyInto(src, rel));
