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
 * It also replaces this church's name, city and web address in text files with neutral
 * placeholders, points the active deck at the bundled sample message, and writes
 * docs/ASSETS-NOT-INCLUDED.md. It then scans the result and fails if anything identifying is left.
 *
 * The output folder is replaced on every run, except for its `.git` folder (so the shared
 * repository keeps its history). It never touches git and never uses the network.
 */
import fs from "node:fs";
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
]);
const SKIP_PREFIX = [
  ["local-events/", "private folder"],
  ["public/local/", "private folder"],
  ["public/nutcracker/", "private folder"],
  ["out/", "rendered output"],
  [".agents/", "third-party skills"],
  ["docs/AUDIT-", "internal audit notes"],
];
/** Only the bundled sample ships from these folders; everything else in them is this church's own work. */
const SAMPLE_ONLY_FOLDERS = [
  // The Advent "No More Dividing Walls" deck ships as the worked example of a custom set (docs/examples/).
  { prefix: "src/decks/", keep: /^src\/decks\/(sample-|advent-week2-peace-walls\.deck\.ts$)/, reason: "this church's sermon deck" },
  { prefix: "manuscripts/", keep: /^manuscripts\/(README\.md|sample-)/, reason: "this church's manuscript or plan" },
];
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
let tracked;
try {
  tracked = execFileSync("git", ["ls-files", "-z", "-co", "--exclude-standard"], { cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 }).split("\0").filter(Boolean);
} catch {
  fail("This needs git: the copy is made from the files git tracks (plus new files it does not ignore) in the studio folder.");
}
const dirty = execFileSync("git", ["status", "--porcelain"], { cwd: ROOT, encoding: "utf8" }).trim();
const manifest = readJson(path.join(ROOT, MANIFEST_REL));
const assetByPath = new Map(manifest.map((entry) => [entry.path, entry]));

const skipped = [];
const skipReason = (rel) => {
  const stat = fs.lstatSync(path.join(ROOT, rel), { throwIfNoEntry: false });
  if (!stat) return "deleted in the working folder";
  if (stat.isSymbolicLink()) return "symbolic link";
  if (!stat.isFile()) return "not a regular file";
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
  const from = path.join(ROOT, rel);
  const to = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const size = fs.statSync(from).size;
  if (isText(rel) && size <= MAX_TEXT_BYTES) {
    const result = neutralise(fs.readFileSync(from, "utf8"));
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
if (fs.existsSync(path.join(OUT, "public/plates/inbox")) === false) write("public/plates/inbox/.gitkeep", "");

// The sample message becomes the active deck, built for the example screen.
if (!fs.existsSync(path.join(OUT, SAMPLE_PLAN))) fail(`The sample plan is missing from the copy: ${SAMPLE_PLAN}`);
try {
  execFileSync(process.execPath, ["scripts/manuscript-reader.mjs", SAMPLE_PLAN, "--select", "--no-fit"], { cwd: OUT, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
} catch (err) {
  fail(`Could not build the sample deck in the copy:\n${err.stdout ?? ""}${err.stderr ?? err.message}`);
}
if (!fs.existsSync(path.join(OUT, "src/activeDeck.ts"))) fail("The sample deck was built but src/activeDeck.ts was not written.");

// docs/ASSETS-NOT-INCLUDED.md — what was left out and which scenes look for it.
const sourceFiles = tracked.filter((rel) => /^src\/.*\.(ts|tsx)$/.test(rel) && fs.existsSync(path.join(OUT, rel)));
const sourceText = new Map(sourceFiles.map((rel) => [rel, fs.readFileSync(path.join(OUT, rel), "utf8")]));
const usersOf = (publicRel) => sourceFiles.filter((rel) => sourceText.get(rel).includes(publicRel));
const leftOut = manifest.filter((entry) => entry.redistributable !== true && entry.path !== "public/plates/plates.manifest.json");
const privateRefs = new Map();
for (const [rel, text] of sourceText) {
  for (const match of text.matchAll(/["'`](local\/[A-Za-z0-9_./-]+\.[a-z0-9]+)["'`]/g)) {
    if (!privateRefs.has(match[1])) privateRefs.set(match[1], new Set());
    privateRefs.get(match[1]).add(rel);
  }
}
const row = (cells) => `| ${cells.join(" | ")} |`;
const notIncluded = [
  "# Artwork and typefaces that are not in this copy",
  "",
  "The weekly path (manuscript → Paper & Ink slides) needs **none** of these: that kit draws its paper in code and its typefaces arrive with `npm install`.",
  "",
  "The hand-built showcase scenes (`src/anthology/`, `src/samples/`, `src/complex/`, `src/library/`, `src/bespoke/`) were made for one church and use typefaces, photos, video and textures that may not be passed on. Those files were left out. A scene that looks for a missing file either falls back to a plain typeface or stops with a \"could not load\" message naming the file.",
  "",
  "To use one of those scenes, put your own file at the path it expects (below), inside `public/`. Keep anything you bought, and anything showing people, in `public/local/` — that folder is never committed.",
  "",
  "## Typefaces (free, but each church downloads its own copy)",
  "",
  "These come from Fontshare (fontshare.com). The licence lets you use them free; it does not let anyone hand the files on. Download each family, and save the variable `.woff2` files under `public/fonts/` with exactly these names. Without them the scenes that ask for them use a fallback typeface.",
  "",
  row(["File to add", "Used by"]),
  row(["---", "---"]),
  ...leftOut.filter((e) => e.path.startsWith("public/fonts/")).map((e) => row([`\`${e.path}\``, "`src/library/tokens/foundryFonts.ts` (loaded for the showcase scenes)"])),
  "",
  "## Photos, video and textures",
  "",
  row(["File the code looks for", "What it was", "Used by"]),
  row(["---", "---", "---"]),
  ...leftOut
    .filter((e) => !e.path.startsWith("public/fonts/"))
    .map((e) => row([`\`${e.path}\``, e.source ?? "", usersOf(e.path.replace(/^public\//, "")).map((f) => `\`${f}\``).join(", ") || "—"])),
  "",
  "## Private artwork (`public/local/`)",
  "",
  "These scenes were built around the original church's own series artwork. Supply your own image or audio at the same path, or change the path in the scene.",
  "",
  row(["File the code looks for", "Used by"]),
  row(["---", "---"]),
  ...[...privateRefs.entries()].sort().map(([file, users]) => row([`\`public/${file}\``, [...users].sort().map((f) => `\`${f}\``).join(", ")])),
  "",
  "`npm run doctor` counts how many of the listed files are present.",
  "",
].join("\n");
write("docs/ASSETS-NOT-INCLUDED.md", notIncluded);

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
for (const { abs, link } of walk(OUT)) {
  const rel = path.relative(OUT, abs).split(path.sep).join("/");
  if (link) {
    problems.push(`${rel}: symbolic link`);
    continue;
  }
  for (const needle of forbidden) if (rel.toLowerCase().includes(needle.toLowerCase())) problems.push(`${rel}: file name contains “${needle}”`);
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
  });
}

// ── Report ───────────────────────────────────────────────────────────────────
const byReason = new Map();
for (const { reason } of skipped) byReason.set(reason, (byReason.get(reason) ?? 0) + 1);
console.log(`\nShare copy: ${OUT}`);
console.log(`  ${copied} files copied (${(bytes / 1024 / 1024).toFixed(1)} MB), ${replaced} church-specific mentions replaced${sourceCommit ? `, from commit ${sourceCommit}` : ""}`);
console.log(`  ${skipped.length} files left out:`);
for (const [reason, count] of [...byReason.entries()].sort((a, b) => b[1] - a[1])) console.log(`    ${String(count).padStart(4)}  ${reason}`);
console.log(`  ${binaries.length} non-text files in the copy (${(binaries.reduce((sum, b) => sum + b.size, 0) / 1024 / 1024).toFixed(1)} MB):`);
for (const b of binaries.sort((a, z) => z.size - a.size).slice(0, 12)) console.log(`    ${String(Math.round(b.size / 1024)).padStart(6)} KB  ${b.rel}`);
if (binaries.length > 12) console.log(`    … and ${binaries.length - 12} more`);
if (dirty) console.log("\n  ! The studio folder has uncommitted changes. The copy uses the files as they are on disk now.");
if (problems.length > 0) {
  console.error(`\n✗ ${problems.length} problem(s) in the copy. Do not share it yet:`);
  for (const p of problems.slice(0, 60)) console.error(`    ${p}`);
  process.exit(1);
}
console.log("\n✓ Nothing identifying, private or secret-looking was found in the copy.");
console.log("  Next, inside that folder:  npm install  →  npm run doctor  →  npm run typecheck  →  npm test\n");
