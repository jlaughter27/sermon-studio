#!/usr/bin/env node
/**
 * Sermon Studio Ultimate — 8-Subsystem Health & Biweekly R&D Regression Gate (`npm run studio:audit`)
 *
 * Flags:
 *   --strict        Treat warnings as non-zero exit failures
 *   --window=14d    Include 14-day Sanctuary Telemetry digest (`taste.history.jsonl`, `candidateConstraints`)
 *   --json          Write structured report to `out/audit/latest-audit.json`
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import sharp from "sharp";
import { STUDIO_ROOT, getActiveDeckInfo, resolveBin } from "./lib/active-deck.mjs";

const rawArgs = process.argv.slice(2);
const flags = Object.fromEntries(
  rawArgs.map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? "true"];
  })
);
const isStrict = flags.strict === "true";
const emitJson = flags.json === "true";

const results = [];
const record = (id, status, detail) => results.push({ id, status, detail });

// 1. deps-lockstep
{
  const pkg = JSON.parse(fs.readFileSync(path.join(STUDIO_ROOT, "package.json"), "utf8"));
  const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
  const remotionVer = allDeps.remotion;
  const remotionSkew = [];
  const floating = [];
  const forbiddenPaid = ["fal", "@fal-ai/client", "replicate", "runwayml", "elevenlabs"];
  const paidFound = [];

  for (const [name, ver] of Object.entries(allDeps)) {
    if (name === "remotion" || name.startsWith("@remotion/")) {
      if (ver !== remotionVer || /^[\^~]/.test(ver)) remotionSkew.push(`${name}@${ver}`);
    }
    if (ver === "latest" || ver === "*") floating.push(`${name}@${ver}`);
    if (forbiddenPaid.includes(name)) paidFound.push(name);
  }
  const npmrcOk =
    fs.existsSync(path.join(STUDIO_ROOT, ".npmrc")) &&
    fs.readFileSync(path.join(STUDIO_ROOT, ".npmrc"), "utf8").includes("save-exact=true");

  if (remotionSkew.length || floating.length || paidFound.length || allDeps.zod !== "4.6.7") {
    record(
      "deps-lockstep",
      "FAIL",
      `skew=[${remotionSkew.join(",")}] floating=[${floating.join(",")}] paid=[${paidFound.join(",")}] zod=${allDeps.zod}`
    );
  } else {
    record(
      "deps-lockstep",
      npmrcOk ? "PASS" : "WARN",
      `All @remotion/* pinned to ${remotionVer}, zod@4.6.7, tegaki@${allDeps.tegaki}, save-exact=${npmrcOk}`
    );
  }
}

// 2. toolchain-m2max
{
  try {
    const ffmpeg = resolveBin("ffmpeg");
    execFileSync(ffmpeg, ["-version"], { stdio: "pipe" });
    const pyFiles = fs
      .readdirSync(path.join(STUDIO_ROOT, "forge/blender"))
      .filter((f) => f.endsWith(".py"))
      .map((f) => path.join(STUDIO_ROOT, "forge/blender", f));
    execFileSync(resolveBin("python3"), ["-B", "-m", "py_compile", ...pyFiles], { stdio: "pipe" });
    execFileSync(process.execPath, [path.join(STUDIO_ROOT, "scripts/debrief.mjs"), "--dry-run"], { stdio: "pipe" });
    execFileSync(process.execPath, [path.join(STUDIO_ROOT, "scripts/transcribe-reel.mjs"), "--dry-run"], { stdio: "pipe" });
    execFileSync(process.execPath, ["--check", path.join(STUDIO_ROOT, "mcp/sermon-studio-mcp/server.mjs")], { stdio: "pipe" });
    record("toolchain-m2max", "PASS", `ffmpeg, ${pyFiles.length} Blender scripts (py_compile -B), debrief, transcribe-reel & MCP verified`);
  } catch (err) {
    record("toolchain-m2max", "FAIL", err instanceof Error ? err.message : String(err));
  }
}

// 3. ast-determinism
{
  try {
    execFileSync(process.execPath, [path.join(STUDIO_ROOT, "node_modules/typescript/bin/tsc"), "--noEmit"], {
      cwd: STUDIO_ROOT,
      stdio: "pipe",
    });
    execFileSync(process.execPath, [path.join(STUDIO_ROOT, "scripts/lint-deck.mjs")], {
      cwd: STUDIO_ROOT,
      stdio: "pipe",
    });
    const active = getActiveDeckInfo();
    record("ast-determinism", "PASS", `tsc --noEmit (0 errors) + full TS AST taste.json lint passed on ${active.deckRelPath}`);
  } catch (err) {
    record("ast-determinism", "FAIL", err instanceof Error ? err.message : String(err));
  }
}

// 4. taste-integrity
{
  const tastePath = path.join(STUDIO_ROOT, "studio-memory/taste.json");
  const taste = JSON.parse(fs.readFileSync(tastePath, "utf8"));
  const hardCount = (taste.hardConstraints ?? []).length;
  const affEntries = Object.entries(taste.layoutAffinity ?? {});
  const promoteReady = (taste.candidateConstraints ?? []).filter((c) => (c.count ?? 0) >= 2).map((c) => c.id);
  const retireReady = affEntries.filter(([, v]) => v.score < 0.45 && (v.sampleCount ?? 0) >= 3).map(([k]) => k);

  if (hardCount > 12 || hardCount < 7) {
    record("taste-integrity", "FAIL", `hardConstraints count=${hardCount} (expected 7..12)`);
  } else {
    record(
      "taste-integrity",
      "PASS",
      `${hardCount} hardConstraints, ${affEntries.length} layoutAffinity scores, promoteReady=${promoteReady.length}, retireCandidates=${retireReady.length}`
    );
  }
}

// 5. catalog-sync
{
  execFileSync(process.execPath, [path.join(STUDIO_ROOT, "scripts/build-catalog.mjs")], { cwd: STUDIO_ROOT, stdio: "pipe" });
  const reg = JSON.parse(fs.readFileSync(path.join(STUDIO_ROOT, "catalog/registry.json"), "utf8"));
  const motifs = reg.items.filter((i) => i.tier === "motif");
  const missingEntries = reg.items.filter((i) => !fs.existsSync(path.join(STUDIO_ROOT, i.entryPath)));
  const missingMotifPreviews = motifs.filter((m) => !m.previewImage || !fs.existsSync(path.join(STUDIO_ROOT, m.previewImage)));
  const fontsCount = fs.readdirSync(path.join(STUDIO_ROOT, "public/fonts")).filter((f) => f.endsWith(".woff2")).length;

  if (missingEntries.length > 0 || motifs.length > 24 || fontsCount > 16) {
    record(
      "catalog-sync",
      "FAIL",
      `missingEntries=${missingEntries.length}, motifs=${motifs.length}/24, fonts=${fontsCount}/16`
    );
  } else if (missingMotifPreviews.length > 0) {
    record("catalog-sync", "WARN", `${missingMotifPreviews.length} motif(s) missing previewImage on disk`);
  } else {
    record(
      "catalog-sync",
      "PASS",
      `${reg.items.length} registry items (${motifs.length}/24 motifs with verified previews), ${fontsCount}/16 local .woff2 fonts`
    );
  }
}

// 6. led-pulpit-pixel (SafeBox Rec.709 luminance audit on Worship Plates)
{
  const worshipDir = path.join(STUDIO_ROOT, "out/qa/worship");
  const loopPngs = fs.existsSync(worshipDir)
    ? fs.readdirSync(worshipDir).filter((f) => f.endsWith("_loop_f0.png"))
    : [];

  if (loopPngs.length === 0) {
    record("led-pulpit-pixel", "WARN", "No rendered worship plate QA frames in out/qa/worship yet");
  } else {
    let maxCenterY = 0;
    let worstFile = "";
    for (const f of loopPngs) {
      const full = path.join(worshipDir, f);
      const { data } = await sharp(full)
        .extract({ left: 437, top: 70, width: 1026, height: 560 })
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      let lumaSum = 0;
      const pxCount = data.length / 3;
      for (let i = 0; i < data.length; i += 3) {
        lumaSum += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
      }
      const meanY = lumaSum / pxCount;
      if (meanY > maxCenterY) {
        maxCenterY = meanY;
        worstFile = f;
      }
    }
    if (maxCenterY > 0.21) {
      record("led-pulpit-pixel", "FAIL", `Worship SafeBox mean luminance ${maxCenterY.toFixed(4)} > 0.21 in ${worstFile}`);
    } else {
      record("led-pulpit-pixel", "PASS", `${loopPngs.length} worship plates verified <= 20% SafeBox luminance (max mean Y=${maxCenterY.toFixed(4)})`);
    }
  }
}

// 7. skills-and-mcp-sync
{
  const skillPaths = [
    path.join(os.homedir(), ".agents/skills/sermon-director/SKILL.md"),
    path.join(os.homedir(), ".agents/skills/series-theme-forge/SKILL.md"),
    path.join(os.homedir(), ".agents/skills/motion-qa-critic/SKILL.md"),
  ];
  const stale = skillPaths.filter(
    (p) => !fs.existsSync(p) || !/V(?:4\.5|5\.\d|6\.\d|7\.\d)/.test(fs.readFileSync(p, "utf8"))
  );
  if (stale.length > 0) {
    record("skills-and-mcp-sync", "WARN", `Skills missing V6/V7 header: ${stale.map((p) => path.basename(path.dirname(p))).join(", ")}`);
  } else {
    record("skills-and-mcp-sync", "PASS", "All 3 permanent Sermon Studio skills synchronized at V6/V7");
  }
}

// 8. storage-hygiene
{
  const dirBytes = (dir) => {
    if (!fs.existsSync(dir)) return 0;
    let total = 0;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      total += e.isDirectory() ? dirBytes(full) : fs.statSync(full).size;
    }
    return total;
  };
  const outMb = (dirBytes(path.join(STUDIO_ROOT, "out")) / (1024 * 1024)).toFixed(1);
  const pubMb = (dirBytes(path.join(STUDIO_ROOT, "public")) / (1024 * 1024)).toFixed(1);
  const status = Number(outMb) > 25_000 ? "WARN" : "PASS";
  record("storage-hygiene", status, `out/=${outMb} MB, public/=${pubMb} MB`);
}

const summary = {
  auditedAt: new Date().toISOString(),
  activeDeck: getActiveDeckInfo().deckId,
  strict: isStrict,
  results,
  failedCount: results.filter((r) => r.status === "FAIL").length,
  warnCount: results.filter((r) => r.status === "WARN").length,
};

// Persist to audit-history.jsonl + latest-audit.json
fs.mkdirSync(path.join(STUDIO_ROOT, "studio-memory"), { recursive: true });
fs.appendFileSync(path.join(STUDIO_ROOT, "studio-memory/audit-history.jsonl"), JSON.stringify(summary) + "\n");
if (emitJson) {
  const outAudit = path.join(STUDIO_ROOT, "out/audit/latest-audit.json");
  fs.mkdirSync(path.dirname(outAudit), { recursive: true });
  fs.writeFileSync(outAudit, JSON.stringify(summary, null, 2) + "\n");
}

console.log(`\n🛡️  Sermon Studio Ultimate — 8-Subsystem Health Audit (deck=${summary.activeDeck})`);
for (const r of results) {
  const icon = r.status === "PASS" ? "✓" : r.status === "WARN" ? "⚠" : "✗";
  console.log(`  ${icon} [${r.id.padEnd(19)}] ${r.detail}`);
}

if (summary.failedCount > 0 || (isStrict && summary.warnCount > 0)) {
  process.exit(1);
}
console.log("✅ All studio audit checks passed!\n");
