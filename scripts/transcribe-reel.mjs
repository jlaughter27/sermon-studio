#!/usr/bin/env node
/**
 * Sermon Studio Ultimate — Local Apple Silicon Audio Prep & MLX-Whisper Transcription
 *
 * Usage:
 *   npm run reel:transcribe -- path/to/sermon-clip.mp4 --slug=advent-peace-clip
 *   npm run reel:transcribe -- --dry-run
 *
 * Pipeline (zero paid APIs, 100% local on Apple Silicon):
 *   1. FFmpeg extracts a 48kHz uncompressed PCM WAV (`audio-48k.wav`) for Remotion <Audio>
 *      (eliminates MP3 encoder priming frame drift!).
 *   2. FFmpeg extracts a temp 16kHz mono PCM WAV for Whisper inference.
 *   3. Serial `uv run --with mlx-whisper` transcribes via `mlx-community/whisper-large-v3`
 *      with `word_timestamps=True` and calls `mx.metal.clear_cache()`.
 *   4. Writes Remotion `@remotion/captions` `Caption[]` JSON (`captions.json`),
 *      STRICTLY PRESERVING leading spaces on word tokens (never `.trim()`)!
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { resolveBin } from "./lib/active-deck.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const FFMPEG = resolveBin("ffmpeg");
const UV = resolveBin("uv");

const rawArgs = process.argv.slice(2);
const flags = Object.fromEntries(
  rawArgs
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const [k, v] = a.replace(/^--/, "").split("=");
      return [k, v ?? "true"];
    })
);
const positional = rawArgs.filter((a) => !a.startsWith("--"));

/**
 * Normalize Whisper word-timestamp segments into Remotion `Caption[]`.
 * CRITICAL: Never strip leading spaces — `@remotion/captions` uses leading spaces to join words.
 */
export function whisperResultToRemotionCaptions(whisperJson) {
  const captions = [];
  for (const seg of whisperJson.segments ?? []) {
    for (const w of seg.words ?? []) {
      const rawWord = String(w.word ?? "");
      if (!rawWord) continue;
      // Preserve leading space if present; ensure non-first words retain word boundary spacing
      const text = captions.length === 0 ? rawWord.trimStart() : rawWord;
      const startMs = Math.round(Number(w.start ?? 0) * 1000);
      const endMs = Math.max(startMs + 40, Math.round(Number(w.end ?? 0) * 1000));
      captions.push({
        text,
        startMs,
        endMs,
        timestampMs: Math.round((startMs + endMs) / 2),
        confidence: w.probability != null ? Number(Number(w.probability).toFixed(4)) : null,
      });
    }
  }
  return captions;
}

function runTranscribeCli() {
  if (flags["dry-run"] === "true") {
  const sampleWhisper = {
    segments: [
      {
        words: [
          { word: "Peace", start: 0.0, end: 0.42, probability: 0.99 },
          { word: " is", start: 0.42, end: 0.58, probability: 0.99 },
          { word: " not", start: 0.58, end: 0.84, probability: 0.98 },
          { word: " fragile.", start: 0.84, end: 1.45, probability: 0.97 },
        ],
      },
    ],
  };
  const captions = whisperResultToRemotionCaptions(sampleWhisper);
  const leadingSpaceOk = captions[1].text.startsWith(" ") && captions[3].text.startsWith(" ");
  if (!leadingSpaceOk) {
    console.error("✗ Leading space preservation failed!", captions);
    process.exit(1);
  }
  console.log(`✓ transcribe-reel dry-run passed (${captions.length} tokens, leading spaces preserved, ffmpeg=${FFMPEG})`);
  process.exit(0);
}

const inputPath = positional[0];
if (!inputPath || !fs.existsSync(inputPath)) {
  console.error("Usage: npm run reel:transcribe -- <audio-or-video-file> [--slug=my-reel] [--model=mlx-community/whisper-large-v3]");
  process.exit(1);
}

if (flags.slug !== undefined && !/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(flags.slug)) {
  console.error(`Invalid --slug=${JSON.stringify(flags.slug)}. Use letters, digits, "_" or "-" only (max 80 characters, starting with a letter or digit).`);
  process.exit(1);
}
const slug =
  flags.slug ??
  path
    .basename(inputPath, path.extname(inputPath))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const model = flags.model ?? "mlx-community/whisper-large-v3";
const outDir = path.join(ROOT, "public/reels", slug);
fs.mkdirSync(outDir, { recursive: true });

const wav48k = path.join(outDir, "audio-48k.wav");
const tmp16k = path.join(os.tmpdir(), `sermon-whisper-${process.pid}.wav`);
const captionsOut = path.join(outDir, "captions.json");

console.log(`🎙️  Preparing 48kHz PCM WAV for Remotion -> ${path.relative(ROOT, wav48k)}`);
execFileSync(FFMPEG, ["-y", "-i", inputPath, "-vn", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", wav48k], {
  stdio: "inherit",
});

console.log("🎧 Extracting temp 16kHz mono PCM WAV for local MLX-Whisper...");
execFileSync(FFMPEG, ["-y", "-i", inputPath, "-vn", "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", tmp16k], {
  stdio: "inherit",
});

const pyScript = `
import json, sys, mlx.core as mx, mlx_whisper
audio_path = sys.argv[1]
model_repo = sys.argv[2]
result = mlx_whisper.transcribe(audio_path, path_or_hf_repo=model_repo, word_timestamps=True)
mx.metal.clear_cache()
print(json.dumps(result))
`;

try {
  console.log(`🧠 Running local Apple Silicon transcription (${model})...`);
  const rawJson = execFileSync(
    UV,
    ["run", "--with", "mlx-whisper", "python3", "-c", pyScript, tmp16k, model],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }
  );
  const parsed = JSON.parse(rawJson);
  const captions = whisperResultToRemotionCaptions(parsed);
  fs.writeFileSync(captionsOut, JSON.stringify(captions, null, 2) + "\n", "utf8");
  console.log(`✅ Saved ${captions.length} word-timed captions -> ${path.relative(ROOT, captionsOut)}`);
} finally {
  if (fs.existsSync(tmp16k)) fs.unlinkSync(tmp16k);
}
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runTranscribeCli();
}
