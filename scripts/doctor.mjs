#!/usr/bin/env node
/**
 * Setup self-check   (`npm run doctor`)
 *
 * Answers one question in plain words: is this folder ready to make slides, and if not, what is
 * the next step? It reads files and runs `--version` commands only. It installs nothing, changes
 * nothing, and the one network action is a name lookup for the Google Fonts host.
 *
 *   npm run doctor            report; exit 1 if something required is missing
 *   npm run doctor -- --json  the same result as JSON (for an assistant to read)
 */
import fs from "node:fs";
import path from "node:path";
import dns from "node:dns/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AS_JSON = process.argv.includes("--json");
const MIN_NODE_MAJOR = 20;
const PLACEHOLDER_NAMES = ["Grace Community Church", "Your Church"];
const REQUIRED_PACKAGES = ["remotion", "@remotion/renderer", "@remotion/bundler", "@remotion/layout-utils", "@remotion/fonts", "zod", "sharp"];
const KIT_FONT_PACKAGES = ["@fontsource/gloock", "@fontsource/cormorant-garamond", "@fontsource/mrs-saint-delafield"];
const FONT_HOST = "fonts.googleapis.com";
const LOOKUP_TIMEOUT_MS = 4000;

const results = [];
const add = (level, name, message, fix) => results.push({ level, name, message, ...(fix ? { fix } : {}) });
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
const version = (bin, args = ["--version"]) => {
  try {
    const out = execFileSync(bin, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 8000 });
    return (out.split("\n").find((line) => line.trim()) ?? "").trim() || "installed";
  } catch (err) {
    // Some tools print their version to stderr and exit non-zero (pdftohtml -v does).
    const text = `${err.stdout ?? ""}${err.stderr ?? ""}`.trim();
    return err.code === "ENOENT" || !text ? null : text.split("\n")[0].trim();
  }
};

// ── 1. Programs ──────────────────────────────────────────────────────────────
const nodeMajor = Number(process.versions.node.split(".")[0]);
if (nodeMajor >= MIN_NODE_MAJOR) add("ok", "Node.js", `version ${process.versions.node}`);
else add("fail", "Node.js", `version ${process.versions.node} is too old`, `Install Node.js ${MIN_NODE_MAJOR} or newer (nodejs.org, the "LTS" download).`);

const git = version("git");
if (git) add("ok", "Git", git);
else add("warn", "Git", "not found", "Install Git (git-scm.com) so the studio can be updated later. Slides can still be made without it.");

// ── 2. The studio's packages ─────────────────────────────────────────────────
const missingPackages = [...REQUIRED_PACKAGES, ...KIT_FONT_PACKAGES].filter((name) => !exists(`node_modules/${name}/package.json`));
if (!exists("node_modules")) add("fail", "Studio packages", "not installed yet", "Run:  npm install");
else if (missingPackages.length > 0) add("fail", "Studio packages", `incomplete (missing ${missingPackages.join(", ")})`, "Run:  npm install");
else add("ok", "Studio packages", "installed, including the Paper & Ink typefaces");

// ── 3. Church settings ───────────────────────────────────────────────────────
let config = null;
try {
  config = readJson("church.config.json");
} catch (err) {
  add("fail", "Church settings", `church.config.json is missing or unreadable (${err.code ?? err.message})`, "Copy church.config.example.json to church.config.json, then follow docs/START-HERE.md.");
}
if (config) {
  const { width, height, fps } = config.screen ?? {};
  const sizeOk = Number.isInteger(width) && Number.isInteger(height) && width >= 320 && height >= 180;
  if (!sizeOk) {
    add("fail", "Church settings", "the screen size in church.config.json is not a whole number of pixels", "Run:  npm run setup:church -- --width=<pixels> --height=<pixels>");
  } else if (PLACEHOLDER_NAMES.includes(String(config.churchName ?? "").trim()) || !String(config.churchName ?? "").trim()) {
    add("todo", "Church settings", `still the placeholder church (${width}×${height})`, "Not set up yet. Follow docs/START-HERE.md sections 2–4: ask the church about its screen, save the answers, run the screen test.");
  } else {
    const playback = config.proPresenter?.playbackBehavior ?? "play-once-hold-last-frame";
    add("ok", "Church settings", `${config.churchName} · ${width}×${height} at ${fps ?? 30} fps · booth: ${playback}`);
    const exampleScreens = (config.extraScreens ?? []).filter((screen) => /^optional\b/i.test(String(screen.label ?? "")));
    if (exampleScreens.length > 0) {
      add("todo", "Extra screens", `the example extra screen is still listed (${exampleScreens.map((screen) => screen.id).join(", ")})`, "If the church has no second screen:  npm run setup:church -- --no-extra-screens   Otherwise replace it with the real one in church.config.json.");
    }
    if (/yourchurch\.org|example\.(com|org)/i.test(String(config.qrUrl ?? ""))) {
      add("todo", "QR address", "still the placeholder web address", "Save the real one:  npm run setup:church -- --qr=https://…   or, if there is none:  --qr=none");
    }
    const distanceKnown = config.screen?.physicalWidthFt && config.screen?.farthestViewerFt;
    if (!config.typography?.scripture && !distanceKnown) {
      add("todo", "Readable text size", "not measured for this room yet", "Run:  npm run screen:test   then save the smallest line the back row can read (docs/START-HERE.md section 4).");
    }
  }
}

// ── 4. The deck that will be exported ────────────────────────────────────────
try {
  const active = fs.readFileSync(path.join(ROOT, "src/activeDeck.ts"), "utf8");
  const rel = active.match(/from\s+["']\.\/(decks\/[^"']+)["']/)?.[1];
  if (!rel) add("warn", "Active deck", "src/activeDeck.ts does not point at a deck in src/decks/", "Build one:  npm run deck:from-manuscript -- manuscripts/sample-psalm-23.plan.md --select");
  else if (!exists(`src/${rel}.ts`) && !exists(`src/${rel}.tsx`)) add("fail", "Active deck", `points at src/${rel}.ts, which does not exist`, "Build one:  npm run deck:from-manuscript -- manuscripts/sample-psalm-23.plan.md --select");
  else add("ok", "Active deck", `src/${rel}.ts`);
} catch {
  add("fail", "Active deck", "src/activeDeck.ts is missing", "Build one:  npm run deck:from-manuscript -- manuscripts/sample-psalm-23.plan.md --select");
}

// ── 5. Optional helpers ──────────────────────────────────────────────────────
const poppler = version("pdftohtml", ["-v"]);
if (poppler) add("ok", "PDF manuscripts", `poppler found (${poppler})`);
else add("info", "PDF manuscripts", "poppler is not installed, so PDF manuscripts cannot be read directly", "Optional. Mac:  brew install poppler   Otherwise save the manuscript as text and use (slide) marks.");

if (version("ffmpeg", ["-version"])) add("ok", "Video checks", "system ffmpeg found");
else add("info", "Video checks", "no system ffmpeg; the copy that comes with Remotion is used instead (slower, works)");

// ── 6. Artwork and typefaces that are not part of the shared copy ────────────
try {
  const manifest = readJson("public/ASSETS.manifest.json");
  const absent = manifest.filter((entry) => entry.redistributable !== true && !exists(entry.path));
  if (absent.length === 0) add("ok", "Extra artwork", "every file the hand-built showcase scenes use is present");
  else add("info", "Extra artwork", `${absent.length} licensed typefaces, photos and videos used by the hand-built showcase scenes are not in this copy`, "Not needed for Sunday slides (the Paper & Ink kit draws everything itself). See docs/ASSETS-NOT-INCLUDED.md to add your own.");
} catch {
  add("info", "Extra artwork", "no asset list found (public/ASSETS.manifest.json)");
}

// ── 7. Internet (typefaces for the older themes are fetched when a render starts) ──
try {
  await Promise.race([
    dns.lookup(FONT_HOST),
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), LOOKUP_TIMEOUT_MS)),
  ]);
  add("ok", "Internet", `${FONT_HOST} can be reached`);
} catch {
  add("warn", "Internet", `${FONT_HOST} could not be found`, "Rendering needs a connection. Connect, then render again.");
}

// ── Report ───────────────────────────────────────────────────────────────────
const failed = results.filter((r) => r.level === "fail");
const todo = results.filter((r) => r.level === "todo");
const verdict = failed.length > 0 ? "not-ready" : todo.length > 0 ? "setup-needed" : "ready";

if (AS_JSON) {
  console.log(JSON.stringify({ verdict, results }, null, 2));
} else {
  const MARK = { ok: "✓", fail: "✗", warn: "!", todo: "→", info: "·" };
  console.log("\nSermon Studio — setup check\n");
  for (const r of results) {
    console.log(`  ${MARK[r.level]} ${r.name.padEnd(20)} ${r.message}`);
    if (r.fix) console.log(`    ${" ".repeat(20)} ${r.fix}`);
  }
  console.log("");
  if (failed.length > 0) console.log(`✗ Not ready: fix the ${failed.length === 1 ? "line" : `${failed.length} lines`} marked ✗, then run this again.\n`);
  else if (todo.some((r) => r.name === "Church settings")) console.log("→ Installed correctly. The church has not been set up yet: follow docs/START-HERE.md from section 2.\n");
  else if (todo.length > 0) console.log("→ Ready to make slides. One setup step is still open (the line marked →).\n");
  else console.log("✓ Ready. Weekly steps: docs/START-HERE.md section 6.\n");
}
process.exit(failed.length > 0 ? 1 : 0);
