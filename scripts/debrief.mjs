#!/usr/bin/env node
/**
 * Sermon Studio Ultimate — Post-Sunday Learning Loop Debrief CLI (`npm run studio:debrief`)
 *
 * Safely closes the studio learning loop after Sunday service:
 *   1. Cold-start dampened EMA updates on `studio-memory/taste.json` `layoutAffinity`
 *        alpha = Math.min(0.25, 1 / (sampleCount + 2))
 *   2. Candidate Constraint Guardrail:
 *        New negative rules enter `candidateConstraints[]` first;
 *        only promoted to `hardConstraints[]` once `count >= 2` AND explicitly confirmed (`y/N`).
 *   3. Winner Promotion:
 *        Promotes a beloved slide into `studio-memory/golden-references/index.json`
 *        and rebuilds `catalog/index.html` (`Proven Winners` tab).
 *   4. Atomic Write + Rollback History:
 *        Appends prior snapshot to `studio-memory/taste.history.jsonl`, then writes tmp -> rename.
 *
 * Flags:
 *   --dry-run   Simulate EMA math, candidate constraint checks, and winner promotion without writing files.
 *   --rollback  Restore the most recent snapshot from `studio-memory/taste.history.jsonl`.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import * as p from "@clack/prompts";

const ROOT = path.resolve(import.meta.dirname, "..");
const TASTE_PATH = path.join(ROOT, "studio-memory/taste.json");
const HISTORY_PATH = path.join(ROOT, "studio-memory/taste.history.jsonl");
const GOLDEN_PATH = path.join(ROOT, "studio-memory/golden-references/index.json");

const argv = new Set(process.argv.slice(2));
const isDryRun = argv.has("--dry-run");
const isRollback = argv.has("--rollback");

export function computeDampenedEma(prevScore, prevSampleCount, rating) {
  const sampleCount = (prevSampleCount ?? 0) + 1;
  const alpha = Math.min(0.25, 1 / (sampleCount + 2));
  const target = Math.max(0, Math.min(1, rating));
  const score = Number((prevScore * (1 - alpha) + target * alpha).toFixed(4));
  return { score, sampleCount, alpha: Number(alpha.toFixed(4)) };
}

function atomicWriteJson(targetPath, data) {
  const tmpPath = `${targetPath}.tmp.${process.pid}`;
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2) + "\n", "utf8");
  fs.renameSync(tmpPath, targetPath);
}

function appendTasteHistory(prevTaste, reason) {
  fs.mkdirSync(path.dirname(HISTORY_PATH), { recursive: true });
  const entry = {
    savedAt: new Date().toISOString(),
    reason,
    snapshot: prevTaste,
  };
  fs.appendFileSync(HISTORY_PATH, JSON.stringify(entry) + "\n", "utf8");
}

function loadJson(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

async function runDebriefCli() {
  if (isRollback) {
  if (!fs.existsSync(HISTORY_PATH)) {
    console.error("No taste.history.jsonl snapshots found to roll back to.");
    process.exit(1);
  }
  const lines = fs
    .readFileSync(HISTORY_PATH, "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    console.error("taste.history.jsonl is empty.");
    process.exit(1);
  }
  const last = JSON.parse(lines[lines.length - 1]);
  atomicWriteJson(TASTE_PATH, last.snapshot);
  fs.writeFileSync(HISTORY_PATH, lines.slice(0, -1).join("\n") + (lines.length > 1 ? "\n" : ""), "utf8");
  console.log(`✓ Rolled back studio-memory/taste.json to snapshot from ${last.savedAt} (${last.reason})`);
  process.exit(0);
}

const taste = loadJson(TASTE_PATH, {
  version: 1,
  hardConstraints: [],
  candidateConstraints: [],
  softPreferences: [],
  layoutAffinity: {},
});
taste.candidateConstraints ??= [];
taste.layoutAffinity ??= {};

const golden = loadJson(GOLDEN_PATH, { references: [] });
golden.references ??= [];

if (isDryRun) {
  console.log("🧪 Sermon Studio Debrief — Dry-Run Verification");
  const sampleLayout = Object.keys(taste.layoutAffinity)[0] ?? "series-hero-foil";
  const prev = taste.layoutAffinity[sampleLayout] ?? { score: 0.85, sampleCount: 0, notes: "" };
  const sim = computeDampenedEma(prev.score, prev.sampleCount ?? 0, 1.0);
  console.log(
    `  ✓ Dampened EMA check (${sampleLayout}): ${prev.score} -> ${sim.score} (sampleCount=${sim.sampleCount}, alpha=${sim.alpha})`
  );
  console.log(
    `  ✓ Candidate guardrail check: ${taste.candidateConstraints.length} pending candidate(s), ${taste.hardConstraints.length} hard constraint(s)`
  );
  console.log(`  ✓ Golden references loaded: ${golden.references.length} proven winner(s)`);
  console.log("  ✓ Atomic write + taste.history.jsonl rollback pipeline ready (no files modified in --dry-run).");
  process.exit(0);
}

p.intro("Sermon Studio Ultimate — Post-Sunday 60-Second Debrief");

const layoutKeys = Object.keys(taste.layoutAffinity);
const selectedLayout = await p.select({
  message: "Which layout or motif stood out most this Sunday?",
  options: [
    ...layoutKeys.map((k) => ({
      value: k,
      label: `${k} (current score: ${taste.layoutAffinity[k].score})`,
    })),
    { value: "__custom__", label: "+ Enter a new layout / motif slug" },
  ],
});
if (p.isCancel(selectedLayout)) {
  p.cancel("Debrief cancelled. Nothing was modified.");
  process.exit(0);
}

let layoutId = String(selectedLayout);
if (layoutId === "__custom__") {
  const custom = await p.text({
    message: "Enter layout or motif slug (e.g. torn-veil-light or greek-hebrew-word-study):",
    validate: (v) => (!v || !/^[a-z0-9-]+$/.test(v.trim()) ? "Use lowercase kebab-case." : undefined),
  });
  if (p.isCancel(custom)) {
    p.cancel("Debrief cancelled.");
    process.exit(0);
  }
  layoutId = String(custom).trim();
}

const verdict = await p.select({
  message: `How did "${layoutId}" play on the Sample LED wall?`,
  options: [
    { value: 1.0, label: "Loved it — congregation & room felt it (1.0)" },
    { value: 0.78, label: "Solid & clean — keep in regular rotation (0.78)" },
    { value: 0.45, label: "Mixed — needed polish or tighter pacing (0.45)" },
    { value: 0.15, label: "Missed the mark — dial back in future decks (0.15)" },
  ],
});
if (p.isCancel(verdict)) {
  p.cancel("Debrief cancelled.");
  process.exit(0);
}

const layoutNote = await p.text({
  message: "One-line room note (optional — press Enter to keep existing):",
  placeholder: "e.g., Silver foil popped cleanly from the back row under house dim.",
});
if (p.isCancel(layoutNote)) {
  p.cancel("Debrief cancelled.");
  process.exit(0);
}

const frictionText = await p.text({
  message: "Any recurring issue to track as a candidate constraint? (Enter to skip):",
  placeholder: "e.g., Keep lower-third subtext above y=580 when livestream camera widens",
});
if (p.isCancel(frictionText)) {
  p.cancel("Debrief cancelled.");
  process.exit(0);
}

const promoteWinner = await p.confirm({
  message: "Promote a slide from this Sunday into studio-memory/golden-references/ (Proven Winners)?",
  initialValue: Number(verdict) >= 0.9,
});
if (p.isCancel(promoteWinner)) {
  p.cancel("Debrief cancelled.");
  process.exit(0);
}

let winnerEntry = null;
if (promoteWinner) {
  const winId = await p.text({
    message: "Slide composition ID (e.g. PEACE-01-Title or W2-01-Torn-Veil-Light):",
    validate: (v) => (!v || v.trim().length < 2 ? "Required." : undefined),
  });
  if (p.isCancel(winId)) {
    p.cancel("Debrief cancelled.");
    process.exit(0);
  }
  const winPath = await p.text({
    message: "Relative screenshot path (e.g. out/qa/w2/W2-01-Torn-Veil-Light_f180.png):",
    defaultValue: `out/qa/${String(winId).trim()}.png`,
  });
  if (p.isCancel(winPath)) {
    p.cancel("Debrief cancelled.");
    process.exit(0);
  }
  const winDna = await p.text({
    message: "Why did it work? (Visual DNA sentence):",
    defaultValue: String(layoutNote || `Proven Sunday winner using ${layoutId}.`).trim(),
  });
  if (p.isCancel(winDna)) {
    p.cancel("Debrief cancelled.");
    process.exit(0);
  }
  winnerEntry = {
    id: String(winId).trim(),
    path: String(winPath).trim(),
    tier: 3,
    mood: [layoutId, "proven-winner"],
    dna: String(winDna).trim(),
    promotedAt: new Date().toISOString().slice(0, 10),
  };
}

// Compute updated taste.json cleanly
const prevSnapshot = structuredClone(taste);
const existingEntry = taste.layoutAffinity[layoutId] ?? { score: 0.75, sampleCount: 0, notes: "" };
const ema = computeDampenedEma(existingEntry.score, existingEntry.sampleCount ?? 0, Number(verdict));
taste.layoutAffinity[layoutId] = {
  score: ema.score,
  sampleCount: ema.sampleCount,
  notes: String(layoutNote ?? "").trim() || existingEntry.notes || "Updated via studio:debrief",
};
taste.updatedAt = new Date().toISOString().slice(0, 10);

// Candidate constraint tracking (requires count >= 2 + explicit confirmation for hardConstraints)
const cleanFriction = String(frictionText ?? "").trim();
if (cleanFriction) {
  const normKey = cleanFriction.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 36);
  const existingCand = taste.candidateConstraints.find(
    (c) => c.id === normKey || c.rule.toLowerCase() === cleanFriction.toLowerCase()
  );
  const today = new Date().toISOString().slice(0, 10);
  if (existingCand) {
    existingCand.count = (existingCand.count ?? 1) + 1;
    existingCand.lastSeen = today;
    if (existingCand.count >= 2) {
      const promoteHard = await p.confirm({
        message: `Candidate "${existingCand.rule}" has occurred ${existingCand.count} times. Promote to hardConstraints[]?`,
        initialValue: false,
      });
      if (!p.isCancel(promoteHard) && promoteHard) {
        taste.hardConstraints.push({
          id: existingCand.id,
          rule: existingCand.rule,
          check: "manualDebrief",
        });
        taste.candidateConstraints = taste.candidateConstraints.filter((c) => c.id !== existingCand.id);
      }
    }
  } else {
    taste.candidateConstraints.push({
      id: normKey,
      rule: cleanFriction,
      count: 1,
      firstSeen: today,
      lastSeen: today,
    });
  }
}

appendTasteHistory(prevSnapshot, `debrief:${layoutId}`);
atomicWriteJson(TASTE_PATH, taste);

if (winnerEntry) {
  golden.references = golden.references.filter((r) => r.id !== winnerEntry.id);
  golden.references.unshift(winnerEntry);
  atomicWriteJson(GOLDEN_PATH, golden);
  execFileSync(process.execPath, [path.join(ROOT, "scripts/build-catalog.mjs")], {
    cwd: ROOT,
    stdio: "inherit",
  });
}

p.note(
  [
    `Layout: ${layoutId}  ${existingEntry.score} -> ${ema.score} (n=${ema.sampleCount}, alpha=${ema.alpha})`,
    cleanFriction ? `Candidate constraint tracked: "${cleanFriction}"` : "No new friction logged.",
    winnerEntry ? `Promoted Proven Winner: ${winnerEntry.id} & rebuilt catalog.` : "No new Proven Winner promoted.",
    `Rollback anytime: npm run studio:debrief -- --rollback`,
  ].join("\n"),
  "Saved Atomically"
);
  p.outro("Sermon Studio memory updated for next Sunday!");
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await runDebriefCli();
}
