#!/usr/bin/env node
/**
 * Character Bible & Consistent Puppet Rig Forger (`npm run char:forge -- --name=good-shepherd [--style=woodcut-storybook] [--confirm-cost]`)
 *
 * Establishes a locked Character Bible folder under `public/local/characters/<slug>/`
 * (gitignored private asset hygiene!) so a character stays 100% visually consistent across
 * every shot, week, and parable micro-film:
 *   - Writes `character.bible.json` (locked palette swatches, silhouette rules, and `<PuppetActor>` `customParts` schema)
 *   - In dry-run mode (default, $0 spent): prints the exact multi-turn `gemini-api image -m gemini-nano-banana-3`
 *     reference-locked turnaround commands (`--background transparent` + `-i` reference chaining).
 *   - With `--confirm-cost`: calls `gemini-api` CLI to generate the canonical transparent character sheet!
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { STUDIO_ROOT, resolveBin } from "./lib/active-deck.mjs";

const args = process.argv.slice(2);
const rawName = args.find((a) => a.startsWith("--name="))?.split("=")[1];
const style = args.find((a) => a.startsWith("--style="))?.split("=")[1] ?? "warm hand-inked woodcut storybook illustration, gouache texture, soft golden rim light";
const promptDesc = args.find((a) => !a.startsWith("--")) ?? "Biblical shepherd in woven earth-tone tunic and terracotta wool cloak";
const confirm = args.includes("--confirm-cost");

if (!rawName) {
  console.log('Usage: npm run char:forge -- "<character description>" --name=good-shepherd [--style="..."] [--confirm-cost]');
  process.exit(1);
}

const slug = rawName.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
const charDir = path.join(STUDIO_ROOT, "public/local/characters", slug);
fs.mkdirSync(charDir, { recursive: true });

const biblePath = path.join(charDir, "character.bible.json");
const sheetPath = path.join(charDir, "turnaround-sheet.png");

const turnaroundPrompt = [
  `Consistent 2D animation character turnaround & articulated part sheet for "${slug}": ${promptDesc}.`,
  `Art style: ${style}.`,
  "Layout: Clean separated full-body 3/4 view on left, side profile in center, and separated articulated parts (torso, head, cloak, left arm, right arm) on right with generous spacing for clean cutout rigging.",
  "Transparent or pure solid neutral background, even studio illumination, ZERO text, ZERO watermarks.",
].join(" ");

const bible = {
  characterId: slug,
  createdAt: new Date().toISOString(),
  description: promptDesc,
  lockedStyle: style,
  turnaroundImage: `local/characters/${slug}/turnaround-sheet.png`,
  recommendedPuppetConfig: {
    archetype: "custom",
    storybook12fps: true,
    customParts: [
      { id: "cloak", src: `local/characters/${slug}/cloak.png`, width: 140, height: 190, pivotX: 0.5, pivotY: 0.12, offsetX: -8, offsetY: -158, role: "cloak", phaseLag: 0.65, ampDeg: 6 },
      { id: "torso", src: `local/characters/${slug}/torso.png`, width: 110, height: 165, pivotX: 0.5, pivotY: 0.85, offsetX: 0, offsetY: -20, role: "torso", phaseLag: 0, ampDeg: 1.5 },
      { id: "head", src: `local/characters/${slug}/head.png`, width: 64, height: 72, pivotX: 0.5, pivotY: 0.88, offsetX: 2, offsetY: -168, role: "head", phaseLag: 0.2, ampDeg: 3 },
      { id: "arm-front", src: `local/characters/${slug}/arm-front.png`, width: 48, height: 92, pivotX: 0.25, pivotY: 0.15, offsetX: 12, offsetY: -150, role: "front-limb", phaseLag: 0.3, ampDeg: 10 },
    ],
  },
};

fs.writeFileSync(biblePath, JSON.stringify(bible, null, 2) + "\n");
console.log(`✓ Wrote Character Bible manifest → public/local/characters/${slug}/character.bible.json`);

if (!confirm) {
  console.log("\nDRY RUN ($0 API credits spent).");
  console.log("To generate the reference-locked transparent character sheet with Nano Banana 3:");
  console.log(`  1. Re-run with --confirm-cost, OR run directly via gemini-api:`);
  console.log(
    `     gemini-api image ${JSON.stringify(turnaroundPrompt)} -m gemini-nano-banana-3 --background transparent --aspect-ratio 16:9 --out "${sheetPath}"`
  );
  console.log(`  2. Split denoised cutouts automatically:`);
  console.log(
    `     npm run ingest:cutouts -- --input "${charDir}" --out "${charDir}"`
  );
  process.exit(0);
}

const geminiBin = resolveBin("gemini-api");
execFileSync(
  geminiBin,
  [
    "image",
    turnaroundPrompt,
    "-m",
    "gemini-nano-banana-3",
    "--background",
    "transparent",
    "--aspect-ratio",
    "16:9",
    "--out",
    sheetPath,
  ],
  { stdio: "inherit" }
);
console.log(`✓ Forged transparent Character Sheet → ${sheetPath}`);
