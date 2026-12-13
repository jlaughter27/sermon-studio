#!/usr/bin/env node
/**
 * Sound-First Cinematic Micro-Film Beat Compiler (`npm run film:score -- <audio-or-script> [--out=decks/my-film.json]`)
 *
 * Modes:
 *   1. Audio Input (`.mp3`, `.wav`, `.m4a`):
 *      Runs local `faster-whisper` on Apple Silicon M2 Max ($0 cost) to extract exact phrase/sentence
 *      timestamps and automatically generates a ready-to-render `MicroFilmSpec` JSON storyboard!
 *   2. Script Input (`.md`, `.txt`):
 *      Parses `[SHOT ...]` / paragraph beats into a `MicroFilmSpec` JSON with natural reading cadence
 *      (145 WPM + reverent breathing pauses) and prints ready-to-run `gemini-api tts` & `lyria-3.5` commands
 *      (never spending paid API credits without explicit user execution).
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { STUDIO_ROOT, resolveBin } from "./lib/active-deck.mjs";

const args = process.argv.slice(2);
const inputArg = args.find((a) => !a.startsWith("--"));
const outRel = args.find((a) => a.startsWith("--out="))?.split("=")[1] ?? "decks/micro-film-scored.json";
const fps = Number(args.find((a) => a.startsWith("--fps="))?.split("=")[1] ?? 30);

if (!inputArg) {
  console.log("Usage: npm run film:score -- <voiceover.wav | script.md> [--out=decks/my-film.json]");
  process.exit(1);
}

const fullIn = path.resolve(STUDIO_ROOT, inputArg);
if (!fs.existsSync(fullIn)) {
  console.error(`Input file not found: ${fullIn}`);
  process.exit(1);
}

const isAudio = /\.(wav|mp3|m4a|aac|flac|ogg)$/i.test(fullIn);
const defaultPlates = [
  "plates/bethlehem-lantern.jpg",
  "plates/cave-dawn.jpg",
  "plates/scholar-desk.jpg",
];
const cameraMoves = ["push-in", "truck-right", "pull-reveal", "crane-rise", "truck-left"];

let segments = [];

if (isAudio) {
  console.log(`🎙️  Aligning voiceover timestamps locally via faster-whisper (${path.basename(fullIn)})...`);
  const py = resolveBin("python3");
  const pyScript = `
import json, sys
from faster_whisper import WhisperModel
model = WhisperModel("base", device="cpu", compute_type="int8")
segs, _ = model.transcribe(sys.argv[1], word_timestamps=False)
out = [{"start": round(s.start, 3), "end": round(s.end, 3), "text": s.text.strip()} for s in segs if s.text.strip()]
print(json.dumps(out))
`;
  const stdout = execFileSync(py, ["-c", pyScript, fullIn], { encoding: "utf8" });
  segments = JSON.parse(stdout.trim());
} else {
  const raw = fs.readFileSync(fullIn, "utf8").trim();
  const paras = raw.split(/\n{2,}/).map((p) => p.replace(/\n+/g, " ").trim()).filter(Boolean);
  let cursorSec = 0;
  for (const text of paras) {
    const words = text.split(/\s+/).length;
    // Reverent 140 WPM cinematic narration pace + 1.4s visual breathing room
    const durSec = Math.max(4.0, Number(((words / 2.33) + 1.4).toFixed(2)));
    segments.push({ start: cursorSec, end: Number((cursorSec + durSec).toFixed(2)), text });
    cursorSec += durSec;
  }
}

const shots = segments.map((seg, i) => {
  const durFrames = Math.max(90, Math.round((seg.end - seg.start) * fps));
  return {
    id: `shot-${String(i + 1).padStart(2, "0")}`,
    kind: "depth-plate",
    durationFrames: durFrames,
    cameraMove: cameraMoves[i % cameraMoves.length],
    plate: defaultPlates[i % defaultPlates.length],
    focusFrom: i % 2 === 0 ? 0.25 : 0.78,
    focusTo: i % 2 === 0 ? 0.72 : 0.35,
    kicker: `ACT ${String(i + 1).padStart(2, "0")}`,
    caption: seg.text,
  };
});

const spec = {
  title: path.basename(fullIn, path.extname(fullIn)),
  grade: "golden-hour",
  letterbox: "none",
  audioSrc: isAudio ? path.relative(path.join(STUDIO_ROOT, "public"), fullIn).replace(/\\/g, "/") : undefined,
  transitionFrames: 24,
  shots,
};

const outFull = path.resolve(STUDIO_ROOT, outRel);
fs.mkdirSync(path.dirname(outFull), { recursive: true });
fs.writeFileSync(outFull, JSON.stringify(spec, null, 2) + "\n");
console.log(`✓ Generated ${shots.length}-shot cinematic storyboard → ${outRel}`);

if (!isAudio) {
  console.log(`\nOptional Voiceover & Score commands (run manually when ready to spend AI Studio credits):`);
  console.log(`  gemini-api tts -f "${fullIn}" -v Kore --out public/local/film-vo.wav`);
  console.log(`  gemini-api music "Warm solo cello and felt piano cinematic underscore, 68 BPM, reverent" --out public/local/film-score.wav`);
}
