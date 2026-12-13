#!/usr/bin/env node
/**
 * Second opinion on flashing, from EA's IRIS photosensitivity analyser (BSD-3-Clause).
 *
 *   npm run qa:iris                       # newest pack for the selected deck
 *   npm run qa:iris -- <pack folder>
 *
 * qa:motion already fails general flashes. IRIS adds what it does not check: red flashes, extended
 * flashing (4–6 transitions held over 5 seconds) and harmful striped patterns. It runs on this
 * computer. Install: docs/GET-THE-EXTRAS.md section 7B. EA notes that IRIS does not certify
 * compliance; it is a strong check, not a guarantee.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { STUDIO_ROOT, getActiveDeckInfo } from "./lib/active-deck.mjs";

// Built from source on a Mac (docs/GET-THE-EXTRAS.md 7B). On Windows or Linux, EA's release page has a
// ready-made app: set IRIS_APP to its IrisApp path (appsettings.json must sit beside it).
const APP = process.env.IRIS_APP ?? path.join(os.homedir(), ".local/share/sermon-studio/iris/bin/build/macos-release/example", process.platform === "win32" ? "IrisApp.exe" : "IrisApp");
const IRIS_DIR = path.dirname(APP);
const CODES = ["Fail", "Pass", "PassWithWarning", "LuminanceFlashFailure", "LuminanceExtendedFlashFailure", "RedFlashFailure", "RedExtendedFlashFailure", "PatternFailure"];
const PLAIN = {
  LuminanceFlashFailure: "brightness flashes more than 3 times a second",
  LuminanceExtendedFlashFailure: "brightness flashing 4–6 times a second held too long",
  RedFlashFailure: "saturated red flashes more than 3 times a second",
  RedExtendedFlashFailure: "red flashing held too long",
  PatternFailure: "a harmful striped pattern (bold, high-contrast stripes over a large area)",
};
const name = (v) => (typeof v === "number" ? CODES[v] ?? String(v) : String(v));

if (!fs.existsSync(APP)) {
  console.error('\n✗ IRIS is not installed: see docs/GET-THE-EXTRAS.md section 7B ("IRIS flash checker").\n');
  process.exit(1);
}
const folderArg = process.argv.slice(2).find((a) => !a.startsWith("--"));
const folder = folderArg ? path.resolve(folderArg) : path.join(STUDIO_ROOT, "out/sunday-pack", getActiveDeckInfo().deckId);
if (!fs.existsSync(folder)) {
  console.error(`\n✗ No exported pack at ${path.relative(STUDIO_ROOT, folder)}. Run  npm run export:sunday  first, or name the folder.\n`);
  process.exit(1);
}
const clips = fs.readdirSync(folder).filter((f) => /\.(mp4|mov)$/i.test(f)).sort();
const work = fs.mkdtempSync(path.join(os.tmpdir(), "sermon-iris-"));
fs.copyFileSync(path.join(IRIS_DIR, "appsettings.json"), path.join(work, "appsettings.json"));

console.log(`\nIRIS flash check — ${path.relative(STUDIO_ROOT, folder) || folder} (${clips.length} clips)\n`);
let failed = 0;
let warned = 0;
try {
  for (const clip of clips) {
    const res = spawnSync(APP, ["-v", path.join(folder, clip), "-j", "1"], { cwd: work, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    const resultsRoot = path.join(work, "Results");
    const dir = fs.existsSync(resultsRoot) ? fs.readdirSync(resultsRoot).find((d) => clip.startsWith(d) || d.startsWith(clip.replace(/\.[^.]+$/, ""))) : null;
    const resultFile = dir ? path.join(resultsRoot, dir, "result.json") : null;
    if (res.status !== 0 || !resultFile || !fs.existsSync(resultFile)) {
      console.log(`  ✗ ${clip.slice(0, 50).padEnd(52)} IRIS could not analyse it`);
      failed += 1;
      continue;
    }
    const r = JSON.parse(fs.readFileSync(resultFile, "utf8"));
    fs.rmSync(path.join(resultsRoot, dir), { recursive: true, force: true });
    const overall = name(r.OverallResult);
    const reasons = (r.Results ?? []).map(name).filter((n) => PLAIN[n]).map((n) => PLAIN[n]);
    if (overall === "Fail") {
      failed += 1;
      console.log(`  ✗ ${clip.slice(0, 50).padEnd(52)} FAIL: ${reasons.join("; ") || "see IRIS"}`);
    } else if (overall === "PassWithWarning") {
      warned += 1;
      console.log(`  ⚠ ${clip.slice(0, 50).padEnd(52)} pass with warning (flashing close to the limit)`);
    } else {
      console.log(`  ✓ ${clip.slice(0, 50).padEnd(52)} pass`);
    }
  }
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
if (failed) {
  console.log(`\n✗ ${failed} clip(s) failed IRIS. Slow the flashing, shrink the flashing area, avoid saturated red flashes, and avoid bold high-contrast stripes over a large area, then export again.\n`);
  process.exit(1);
}
console.log(warned ? `\n✓ No failures; ${warned} clip(s) close to the limit.\n` : "\n✓ Every clip passes IRIS.\n");
