/**
 * Custom builds: which slides have their own designed scene, and which words must be on screen.
 * Plain functions, no rendering, so the reader, the deck check and the size check share one answer.
 */
import fs from "node:fs";
import path from "node:path";

/** "SP2-07-The-valley-is-not" → "SP2-07". Stable when the words on a slide are edited. */
export const sceneIdFor = (slideId) => String(slideId).split("-").slice(0, 2).join("-");

/** Every scene id registered in src/bespoke/registry.ts or in a series folder's index.ts. */
export function registeredSceneIds(root) {
  const files = [path.join(root, "src/bespoke/registry.ts")];
  const bespokeDir = path.join(root, "src/bespoke");
  if (fs.existsSync(bespokeDir)) {
    for (const entry of fs.readdirSync(bespokeDir, { withFileTypes: true })) {
      if (entry.isDirectory()) files.push(path.join(bespokeDir, entry.name, "index.ts"));
    }
  }
  const ids = new Set();
  for (const file of files) {
    if (!fs.existsSync(file)) continue;
    for (const match of fs.readFileSync(file, "utf8").matchAll(/^\s*"([^"\n]+)"\s*:/gm)) ids.add(match[1]);
  }
  return ids;
}

/** Fields that carry the preacher's words (from the slide plan) on a deck slide. */
const WORD_FIELDS = ["kicker", "headline", "script", "body", "author", "reference", "leftTitle", "leftScript", "rightTitle", "rightScript"];

/** The pieces of text a slide must show, each as written in the plan. */
export function wordsOnSlide(slide) {
  const pieces = [];
  for (const field of WORD_FIELDS) {
    if (typeof slide?.[field] === "string" && slide[field].trim()) pieces.push({ field, text: slide[field] });
  }
  for (const [i, point] of (Array.isArray(slide?.points) ? slide.points : []).entries()) {
    if (point?.title) pieces.push({ field: `points[${i}].title`, text: point.title });
    if (point?.body && point.body !== point.title) pieces.push({ field: `points[${i}].body`, text: point.body });
  }
  return pieces;
}

/** Lower-case words, curly apostrophes straightened, emphasis stars and punctuation dropped. */
export const wordTokens = (text) =>
  String(text ?? "")
    .toLowerCase()
    .replace(/[’‘ʼ]/g, "'")
    .replace(/\*/g, "")
    .match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*/gu) ?? [];

/**
 * Checks that every word of `expected` appears on screen, in order. Design words placed between
 * them (an accent, a label) are fine; a word that is missing, changed or moved is not.
 * Returns null when everything is there, otherwise the first word that could not be found.
 */
export function firstMissingWord(expected, shownTexts) {
  const want = wordTokens(expected);
  const have = wordTokens(shownTexts.join(" "));
  let j = 0;
  for (let i = 0; i < want.length; i++) {
    while (j < have.length && have[j] !== want[i]) j++;
    if (j >= have.length) return { word: want[i], index: i, of: want.length };
    j++;
  }
  return null;
}
