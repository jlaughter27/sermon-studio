#!/usr/bin/env node
/**
 * Sunday retro: what this church loved and never wants again, kept where every new build reads it.
 *
 *   npm run retro:show [-- --last=5]
 *   npm run retro:add -- --landed="…" --missed="…" [--never="rule one | rule two"] [--keep=SP2-07,SP2-09 --why="…"] [--notes="…"] [--deck=<id>]
 *   npm run retro:promote -- <rule-id>      only after the pastor says the rule should always apply
 *
 * retro:add appends one entry to studio-memory/retro-log.jsonl. Each "never" item becomes a candidate
 * rule in studio-memory/taste.json (counted each time it comes up again). Each kept slide's held
 * frame is saved to studio-memory/retro-frames/. Every change to taste.json is snapshotted first in
 * studio-memory/taste.history.jsonl, the same history `npm run studio:debrief -- --rollback` restores.
 * The retro log and frames are this church's own: share copies leave them out.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { STUDIO_ROOT, getActiveDeckInfo } from "./lib/active-deck.mjs";
import { findFfmpeg } from "./lib/runtime.mjs";

const MEMORY = path.join(STUDIO_ROOT, "studio-memory");
const LOG = path.join(MEMORY, "retro-log.jsonl");
const FRAMES = path.join(MEMORY, "retro-frames");
const TASTE = path.join(MEMORY, "taste.json");
const HISTORY = path.join(MEMORY, "taste.history.jsonl");

const [command, ...rest] = process.argv.slice(2);
const flag = (name) => rest.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const fail = (m) => {
  console.error(`\n✗ ${m}\n`);
  process.exit(1);
};
const today = () => new Date().toISOString().slice(0, 10);
const rel = (p) => path.relative(STUDIO_ROOT, p);
const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const writeJsonAtomic = (p, data) => {
  const tmp = `${p}.tmp.${process.pid}`;
  fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`);
  fs.renameSync(tmp, p);
};
const snapshotTaste = (taste, reason) => fs.appendFileSync(HISTORY, `${JSON.stringify({ savedAt: new Date().toISOString(), reason, snapshot: taste })}\n`);
const ruleId = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
const readLog = () => (fs.existsSync(LOG) ? fs.readFileSync(LOG, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);

/** The governing image, from the deck's design brief (the chosen direction), if there is one. */
const governingImage = (deckId) => {
  const brief = path.join(STUDIO_ROOT, "manuscripts", `${deckId}.design.md`);
  if (!fs.existsSync(brief)) return null;
  const text = fs.readFileSync(brief, "utf8");
  const m =
    text.match(/\*\*Chosen:?\*\*:?\s*([^\n]{4,200})/i) ??
    text.match(/^#+\s*governing image[^\n]*\n+\s*([^\n#][^\n]{3,300})/im) ??
    text.match(/governing image[^:\n]*:\s*\**([^\n*]{4,200})/i);
  if (!m) return null;
  const line = m[1].replace(/\*\*/g, "").trim();
  return line.length > 160 ? `${line.slice(0, 157).replace(/\s+\S*$/, "")}…` : line;
};

/** Saves the held (last) frame of a slide's exported clip; returns its path or null. */
const saveHeldFrame = (deckId, slideId) => {
  const pack = path.join(STUDIO_ROOT, "out/sunday-pack", deckId);
  if (!fs.existsSync(pack)) return null;
  const clip = fs.readdirSync(pack).find((f) => /\.(mp4|mov)$/i.test(f) && (f.includes(`-${slideId}-`) || f.includes(`-${slideId}.`)));
  if (!clip) return null;
  fs.mkdirSync(FRAMES, { recursive: true });
  const out = path.join(FRAMES, `${today()}-${deckId}-${slideId}.jpg`);
  execFileSync(findFfmpeg(), ["-v", "error", "-y", "-sseof", "-0.05", "-i", path.join(pack, clip), "-frames:v", "1", "-vf", "scale=960:-2", "-q:v", "3", out], { stdio: "ignore" });
  return fs.existsSync(out) ? out : null;
};

if (command === "add") {
  const landed = flag("landed")?.trim();
  const missed = flag("missed")?.trim();
  if (!landed && !missed) fail('Say what landed and what missed:  npm run retro:add -- --landed="…" --missed="…"');
  const deckId = flag("deck") ?? getActiveDeckInfo().deckId;
  const never = (flag("never") ?? "").split("|").map((s) => s.trim()).filter(Boolean);
  const keepIds = (flag("keep") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const keep = keepIds.map((id) => {
    const frame = saveHeldFrame(deckId, id);
    if (!frame) console.log(`! No exported clip found for ${id} in out/sunday-pack/${deckId}/; kept the note without a frame.`);
    return { slide: id, frame: frame ? rel(frame) : null };
  });
  const entry = { date: today(), deck: deckId, governingImage: governingImage(deckId), landed: landed ?? null, missed: missed ?? null, never, keep, why: flag("why")?.trim() ?? null, notes: flag("notes")?.trim() ?? null };
  fs.mkdirSync(MEMORY, { recursive: true });
  fs.appendFileSync(LOG, `${JSON.stringify(entry)}\n`);

  if (never.length) {
    const taste = readJson(TASTE);
    snapshotTaste(structuredClone(taste), `retro:${deckId}`);
    taste.candidateConstraints ??= [];
    for (const rule of never) {
      const id = ruleId(rule);
      const known = taste.candidateConstraints.find((c) => c.id === id || c.rule.toLowerCase() === rule.toLowerCase());
      if (known) {
        known.count = (known.count ?? 1) + 1;
        known.lastSeen = today();
      } else if (!(taste.hardConstraints ?? []).some((c) => c.id === id)) {
        taste.candidateConstraints.push({ id, rule, count: 1, firstSeen: today(), lastSeen: today(), source: "retro" });
      }
    }
    taste.updatedAt = today();
    writeJsonAtomic(TASTE, taste);
  }
  console.log(`\n✓ Retro saved for ${deckId} → ${rel(LOG)}`);
  for (const k of keep) if (k.frame) console.log(`  kept ${k.slide}: ${k.frame}`);
  if (never.length) console.log(`  ${never.length} "never again" note(s) recorded as candidate rules in studio-memory/taste.json`);
  console.log("  Next build: npm run retro:show is read before dreaming.\n");
  process.exit(0);
}

if (command === "promote") {
  const id = rest.find((a) => !a.startsWith("--"));
  if (!id) fail("Which rule?  npm run retro:promote -- <rule-id>   (ids are listed by npm run retro:show)");
  const taste = readJson(TASTE);
  const cand = (taste.candidateConstraints ?? []).find((c) => c.id === id);
  if (!cand) fail(`No candidate rule "${id}". Run  npm run retro:show  to see them.`);
  snapshotTaste(structuredClone(taste), `retro:promote:${id}`);
  taste.hardConstraints = [...(taste.hardConstraints ?? []), { id: cand.id, rule: cand.rule, check: "pastorRule" }];
  taste.candidateConstraints = taste.candidateConstraints.filter((c) => c.id !== id);
  taste.updatedAt = today();
  writeJsonAtomic(TASTE, taste);
  console.log(`\n✓ "${cand.rule}" is now a standing rule (studio-memory/taste.json hardConstraints, check "pastorRule").\n`);
  process.exit(0);
}

if (command === "show" || !command) {
  const last = Number(flag("last")) || 5;
  const log = readLog();
  const taste = fs.existsSync(TASTE) ? readJson(TASTE) : {};
  console.log(`\nWhat this church has said after Sundays (${log.length} retro${log.length === 1 ? "" : "s"})`);
  if (!log.length) console.log("  None yet. After a Sunday, ask the pastor what landed and what missed, then  npm run retro:add");
  for (const e of log.slice(-last).reverse()) {
    console.log(`\n  ${e.date} · ${e.deck}${e.governingImage ? ` · image: ${e.governingImage}` : ""}`);
    if (e.landed) console.log(`    landed: ${e.landed}`);
    if (e.missed) console.log(`    missed: ${e.missed}`);
    for (const n of e.never ?? []) console.log(`    never:  ${n}`);
    for (const k of e.keep ?? []) console.log(`    kept:   ${k.slide}${k.frame ? ` (${k.frame})` : ""}${e.why ? ` — ${e.why}` : ""}`);
    if (e.notes) console.log(`    notes:  ${e.notes}`);
  }
  const rules = (taste.hardConstraints ?? []).filter((c) => c.check === "pastorRule" || c.check === "manualDebrief");
  if (rules.length) {
    console.log("\n  Standing rules from the pastor:");
    for (const r of rules) console.log(`    · ${r.rule}`);
  }
  const cands = [...(taste.candidateConstraints ?? [])].sort((a, b) => (b.count ?? 1) - (a.count ?? 1));
  if (cands.length) {
    console.log("\n  Things to avoid (not yet standing rules):");
    for (const c of cands) {
      const ask = (c.count ?? 1) >= 2 ? `  ← said ${c.count} times: ask whether to make it a rule (npm run retro:promote -- ${c.id})` : "";
      console.log(`    · ${c.rule}${ask}`);
    }
  }
  console.log("");
  process.exit(0);
}

fail("Commands: retro:show | retro:add | retro:promote");
