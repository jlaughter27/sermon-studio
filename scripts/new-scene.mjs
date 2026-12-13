#!/usr/bin/env node
/**
 * Start custom scenes for the active deck   (`npm run scene:new`)
 *
 *   npm run scene:new -- --slide=SP2-07     one slide (scene id or slide id)
 *   npm run scene:new -- --all              every custom slide that has no scene yet
 *
 * For a deck built with `npm run deck:from-manuscript -- <plan> --custom --select`. It writes
 *   src/bespoke/<deck>/theme.tsx      the series language every scene shares (once; then it is yours)
 *   src/bespoke/<deck>/<SCENE>.tsx    one starting scene per slide (never overwritten)
 *   src/bespoke/<deck>/index.ts       the list of scenes in that folder (rewritten each run; only files
 *                                     named like SP2-07.tsx are scenes, so shared drawing code can live in
 *                                     theme.tsx or any other file name)
 * and adds the folder to src/bespoke/registry.ts once.
 *
 * A starting scene already does the parts that must not go wrong: it takes the slide's words from
 * the slide plan (never typed into the scene), draws them with FitBlock inside the safe area at
 * this screen's minimum sizes, and moves with the motion library. The design itself (the visual
 * idea, the layout, what the motion means) is the job of the brief and the person building it.
 */
import fs from "node:fs";
import path from "node:path";
import { STUDIO_ROOT, getActiveDeckInfo } from "./lib/active-deck.mjs";
import { registeredSceneIds, sceneIdFor } from "./lib/scenes.mjs";

const argv = process.argv.slice(2);
const flag = (name) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const all = argv.includes("--all");
const wanted = flag("slide");
// --variants=A,B,C: start competing versions of one slide (pitch frames), named SP2-09@A.tsx …
const variants = (flag("variants") ?? "").split(",").map((v) => v.trim().toUpperCase()).filter(Boolean);
if (variants.length && (all || !wanted)) {
  console.error("\n✗ --variants needs one --slide (for example  --slide=SP2-09 --variants=A,B,C)\n");
  process.exit(1);
}
if (variants.some((v) => !/^[A-Z]$/.test(v))) {
  console.error("\n✗ Variants are single letters:  --variants=A,B,C\n");
  process.exit(1);
}
const fail = (message) => {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
};
if (!all && !wanted) fail("Say which scene to start:  npm run scene:new -- --slide=SP2-07   or   --all");

const deck = getActiveDeckInfo();
const deckId = String(deck.deckId ?? "").trim();
if (!deckId || !/^[a-z0-9-]+$/.test(deckId)) fail(`The active deck has no usable deckId ("${deckId}").`);
const custom = deck.slides.filter((s) => s.layout === "bespoke-scene" && s.kitLayout);
if (custom.length === 0) fail("The active deck has no custom slides. Build it with  npm run deck:from-manuscript -- manuscripts/<name>.plan.md --custom --select");

const registered = registeredSceneIds(STUDIO_ROOT);
const targets = all
  ? custom.filter((s) => !registered.has(String(s.bespokeSceneId)))
  : custom.filter((s) => s.bespokeSceneId === wanted || s.id === wanted || sceneIdFor(s.id) === wanted);
if (!all && targets.length === 0) fail(`No custom slide "${wanted}" in ${deckId}. Scene ids: ${custom.map((s) => s.bespokeSceneId).join(", ")}`);

const folder = path.join(STUDIO_ROOT, "src/bespoke", deckId);
fs.mkdirSync(folder, { recursive: true });
const componentName = (sceneId) => `Scene_${String(sceneId).replace(/[^A-Za-z0-9]+/g, "_")}`;
const firstWords = (s) => String(s.headline ?? s.body ?? s.leftTitle ?? s.kicker ?? s.points?.[0]?.title ?? "").replace(/\*/g, "").slice(0, 70);

// ── theme.tsx: the series language (written once) ────────────────────────────
const themeFile = path.join(folder, "theme.tsx");
if (!fs.existsSync(themeFile)) {
  fs.writeFileSync(
    themeFile,
    `import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { resolveTypeMinimums } from "../../core/churchConfig";
import { FONTS } from "../../core/fonts";
import { useMotion } from "../../core/motion";
import { useSafeBox } from "../../core/SafeBox";
import type { SlideSpec } from "../../core/schema";

/**
 * Series language for "${deckId}". Decide it in the design brief
 * (manuscripts/${deckId}.design.md), then set it here once. Every scene in this folder imports it,
 * so the whole message reads as one piece: same palette, same materials, same type, same motion feel.
 */
export const SERIES = {
  colors: {
    ground: "#15130f", // main background
    groundLight: "#f3ecdc", // the light surface, when a slide needs one
    ink: "#f3efe6", // text on the dark ground (warm white: pure #fff blooms on LED walls)
    inkOnLight: "#2a211a",
    accent: "#d7a85a", // the one colour that carries meaning across the series
  },
  fonts: {
    display: FONTS.DISPLAY, // titles and big statements
    text: FONTS.EDITORIAL, // scripture and sentences
    label: FONTS.MONO, // references, small labels
  },
};

/** Words a scene may receive. They come from the slide plan; scenes never type them. */
export type SceneProps = {
  kicker?: string;
  headline?: string;
  body?: string;
  reference?: string;
  showGuides?: boolean;
  slide?: SlideSpec;
};

/** The safe area and this screen's smallest readable sizes (from church.config.json). */
export const useType = () => {
  const { width, height } = useVideoConfig();
  return { mins: resolveTypeMinimums(width, height), box: useSafeBox() };
};

/** The series ground, drawn in code. Slow drift fades out by the last frame (m.rest). */
export const SeriesGround: React.FC<{ light?: boolean }> = ({ light = false }) => {
  const m = useMotion();
  const drift = Math.sin((m.frame / Math.max(1, m.fps)) * 0.35) * 18 * m.rest;
  const base = light ? SERIES.colors.groundLight : SERIES.colors.ground;
  return (
    <AbsoluteFill
      style={{
        background: \`radial-gradient(ellipse 70% 90% at \${50 + drift / 10}% 45%, \${light ? "#fffaf0" : "#2a241b"} 0%, \${base} 70%)\`,
      }}
    />
  );
};
`
  );
  console.log(`✓ ${path.relative(STUDIO_ROOT, themeFile)}   (series language: set palette and type from the design brief)`);
}

// ── one starting scene per slide ─────────────────────────────────────────────
const textBlock = (expr, label, role, opts = {}) => `<FitBlock
            text={${expr}}
            label="${label}"
            font={{ fontFamily: ${opts.font ?? "SERIES.fonts.text"}, fontWeight: ${opts.weight ?? 500} }}
            maxWidth={${opts.maxWidth ?? "box.width"}}
            maxHeight={${opts.maxHeight ?? "box.height * 0.62"}}
            minSize={mins.${role}}
            maxSize={${opts.maxSize ?? `mins.${role} * 2.4`}}
            ${opts.maxLines ? `maxLines={${opts.maxLines}}\n            ` : ""}color={SERIES.colors.ink}
            emphasisColor={SERIES.colors.accent}
            align="center"
          />`;

const wordsFor = (s) => {
  const id = s.bespokeSceneId;
  switch (s.kitLayout) {
    case "kit-title":
      return [
        `{props.kicker ? (\n          ${textBlock("props.kicker", `${id} kicker`, "kicker", { font: "SERIES.fonts.label", weight: 600, maxHeight: "mins.kicker * 1.6", maxSize: "mins.kicker * 1.3", maxLines: 1 })}\n        ) : null}`,
        textBlock('props.headline ?? ""', id, "title", { font: "SERIES.fonts.display", weight: 400, maxHeight: "box.height * 0.55", maxSize: "mins.title * 2.6" }),
        `{props.slide?.script ? (\n          ${textBlock("props.slide.script", `${id} script`, "statement", { maxHeight: "mins.statement * 1.6", maxSize: "mins.statement * 1.4", maxLines: 1 })}\n        ) : null}`,
      ];
    case "kit-scripture":
      return [textBlock('props.body ?? ""', id, "scripture"), `{props.reference ? (\n          ${textBlock("props.reference", `${id} reference`, "reference", { font: "SERIES.fonts.label", weight: 600, maxHeight: "mins.reference * 1.8", maxSize: "mins.reference * 1.3", maxLines: 1 })}\n        ) : null}`];
    case "kit-quote":
      return [textBlock('props.body ?? ""', id, "scripture"), `{props.slide?.author ? (\n          ${textBlock("props.slide.author", `${id} author`, "reference", { font: "SERIES.fonts.label", weight: 600, maxHeight: "mins.reference * 1.8", maxSize: "mins.reference * 1.3", maxLines: 1 })}\n        ) : null}`];
    case "kit-contrast":
      return ["leftTitle", "leftScript", "rightTitle", "rightScript"].map(
        (field) => `{props.slide?.${field} ? (\n          ${textBlock(`props.slide.${field}`, `${id} ${field}`, field.endsWith("Title") ? "statement" : "reference", { maxWidth: "box.width * 0.45", maxHeight: "box.height * 0.3" })}\n        ) : null}`
      );
    case "kit-points":
      return [
        `{props.kicker ? (\n          ${textBlock("props.kicker", `${id} kicker`, "kicker", { font: "SERIES.fonts.label", weight: 600, maxHeight: "mins.kicker * 1.6", maxSize: "mins.kicker * 1.3", maxLines: 1 })}\n        ) : null}`,
        `{(props.slide?.points ?? []).map((point, i) => (
          <div key={i}>
            ${textBlock("point.title", `${id} point ${"${i + 1}"}`, "statement", { maxHeight: "box.height * 0.18", maxSize: "mins.statement * 1.4", maxLines: 1 }).replace(`label="${id} point \${i + 1}"`, `label={\`${id} point \${i + 1}\`}`)}
            {point.body && point.body !== point.title ? (
              ${textBlock("point.body", `${id} point note`, "reference", { maxHeight: "box.height * 0.12", maxSize: "mins.reference * 1.4", maxLines: 2 })}
            ) : null}
          </div>
        ))}`,
      ];
    case "kit-blank":
      return [];
    default:
      return [textBlock('props.body ?? props.headline ?? ""', id, "statement", { font: "SERIES.fonts.display", weight: 400 })];
  }
};

let written = 0;
const jobs = variants.length ? targets.flatMap((s) => variants.map((v) => ({ s, id: `${s.bespokeSceneId}@${v}` }))) : targets.map((s) => ({ s, id: String(s.bespokeSceneId) }));
for (const { s, id: jobId } of jobs) {
  const id = jobId;
  const file = path.join(folder, `${id}.tsx`);
  if (fs.existsSync(file)) {
    console.log(`· ${path.relative(STUDIO_ROOT, file)} already exists (left as it is)`);
    continue;
  }
  const blocks = wordsFor(s);
  fs.writeFileSync(
    file,
    `import React from "react";
import { AbsoluteFill } from "remotion";
import { FitBlock } from "../../core/FitText";
import { useMotion } from "../../core/motion";
import { SafeBox } from "../../core/SafeBox";
import { SERIES, SeriesGround, useType, type SceneProps } from "./theme";

/**
 * ${id} — ${firstWords(s).replace(/\*\//g, "")}
 * (starting scene from the ${s.kitLayout} slide; fill these lines in from the design brief)
 *
 * Role in the message:  TODO — where this slide sits in the arc (setup, tension, turn, landing)
 * Visual idea:          TODO — born from this slide's own nouns and verbs, not a stock motif
 * Layout:               TODO — and how it differs from the slide before
 * Motion:               TODO — what the movement means; it settles within 3 s and holds still
 * Carries over:         TODO — what continues from the previous slide, what the next slide inherits
 */
export const ${componentName(id)}: React.FC<SceneProps> = (props) => {
  const m = useMotion();
  const { mins, box } = useType();
  // Words arrive from the slide plan through props. Never type them in this file.
  const arrive = m.move("text", { delay: 8 });

  return (
    <AbsoluteFill>
      <SeriesGround />
      {/* The visual idea goes here: drawn shapes, light, paper, structure. Large moving shapes
          use m.move("sheet" | "wall", { travelPx }) and <MotionBlur>; see CLAUDE.md section 2A. */}
      <SafeBox showGuides={props.showGuides}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: mins.reference,
            opacity: arrive.p,
            transform: \`translateY(\${(1 - arrive.p) * 18}px)\`,
          }}
        >
          ${blocks.join("\n          ") || "{null}"}
        </div>
      </SafeBox>
    </AbsoluteFill>
  );
};
`
  );
  written++;
  console.log(`✓ ${path.relative(STUDIO_ROOT, file)}`);
}

// ── index.ts: every scene in this folder ─────────────────────────────────────
// Scene files are named by scene id (e.g. SP2-07.tsx). Any other file (theme.tsx, shared.tsx,
// parts/…) is a helper and is not registered.
const SCENE_FILE = /^[A-Z0-9]+-\d{2,3}(@[A-Z])?\.tsx$/;
const sceneFiles = fs
  .readdirSync(folder)
  .filter((f) => SCENE_FILE.test(f))
  .map((f) => f.replace(/\.tsx$/, ""))
  .sort();
fs.writeFileSync(
  path.join(folder, "index.ts"),
  `// Written by \`npm run scene:new\`: every scene file in this folder, by scene id. Rewritten each run.
${sceneFiles.map((id) => `import { ${componentName(id)} } from "./${id}";`).join("\n")}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const SCENES: Record<string, React.FC<any>> = {
${sceneFiles.map((id) => `  "${id}": ${componentName(id)},`).join("\n")}
};
`
);

// ── registry.ts: add this folder once ────────────────────────────────────────
const registryFile = path.join(STUDIO_ROOT, "src/bespoke/registry.ts");
let registry = fs.readFileSync(registryFile, "utf8");
const ns = `${deckId.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase()).replace(/^\d+/, "")}Scenes`;
const importLine = `import { SCENES as ${ns} } from "./${deckId}";`;
if (!registry.includes(importLine)) {
  const opener = registry.match(/export const BESPOKE_SCENE_REGISTRY[^=]*=\s*\{\n/);
  if (!opener) fail("Could not find BESPOKE_SCENE_REGISTRY in src/bespoke/registry.ts to add this folder.");
  const lastImportEnd = [...registry.matchAll(/^import[\s\S]*?;\n/gm)].pop();
  const at = lastImportEnd ? lastImportEnd.index + lastImportEnd[0].length : 0;
  registry = `${registry.slice(0, at)}${importLine}\n${registry.slice(at)}`;
  registry = registry.replace(opener[0], `${opener[0]}  // ${deckId} (custom build, see src/bespoke/${deckId}/)\n  ...${ns},\n`);
  fs.writeFileSync(registryFile, registry);
  console.log(`✓ src/bespoke/registry.ts now includes src/bespoke/${deckId}/`);
}

console.log(`\n${written} scene file(s) started in src/bespoke/${deckId}/. Design each one from the brief, then  npm run deck:fit  and look at the contact sheet.\n`);
