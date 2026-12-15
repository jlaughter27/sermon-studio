#!/usr/bin/env node
/**
 * Build a clean copy of the studio that can be handed to another church.
 *
 *   npm run share:build -- --out="../sermon-studio-share"
 *
 * What the copy leaves out, and why:
 *   - this church's settings (church.config.json) — the other church makes its own
 *   - share.private.json (see below)
 *   - typefaces, photos, video and textures that may not be passed on (public/ASSETS.manifest.json
 *     is the allowlist: only entries marked "redistributable": true are copied)
 *   - private folders (local-events/, public/local/, public/nutcracker/, out/)
 *   - this church's sermon decks and slide plans, its audit notes and audit history
 *   - installed third-party skills (.agents/) and every symbolic link
 *   - work held back for now (HOLD_BACK below), with the scripts, manifest entries and lines that point at it
 * It also replaces this church's name, city and web address in text files with neutral
 * placeholders, and points the active deck at the bundled sample message (docs/GET-THE-EXTRAS.md
 * tells the receiving church how to get what was left out). It then scans the result and fails if anything identifying is left.
 *
 * It copies the last commit (HEAD), not the working folder, so unfinished or uncommitted work
 * (yours or another assistant's) never reaches the copy. `--working-tree` copies the folder as it
 * is on disk instead.
 *
 * The output folder is replaced on every run, except for its `.git` folder (so the shared
 * repository keeps its history). It never changes the studio's git state and never uses the network.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MARKER = ".share-copy.json";
const SAMPLE_PLAN = "manuscripts/sample-psalm-23.plan.md";
const MANIFEST_REL = "public/ASSETS.manifest.json";
const MAX_TEXT_BYTES = 4 * 1024 * 1024;

const TEXT_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".jsonl", ".md", ".txt", ".html", ".css", ".svg", ".yml", ".yaml", ".py", ".sh", ".example", ".npmrc", ".gitignore", ".glsl"]);
const SKIP_EXACT = new Map([
  ["church.config.json", "church settings (replaced by the example)"],
  ["src/activeDeck.ts", "active deck (pointed at the sample instead)"],
  ["share.private.json", "private replacement list"],
  ["skills-lock.json", "third-party skills lock"],
  ["studio-memory/audit-history.jsonl", "audit history (reset)"],
  ["studio-memory/retro-log.jsonl", "this church's Sunday retros"],
  ["studio-memory/taste.history.jsonl", "this church's taste history"],
]);
const SKIP_PREFIX = [
  ["local-events/", "private folder"],
  ["public/local/", "private folder"],
  ["public/nutcracker/", "private folder"],
  ["out/", "rendered output"],
  [".agents/", "third-party skills"],
  ["docs/AUDIT-", "internal audit notes"],
  ["studio-memory/retro-frames/", "this church's kept slides"],
  ["manuscripts/series/", "this church's series plans"],
];
/** Only the bundled sample ships from these folders; everything else in them is this church's own work. */
const SAMPLE_ONLY_FOLDERS = [
  // The Advent "No More Dividing Walls" deck ships as the worked example of a custom set (docs/examples/).
  { prefix: "src/decks/", keep: /^src\/decks\/(sample-|advent-week2-peace-walls\.deck\.ts$)/, reason: "this church's sermon deck" },
  { prefix: "manuscripts/", keep: /^manuscripts\/(README\.md|DESIGN-BRIEF-TEMPLATE\.md|SERIES-BIBLE-TEMPLATE\.md|week-templates\/|sample-)/, reason: "this church's manuscript or plan" },
];
/**
 * Held back from the copy for now, though it stays in the studio: the 3D films, scenes and background
 * loops made with the free renderer named by HOLD_BACK_WORD (assembled from parts, like ALWAYS_FORBIDDEN,
 * so this file passes its own check). The copy leaves out every path containing the word and the paths
 * below, drops the package.json scripts and manifest entries that point at them, and cuts the passing
 * mentions below. In any text file, a line containing OMIT_MARK is dropped, and so is everything from a
 * line containing OMIT_MARK-start to a line containing OMIT_MARK-end (write the mark inside a comment:
 * an HTML comment in Markdown, a line or JSX comment in code). The finished copy is then checked for the
 * word and for the dropped script names. To share the work again, set `enabled` to false.
 */
const HOLD_BACK_WORD = ["blen", "der"].join("");
const HOLD_BACK_NAME = HOLD_BACK_WORD[0].toUpperCase() + HOLD_BACK_WORD.slice(1);
const OMIT_MARK = ["share", "omit"].join(":");
const HOLD_BACK = {
  enabled: true,
  reason: `${HOLD_BACK_NAME} work (held back for now)`,
  paths: ["forge/", "scripts/forge.mjs", "scripts/showcase-assets.mjs"],
  // Mentions inside a sentence or in skill front matter, where a marked line would take too much with it.
  phrases: [`, optional ${HOLD_BACK_NAME}`, `${HOLD_BACK_NAME} loops, `, `${HOLD_BACK_NAME} plates, `, `${HOLD_BACK_NAME} background loops, `, `, ${HOLD_BACK_NAME} atmosphere plates`],
};
/**
 * Optional, never shared: `share.private.json` in the studio folder lists wording that is specific
 * to the people here and cannot be worked out from church.config.json, for example
 *   { "replace": [["Pastor Alex", "Pastor Sam"]], "forbid": ["alex.lastname"] }
 */
const PRIVATE_LIST = "share.private.json";
/** Strings that must not appear anywhere in the finished copy (checked after the replacements). */
const ALWAYS_FORBIDDEN = [["", "Users", ""].join("/"), ["C:", "Users", ""].join("\\")];
const SECRET_PATTERNS = [
  /sk-[A-Za-z0-9]{20,}/, /AIza[0-9A-Za-z_-]{30,}/, /gh[pousr]_[A-Za-z0-9]{30,}/, /xox[baprs]-[A-Za-z0-9-]{10,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY/, /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\./, /pit-[a-f0-9-]{30,}/,
];
const GENERIC_CHURCH_WORDS = /^(church|community|fellowship|chapel|baptist|methodist|assembly|christian|center|centre|first|grace|bible|the|of)$/i;

const fail = (message) => {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
};
const flag = (name) => process.argv.slice(2).find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const readJson = (abs) => JSON.parse(fs.readFileSync(abs, "utf8"));
const isText = (rel) => TEXT_EXTENSIONS.has(path.extname(rel).toLowerCase()) || /(^|\/)\.[a-z]+(rc|ignore)$/.test(rel) || /\.env\.example$/.test(rel);
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ── Work held back for now (see HOLD_BACK) ───────────────────────────────────
const isHeldBack = (rel) =>
  HOLD_BACK.enabled && (rel.toLowerCase().includes(HOLD_BACK_WORD) || HOLD_BACK.paths.some((p) => (p.endsWith("/") ? rel.startsWith(p) : rel === p)));
const droppedScripts = [];
const scriptIsHeldBack = (name, command) =>
  `${name} ${command}`.toLowerCase().includes(HOLD_BACK_WORD) ||
  (command.match(/[\w./-]+\.(?:mjs|cjs|js|ts|py)\b/g) ?? []).some((file) => isHeldBack(file.replace(/^\.\//, "")));
/** Drops the lines and blocks marked OMIT_MARK; stops the build if a block is left open or never opened. */
const dropMarked = (rel, text) => {
  const kept = [];
  let openedAt = 0;
  text.split("\n").forEach((line, index) => {
    if (line.includes(`${OMIT_MARK}-start`)) {
      if (openedAt) fail(`${rel}:${index + 1}: a second ${OMIT_MARK}-start before the ${OMIT_MARK}-end for line ${openedAt}.`);
      openedAt = index + 1;
    } else if (line.includes(`${OMIT_MARK}-end`)) {
      if (!openedAt) fail(`${rel}:${index + 1}: ${OMIT_MARK}-end without a ${OMIT_MARK}-start.`);
      openedAt = 0;
    } else if (!openedAt && !line.includes(OMIT_MARK)) {
      kept.push(line);
    }
  });
  if (openedAt) fail(`${rel}:${openedAt}: ${OMIT_MARK}-start is never closed.`);
  return kept.join("\n");
};
/** The copy of one text file with the held-back work taken out. */
const holdBack = (rel, text) => {
  if (!HOLD_BACK.enabled) return text;
  if (rel === "package.json") {
    const pkg = JSON.parse(text);
    const scripts = Object.entries(pkg.scripts ?? {}).filter(([name, command]) => {
      if (!scriptIsHeldBack(name, command)) return true;
      droppedScripts.push(name);
      return false;
    });
    return `${JSON.stringify({ ...pkg, scripts: Object.fromEntries(scripts) }, null, 2)}\n`;
  }
  if (rel === MANIFEST_REL) return `${JSON.stringify(JSON.parse(text).filter((entry) => !isHeldBack(entry.path)), null, 2)}\n`;
  const cut = HOLD_BACK.phrases.reduce((out, phrase) => out.split(phrase).join(""), text);
  return cut.includes(OMIT_MARK) ? dropMarked(rel, cut) : cut;
};

// ── Where the copy goes ──────────────────────────────────────────────────────
const outArg = flag("out");
if (!outArg) fail('Say where the copy goes:  npm run share:build -- --out="../sermon-studio-share"');
const OUT = path.resolve(process.cwd(), outArg);
if (OUT === ROOT || OUT.startsWith(ROOT + path.sep) || ROOT.startsWith(OUT + path.sep)) fail("The copy must go in a folder outside the studio folder.");

const existing = fs.existsSync(OUT) ? fs.readdirSync(OUT).filter((name) => name !== ".git" && name !== ".DS_Store") : [];
if (existing.length > 0 && !fs.existsSync(path.join(OUT, MARKER))) {
  fail(`${OUT} already has files in it and was not made by this command. Choose an empty folder.`);
}
for (const name of existing) {
  if (name === "node_modules" || name === "out") continue; // an install and rendered output are never part of the shared files
  fs.rmSync(path.join(OUT, name), { recursive: true, force: true });
}
fs.mkdirSync(OUT, { recursive: true });
// Written first, so a run that stops half-way can simply be run again.
fs.writeFileSync(path.join(OUT, MARKER), `${JSON.stringify({ madeBy: "npm run share:build", state: "incomplete" }, null, 2)}\n`);

// ── What this church's identity looks like in text ───────────────────────────
const church = readJson(path.join(ROOT, "church.config.json"));
const example = readJson(path.join(ROOT, "church.config.example.json"));
const replacements = [];
const addReplacement = (from, to) => {
  const needle = String(from ?? "").trim();
  if (needle.length >= 4 && needle.toLowerCase() !== String(to).toLowerCase()) replacements.push([needle, to]);
};
let qrHost = "";
try {
  qrHost = new URL(church.qrUrl).hostname.replace(/^www\./, "");
} catch {
  qrHost = "";
}
addReplacement(church.qrUrl, example.qrUrl);
addReplacement(qrHost, "yourchurch.org");
addReplacement(qrHost.replace(/\W/g, ""), "yourchurch");
addReplacement(church.churchName, "Your Church");
addReplacement(church.city, example.city);
let privateList = { replace: [], forbid: [] };
if (fs.existsSync(path.join(ROOT, PRIVATE_LIST))) {
  try {
    privateList = { replace: [], forbid: [], ...readJson(path.join(ROOT, PRIVATE_LIST)) };
  } catch (err) {
    fail(`${PRIVATE_LIST} is not valid JSON: ${err.message}`);
  }
}
for (const pair of privateList.replace) addReplacement(...pair);
const distinctiveWords = String(church.churchName ?? "").split(/\s+/).filter((w) => w.length >= 4 && !GENERIC_CHURCH_WORDS.test(w));
for (const word of distinctiveWords) addReplacement(word, "Sample");
if (!GENERIC_CHURCH_WORDS.test(church.campusLabel ?? "")) addReplacement(church.campusLabel, "Sample");
replacements.sort((a, b) => b[0].length - a[0].length);

/** Keeps the shape of what was matched: ALL CAPS stays caps, lowercase stays lowercase. */
const mirrorCase = (matched, replacement) =>
  matched === matched.toUpperCase() && matched !== matched.toLowerCase() ? replacement.toUpperCase()
  : matched === matched.toLowerCase() ? replacement.toLowerCase()
  : replacement;
const neutralise = (text) => {
  let out = text;
  let count = 0;
  for (const [needle, to] of replacements) {
    out = out.replace(new RegExp(escapeRe(needle), "gi"), (m) => {
      count += 1;
      return /^https?:/i.test(to) ? to : mirrorCase(m, to);
    });
  }
  return { text: out, count };
};
const forbidden = [...new Set([...replacements.map(([needle]) => needle), ...privateList.forbid, ...ALWAYS_FORBIDDEN])];

// ── Choose the files ─────────────────────────────────────────────────────────
const WORKING_TREE = process.argv.includes("--working-tree");
let tracked;
let SOURCE = ROOT;
try {
  if (WORKING_TREE) {
    tracked = execFileSync("git", ["ls-files", "-z", "-co", "--exclude-standard"], { cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 }).split("\0").filter(Boolean);
  } else {
    tracked = execFileSync("git", ["ls-tree", "-r", "-z", "--name-only", "HEAD"], { cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 }).split("\0").filter(Boolean);
    SOURCE = fs.mkdtempSync(path.join(os.tmpdir(), "sermon-share-"));
    const source = SOURCE;
    process.on("exit", () => fs.rmSync(source, { recursive: true, force: true }));
    execFileSync("sh", ["-c", 'git archive --format=tar HEAD | tar -x -C "$1"', "sh", SOURCE], { cwd: ROOT, stdio: ["ignore", "ignore", "pipe"] });
  }
} catch {
  fail("This needs git (and tar): the copy is made from the last commit of the studio folder.");
}
const dirty = execFileSync("git", ["status", "--porcelain"], { cwd: ROOT, encoding: "utf8" }).trim();
const manifest = readJson(path.join(SOURCE, MANIFEST_REL));
const assetByPath = new Map(manifest.map((entry) => [entry.path, entry]));

const skipped = [];
const skipReason = (rel) => {
  const stat = fs.lstatSync(path.join(SOURCE, rel), { throwIfNoEntry: false });
  if (!stat) return "deleted in the working folder";
  if (stat.isSymbolicLink()) return "symbolic link";
  if (!stat.isFile()) return "not a regular file";
  if (isHeldBack(rel)) return HOLD_BACK.reason;
  if (SKIP_EXACT.has(rel)) return SKIP_EXACT.get(rel);
  for (const [prefix, reason] of SKIP_PREFIX) if (rel.startsWith(prefix)) return reason;
  for (const folder of SAMPLE_ONLY_FOLDERS) if (rel.startsWith(folder.prefix) && !folder.keep.test(rel)) return folder.reason;
  if (rel.startsWith("public/") && rel !== MANIFEST_REL) {
    const entry = assetByPath.get(rel);
    if (!entry) return "asset not listed in the manifest";
    if (entry.redistributable !== true) return `asset may not be passed on (${entry.license})`;
  }
  for (const needle of forbidden) if (rel.toLowerCase().includes(needle.toLowerCase())) return "file name identifies this church";
  return null;
};

let copied = 0;
let bytes = 0;
let replaced = 0;
for (const rel of tracked) {
  const reason = skipReason(rel);
  if (reason) {
    skipped.push({ rel, reason });
    continue;
  }
  const from = path.join(SOURCE, rel);
  const to = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const size = fs.statSync(from).size;
  if (isText(rel) && size <= MAX_TEXT_BYTES) {
    const result = neutralise(holdBack(rel, fs.readFileSync(from, "utf8")));
    fs.writeFileSync(to, result.text);
    replaced += result.count;
  } else {
    fs.copyFileSync(from, to);
  }
  fs.chmodSync(to, fs.statSync(from).mode & 0o777);
  copied += 1;
  bytes += size;
}

// ── Files the copy needs that are written fresh ──────────────────────────────
const write = (rel, content) => {
  fs.mkdirSync(path.dirname(path.join(OUT, rel)), { recursive: true });
  fs.writeFileSync(path.join(OUT, rel), content);
};
// The example file documents every setting (including an optional second screen). The settings a
// new church starts from keep its placeholder name, which is how `npm run doctor` knows setup has
// not been done, but carry no made-up second screen, web address or campus badge.
write("church.config.json", `${JSON.stringify({ ...example, campusLabel: "", qrUrl: "", extraScreens: [] }, null, 2)}\n`);
write("studio-memory/audit-history.jsonl", "");
const ledgerPath = path.join(OUT, "studio-memory/concept-ledger.json");
if (fs.existsSync(ledgerPath)) {
  const ledger = readJson(ledgerPath);
  write("studio-memory/concept-ledger.json", `${JSON.stringify({ ...ledger, lockedSeriesTheme: null, activeBespokeScenes: [] }, null, 2)}\n`);
}
const tastePath = path.join(OUT, "studio-memory/taste.json");
if (fs.existsSync(tastePath)) {
  // Rules this church's pastor set after Sundays are theirs; a new church starts without them.
  const taste = readJson(tastePath);
  const ownRule = (c) => c.check === "pastorRule" || c.check === "manualDebrief";
  write("studio-memory/taste.json", `${JSON.stringify({ ...taste, hardConstraints: (taste.hardConstraints ?? []).filter((c) => !ownRule(c)), candidateConstraints: [] }, null, 2)}\n`);
}
if (fs.existsSync(path.join(OUT, "public/plates/inbox")) === false) write("public/plates/inbox/.gitkeep", "");

// The sample message becomes the active deck, built for the example screen.
if (!fs.existsSync(path.join(OUT, SAMPLE_PLAN))) fail(`The sample plan is missing from the copy: ${SAMPLE_PLAN}`);
try {
  execFileSync(process.execPath, ["scripts/manuscript-reader.mjs", SAMPLE_PLAN, "--select", "--no-fit"], { cwd: OUT, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
} catch (err) {
  fail(`Could not build the sample deck in the copy:\n${err.stdout ?? ""}${err.stderr ?? err.message}`);
}
if (!fs.existsSync(path.join(OUT, "src/activeDeck.ts"))) fail("The sample deck was built but src/activeDeck.ts was not written.");

// What was left out, and how to get each file, is docs/GET-THE-EXTRAS.md plus `npm run extras:check`.

let sourceCommit = "";
try {
  sourceCommit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
} catch {
  sourceCommit = "";
}
write(MARKER, `${JSON.stringify({ madeBy: "npm run share:build", builtAt: new Date().toISOString().slice(0, 10), files: copied }, null, 2)}\n`);

// ── Check the finished copy ──────────────────────────────────────────────────
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === ".git" || entry.name === "node_modules" || entry.name === "out") return [];
    const abs = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) return [{ abs, link: true }];
    return entry.isDirectory() ? walk(abs) : [{ abs, link: false }];
  });
const problems = [];
const binaries = [];
const heldBackChecks = HOLD_BACK.enabled
  ? [new RegExp(HOLD_BACK_WORD, "i"), ...droppedScripts.map((name) => new RegExp(`(?<![\\w:-])${escapeRe(name)}(?![\\w:-])`))]
  : [];
for (const { abs, link } of walk(OUT)) {
  const rel = path.relative(OUT, abs).split(path.sep).join("/");
  if (link) {
    problems.push(`${rel}: symbolic link`);
    continue;
  }
  for (const needle of forbidden) if (rel.toLowerCase().includes(needle.toLowerCase())) problems.push(`${rel}: file name contains “${needle}”`);
  if (heldBackChecks.some((pattern) => pattern.test(rel))) problems.push(`${rel}: belongs to work held back for now (HOLD_BACK)`);
  const size = fs.statSync(abs).size;
  if (!isText(rel)) {
    binaries.push({ rel, size });
    continue;
  }
  if (size > MAX_TEXT_BYTES) continue;
  const lines = fs.readFileSync(abs, "utf8").split("\n");
  lines.forEach((line, index) => {
    const lower = line.toLowerCase();
    for (const needle of forbidden) if (lower.includes(needle.toLowerCase())) problems.push(`${rel}:${index + 1}: contains “${needle}”`);
    for (const pattern of SECRET_PATTERNS) if (pattern.test(line)) problems.push(`${rel}:${index + 1}: looks like a secret (${pattern.source.slice(0, 18)}…)`);
    for (const pattern of heldBackChecks) {
      const found = line.match(pattern)?.[0];
      if (found) problems.push(`${rel}:${index + 1}: mentions work held back for now (“${found}”): leave the file out or mark the line ${OMIT_MARK} (HOLD_BACK)`);
    }
  });
}

// ── Report ───────────────────────────────────────────────────────────────────
const byReason = new Map();
for (const { reason } of skipped) byReason.set(reason, (byReason.get(reason) ?? 0) + 1);
console.log(`\nShare copy: ${OUT}`);
console.log(`  ${copied} files copied (${(bytes / 1024 / 1024).toFixed(1)} MB), ${replaced} church-specific mentions replaced${sourceCommit ? `, from commit ${sourceCommit}` : ""}`);
console.log(`  ${skipped.length} files left out:`);
for (const [reason, count] of [...byReason.entries()].sort((a, b) => b[1] - a[1])) console.log(`    ${String(count).padStart(4)}  ${reason}`);
if (droppedScripts.length > 0) console.log(`  ${droppedScripts.length} package.json scripts held back: ${droppedScripts.join(", ")}`);
console.log(`  ${binaries.length} non-text files in the copy (${(binaries.reduce((sum, b) => sum + b.size, 0) / 1024 / 1024).toFixed(1)} MB):`);
for (const b of binaries.sort((a, z) => z.size - a.size).slice(0, 12)) console.log(`    ${String(Math.round(b.size / 1024)).padStart(6)} KB  ${b.rel}`);
if (binaries.length > 12) console.log(`    … and ${binaries.length - 12} more`);
if (dirty) {
  console.log(WORKING_TREE
    ? "\n  ! The studio folder has uncommitted changes. The copy uses the files as they are on disk now."
    : "\n  i The studio folder has uncommitted changes; they are not in the copy (it is made from the last commit).");
}
if (problems.length > 0) {
  console.error(`\n✗ ${problems.length} problem(s) in the copy. Do not share it yet:`);
  for (const p of problems.slice(0, 60)) console.error(`    ${p}`);
  process.exit(1);
}
console.log("\n✓ Nothing identifying, private or secret-looking was found in the copy.");
console.log("  Next, inside that folder:  npm install  →  npm run doctor  →  npm run typecheck  →  npm test\n");
