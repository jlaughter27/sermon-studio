import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { STUDIO_ROOT } from "./lib/runtime.mjs";

/**
 * License & Distribution Pre-Flight Audit (`npm run kit:check-licenses`)
 * Run before publishing sermon-studio to a public GitHub repo for other pastors.
 *
 * Manifest-driven allowlist: every file git tracks under public/ must be listed in
 * public/ASSETS.manifest.json, and only entries with `"redistributable": true` are clean.
 *
 *   node scripts/check-license-clean.mjs            # report; exit 1 if anything is unlisted or not cleared
 *   node scripts/check-license-clean.mjs --report   # same report; always exit 0
 *
 * Warning-only extras: a missing root LICENSE file, and absolute home-directory paths in
 * tracked text files. This script is read-only: it never modifies anything.
 */
const REPORT_ONLY = process.argv.includes("--report");
const MANIFEST_REL = "public/ASSETS.manifest.json";
const HOME_PATH_SCAN_TARGETS = ["scripts", "mcp", "docs", "studio-memory", "README.md", "CLAUDE.md"];
// Built from pieces so this file never flags itself.
const HOME_PATH_NEEDLE = ["", "Users", ""].join("/");
const MAX_TEXT_BYTES = 2 * 1024 * 1024;
const WALK_SKIP = new Set([".git", "node_modules", ".DS_Store"]);
const LICENSE_FILE_RE = /^(LICEN[SC]E|COPYING)(\.(md|txt))?$/i;

/** Git-tracked files under the given paths, or null when git or a repository is unavailable. */
function gitTrackedFiles(targets) {
  try {
    const out = execFileSync("git", ["ls-files", "-z", "--", ...targets], {
      cwd: STUDIO_ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 64 * 1024 * 1024,
    });
    return out.split("\0").filter(Boolean);
  } catch {
    return null; // not a git repository (or git is not installed): the caller walks the directory instead
  }
}

/** Every file below a path, as posix-style paths relative to the studio root (symlinks are listed, not followed). */
function walkFiles(rel) {
  const abs = path.join(STUDIO_ROOT, rel);
  const stat = fs.lstatSync(abs, { throwIfNoEntry: false });
  if (!stat) return [];
  if (!stat.isDirectory()) return [rel];
  return fs
    .readdirSync(abs)
    .filter((name) => !WALK_SKIP.has(name))
    .flatMap((name) => walkFiles(`${rel}/${name}`));
}

function listFiles(targets) {
  const tracked = gitTrackedFiles(targets);
  if (tracked) return { files: [...tracked].sort(), source: "git ls-files" };
  return { files: targets.flatMap(walkFiles).sort(), source: "directory walk (not a git repository)" };
}

function loadManifest() {
  const abs = path.join(STUDIO_ROOT, MANIFEST_REL);
  if (!fs.existsSync(abs)) return { entries: [], problems: [`${MANIFEST_REL} does not exist`] };
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(abs, "utf8"));
  } catch (err) {
    return { entries: [], problems: [`${MANIFEST_REL} is not valid JSON (${err.message})`] };
  }
  if (!Array.isArray(parsed)) return { entries: [], problems: [`${MANIFEST_REL} must be a JSON array of entries`] };

  const entries = [];
  const problems = [];
  const seen = new Set();
  parsed.forEach((entry, i) => {
    if (!entry || typeof entry.path !== "string" || !entry.path.startsWith("public/")) {
      problems.push(`entry #${i + 1} has no valid "path" (it must start with "public/")`);
      return;
    }
    if (seen.has(entry.path)) {
      problems.push(`duplicate entry for ${entry.path}`);
      return;
    }
    seen.add(entry.path);
    if (![true, false, "unknown"].includes(entry.redistributable)) {
      problems.push(`${entry.path}: "redistributable" must be true, false or "unknown"`);
    }
    entries.push(entry);
  });
  return { entries, problems };
}

function sizeLabel(rel) {
  const stat = fs.statSync(path.join(STUDIO_ROOT, rel), { throwIfNoEntry: false });
  return stat ? `${(stat.size / (1024 * 1024)).toFixed(2)} MB` : "missing on disk";
}

/** file:line for every absolute home-directory path in the scanned text files. */
function findHomePaths() {
  const hits = [];
  let skipped = 0;
  for (const rel of listFiles(HOME_PATH_SCAN_TARGETS).files) {
    const abs = path.join(STUDIO_ROOT, rel);
    const stat = fs.statSync(abs, { throwIfNoEntry: false });
    if (!stat || !stat.isFile()) continue; // tracked but deleted locally, or not a regular file
    if (stat.size > MAX_TEXT_BYTES) {
      skipped += 1;
      continue;
    }
    const buf = fs.readFileSync(abs);
    if (buf.includes(0)) continue; // binary
    buf
      .toString("utf8")
      .split("\n")
      .forEach((line, i) => {
        if (line.includes(HOME_PATH_NEEDLE)) hits.push(`${rel}:${i + 1}`);
      });
  }
  return { hits, skipped };
}

const describe = (e) =>
  `${e.path} (${sizeLabel(e.path)}) | source: ${e.source ?? "?"} | license: ${e.license ?? "?"}${e.note ? ` | ${e.note}` : ""}`;

// ── Gather ───────────────────────────────────────────────────────────────────
const listing = listFiles(["public"]);
const publicFiles = listing.files.filter((f) => f !== MANIFEST_REL);
const manifest = loadManifest();
const byPath = new Map(manifest.entries.map((e) => [e.path, e]));

const missingFromManifest = publicFiles.filter((f) => !byPath.has(f));
const listed = publicFiles.filter((f) => byPath.has(f)).map((f) => byPath.get(f));
const cleared = listed.filter((e) => e.redistributable === true);
const notRedistributable = listed.filter((e) => e.redistributable === false);
const unknown = listed.filter((e) => e.redistributable !== true && e.redistributable !== false);
const staleEntries = manifest.entries.filter((e) => !fs.existsSync(path.join(STUDIO_ROOT, e.path)));

const hasLicense = fs.readdirSync(STUDIO_ROOT).some((name) => LICENSE_FILE_RE.test(name));
const homePaths = findHomePaths();

// ── Report ───────────────────────────────────────────────────────────────────
console.log("=== Sermon Studio Public GitHub License Audit ===\n");
console.log(`File list: ${listing.source} (${publicFiles.length} files under public/)`);
console.log(`Manifest:  ${MANIFEST_REL} (${manifest.entries.length} entries)\n`);

if (manifest.problems.length > 0) {
  console.log(`✗ Manifest problems: ${manifest.problems.length}`);
  for (const p of manifest.problems) console.log(`    - ${p}`);
  console.log("");
}

console.log(`✓ Cleared for redistribution: ${cleared.length}`);
for (const e of cleared) console.log(`    - ${e.path}`);

console.log(`\n✗ Missing from the manifest (add an entry before publishing): ${missingFromManifest.length}`);
for (const f of missingFromManifest) console.log(`    - ${f} (${sizeLabel(f)})`);

console.log(`\n✗ NOT redistributable (EXCLUDE before a public GitHub push): ${notRedistributable.length}`);
for (const e of notRedistributable) console.log(`    - ${describe(e)}`);

console.log(`\n✗ Redistribution unknown (establish provenance first): ${unknown.length}`);
for (const e of unknown) console.log(`    - ${describe(e)}`);

console.log(`\n⚠ Manifest entries whose file no longer exists: ${staleEntries.length}`);
for (const e of staleEntries) console.log(`    - ${e.path}`);

console.log(`\n⚠ Root LICENSE file: ${hasLicense ? "present" : "MISSING (a public repo without one is all-rights-reserved)"}`);

console.log(`\n⚠ Absolute home-directory paths in tracked text files: ${homePaths.hits.length}`);
for (const hit of homePaths.hits) console.log(`    - ${hit}`);
if (homePaths.skipped > 0) console.log(`    (${homePaths.skipped} file(s) over 2 MB were not scanned)`);

const failed =
  manifest.problems.length > 0 ||
  missingFromManifest.length > 0 ||
  notRedistributable.length > 0 ||
  unknown.length > 0;

console.log(
  `\nSUMMARY: files=${publicFiles.length} cleared=${cleared.length} missing-from-manifest=${missingFromManifest.length} ` +
    `not-redistributable=${notRedistributable.length} unknown=${unknown.length} stale-entries=${staleEntries.length} ` +
    `manifest-problems=${manifest.problems.length}`
);
console.log(
  `WARNINGS: root-license=${hasLicense ? "present" : "MISSING"} home-directory-paths=${homePaths.hits.length}`
);
if (!failed) {
  console.log("RESULT: CLEAN — every tracked file under public/ is listed and cleared for redistribution.");
} else if (REPORT_ONLY) {
  console.log("RESULT: NOT CLEAN (report mode: exiting 0; without --report this exits 1).");
} else {
  console.log("RESULT: NOT CLEAN — do not publish yet (exit 1).");
}

process.exitCode = failed && !REPORT_ONLY ? 1 : 0;
