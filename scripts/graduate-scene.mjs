#!/usr/bin/env node
/**
 * Sermon Studio Ultimate — Wildcard-to-Library Graduation CLI
 *
 * Promotes an approved bespoke scene from `series/<slug>/scenes/MyScene.tsx`
 * into a reusable library motif in `src/library/motifs/<name>/` with `meta.json`:
 *   - Automatically rewrites relative imports (`../../../src/...` -> `../../../...`)
 *   - Ensures an exported `<PascalName>Motif` symbol exists for `registry.generated.ts`
 *   - Rebuilds `catalog/registry.json`, `catalog/index.html` & `registry.generated.ts`
 *   - Verifies clean TypeScript compilation (`tsc --noEmit`) before succeeding!
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const srcArg = process.argv[2];
if (!srcArg) {
  console.error("Usage: node scripts/graduate-scene.mjs <source.tsx> --name=<slug> [--tier=motif|primitive]");
  process.exit(1);
}

const args = Object.fromEntries(
  process.argv.slice(3).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? "true"];
  })
);

const srcFull = path.resolve(ROOT, srcArg);
if (!fs.existsSync(srcFull)) {
  console.error(`Source file not found: ${srcFull}`);
  process.exit(1);
}

if (args.name !== undefined && !/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(args.name)) {
  console.error(`Invalid --name=${JSON.stringify(args.name)}. Use letters, digits, "_" or "-" only (max 80 characters, starting with a letter or digit).`);
  process.exit(1);
}
const slug =
  args.name ??
  path
    .basename(srcFull, path.extname(srcFull))
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .toLowerCase();
const tier = args.tier ?? "motif";
if (!["motif", "primitive"].includes(tier)) {
  console.error(`Invalid --tier="${tier}". Supported graduation tiers: motif | primitive.`);
  process.exit(1);
}

const folderMap = { motif: "motifs", primitive: "primitives" };
const destDir = path.join(ROOT, "src/library", folderMap[tier], slug);
const destEntry = path.join(destDir, "index.tsx");
fs.mkdirSync(destDir, { recursive: true });

// Rewrite relative imports so moving from series/<slug>/scenes/ into src/library/motifs/<slug>/ never breaks paths!
const srcDir = path.dirname(srcFull);
let code = fs.readFileSync(srcFull, "utf8");
code = code.replace(/(from\s+["'])(\.[^"']+)(["'])/g, (full, pre, relSpec, post) => {
  const absTarget = path.resolve(srcDir, relSpec);
  let newRel = path.relative(destDir, absTarget).replace(/\\/g, "/");
  if (!newRel.startsWith(".")) newRel = "./" + newRel;
  return `${pre}${newRel}${post}`;
});

// Ensure a `*Motif` export exists when graduating a motif so `registry.generated.ts` picks it up!
if (tier === "motif" && !/export\s+(?:const|function)\s+[A-Za-z0-9_]+Motif\b|export\s*\{[^}]*\bas\s+[A-Za-z0-9_]+Motif\b/.test(code)) {
  const firstExport = code.match(/export\s+(?:const|function)\s+([A-Z][A-Za-z0-9_]*)\b/);
  if (!firstExport) {
    console.error(`No exported PascalCase React component found in ${srcArg}`);
    process.exit(1);
  }
  const pascalSlug = slug
    .split("-")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join("");
  code += `\nexport { ${firstExport[1]} as ${pascalSlug}Motif };\n`;
}

fs.writeFileSync(destEntry, code, "utf8");

const meta = {
  id: `${tier}:${slug}`,
  tier,
  complexityTier: tier === "motif" ? 3 : 2,
  title: slug
    .split("-")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" "),
  description: `Graduated from ${srcArg}`,
  entry: "index.tsx",
  status: "proven",
  emotions: ["awe", "editorial"],
  metaphors: [slug],
  bestFor: ["climax", "theological-metaphor"],
  pulpitSafety: { motionRisk: "medium", centerClear: true, maxLuminance: 0.28 },
  graduatedAt: new Date().toISOString().slice(0, 10),
};

fs.writeFileSync(path.join(destDir, "meta.json"), JSON.stringify(meta, null, 2) + "\n", "utf8");
console.log(`✓ Graduated ${srcArg} → src/library/${folderMap[tier]}/${slug}/`);

execFileSync(process.execPath, [path.join(ROOT, "scripts/build-catalog.mjs")], { stdio: "inherit" });
execFileSync(process.execPath, [path.join(ROOT, "node_modules/typescript/bin/tsc"), "--noEmit"], {
  cwd: ROOT,
  stdio: "inherit",
});
console.log("✓ Verified graduated module compiles with 0 TypeScript errors!");
