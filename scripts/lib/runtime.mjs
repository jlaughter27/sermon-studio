import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

export const STUDIO_ROOT = path.resolve(import.meta.dirname, "../..");

/** Loads church.config.json (falling back safely to church.config.example.json). */
export function loadChurchConfig() {
  const active = path.join(STUDIO_ROOT, "church.config.json");
  const fallback = path.join(STUDIO_ROOT, "church.config.example.json");
  const target = fs.existsSync(active) ? active : fallback;
  return JSON.parse(fs.readFileSync(target, "utf8"));
}

const GL_RENDERERS = ["angle", "swangle", "egl", "swiftshader", "vulkan", "angle-egl"];

/**
 * How the headless renderer draws WebGL. "angle" uses the graphics card: on an Apple Silicon Mac it
 * rendered WebGL scenes 2–3.4x faster and ordinary scenes about 30% faster than the software
 * default, with identical frames run to run (tested 2026-12-13). It is the default on Mac and
 * Windows. Set SERMON_STUDIO_GL=swangle (software) if a render fails with a GPU or WebGL error.
 * Returns null to leave Remotion's own default in place.
 */
export function studioGl() {
  const wanted = (process.env.SERMON_STUDIO_GL ?? "").trim();
  if (wanted === "default") return null;
  if (wanted) {
    if (!GL_RENDERERS.includes(wanted)) {
      throw new Error(`SERMON_STUDIO_GL="${wanted}" is not one of: ${GL_RENDERERS.join(", ")}, default`);
    }
    return wanted;
  }
  return process.platform === "darwin" || process.platform === "win32" ? "angle" : null;
}

/** Options for openBrowser(): every render that reuses the browser inherits the GL setting. */
export function studioChromiumOptions() {
  const gl = studioGl();
  return gl ? { gl } : {};
}

/** Auto-detects safe parallel render concurrency across Mac/Windows/Linux CPUs. */
export function detectConcurrency(maxCap = 12) {
  const cores = os.cpus()?.length || 4;
  return Math.max(2, Math.min(maxCap, cores >= 8 ? cores - 2 : cores));
}

/** Cross-platform FFmpeg locator (PATH → Homebrew → Remotion bundled compositor). */
export function findFfmpeg() {
  const candidates = [
    process.env.FFMPEG_PATH,
    "/opt/homebrew/bin/ffmpeg",
    "/usr/local/bin/ffmpeg",
    process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg",
  ].filter(Boolean);

  for (const bin of candidates) {
    try {
      execFileSync(bin, ["-version"], { stdio: "ignore" });
      return bin;
    } catch {
      // try next candidate
    }
  }

  // Fallback to Remotion's bundled ffmpeg inside @remotion/compositor-*
  const nm = path.join(STUDIO_ROOT, "node_modules/@remotion");
  if (fs.existsSync(nm)) {
    for (const entry of fs.readdirSync(nm)) {
      if (entry.startsWith("compositor-")) {
        const bundled = path.join(
          nm,
          entry,
          process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg"
        );
        if (fs.existsSync(bundled)) return bundled;
      }
    }
  }
  return "ffmpeg";
}

/** Loads .env.local into process.env without overwriting existing shell vars. */
export function loadEnvLocal() {
  const envPath = path.join(STUDIO_ROOT, ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+?)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
    }
  }
}
