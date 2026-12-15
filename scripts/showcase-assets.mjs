#!/usr/bin/env node
/**
 * Fetches the scanned textures and photographed skies the Blender showcase films use.
 *
 *   npm run showcase:assets            # everything (about 110 MB)
 *   npm run showcase:assets -- --only=sandstone_blocks_08,spruit_sunrise
 *
 * All come from Poly Haven (https://polyhaven.com), CC0 public domain. They land in
 * blender-showcase/assets/<asset>/ (kept out of git). You only need them to re-render a film:
 * the finished films ship in public/showcase/blender/.
 */
import fs from "node:fs";
import path from "node:path";
import { STUDIO_ROOT } from "./lib/active-deck.mjs";

/** Which film uses what. Textures fetch colour, normal, roughness and height at 2K; skies a 2K .hdr. */
export const ASSETS = {
  medieval_blocks_03: { kind: "texture", film: "b2_restored" },
  spruit_sunrise: { kind: "hdri", film: "b2_restored" },
  forest_ground_04: { kind: "texture", film: "b2_restored, b6_creation" },
  coast_sand_01: { kind: "texture", film: "b6_creation" },
  kloppenheim_06_puresky: { kind: "hdri", film: "b6_creation" },
  // for the planned Cycles versions of B1, B3 and B4
  rustic_stone_wall_02: { kind: "texture", film: "b1_light" },
  sandstone_blocks_08: { kind: "texture", film: "b1_light" },
  kloppenheim_07_puresky: { kind: "hdri", film: "b3_still" },
  bark_brown_02: { kind: "texture", film: "b4_seed" },
  dikhololo_night: { kind: "hdri", film: "b4_seed" },
};
const MAPS = [
  ["Diffuse", "jpg", "diff"],
  ["nor_gl", "jpg", "nor_gl"],
  ["Rough", "jpg", "rough"],
  ["Displacement", "png", "disp"],
];
const HEADERS = { "User-Agent": "sermon-studio-showcase-assets" };
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",");
const root = path.join(STUDIO_ROOT, "blender-showcase/assets");

async function fetchTo(url, file) {
  if (fs.existsSync(file) && fs.statSync(file).size > 0) return 0;
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(file, buf);
  return buf.length;
}

let total = 0;
for (const [id, { kind }] of Object.entries(ASSETS)) {
  if (only && !only.includes(id)) continue;
  const dir = path.join(root, id);
  fs.mkdirSync(dir, { recursive: true });
  const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers: HEADERS });
  if (!res.ok) {
    console.error(`✗ ${id}: Poly Haven answered ${res.status}`);
    process.exitCode = 1;
    continue;
  }
  const files = await res.json();
  const wanted = kind === "hdri" ? [[files.hdri?.["2k"]?.hdr?.url, `${id}_2k.hdr`]] : MAPS.map(([map, fmt, short]) => [files[map]?.["2k"]?.[fmt]?.url, `${id}_${short}_2k.${fmt}`]);
  for (const [url, name] of wanted) {
    if (!url) {
      console.error(`✗ ${id}: no ${name} on Poly Haven`);
      process.exitCode = 1;
      continue;
    }
    total += await fetchTo(url, path.join(dir, name));
  }
  console.log(`✓ ${id}`);
}
console.log(`Done: ${(total / 1e6).toFixed(1)} MB downloaded into blender-showcase/assets/ (Poly Haven, CC0).`);
