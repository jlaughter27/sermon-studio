/**
 * Small tools built from Swift on first use, using frameworks every Mac already has (Vision, Core ML).
 * Nothing is downloaded. The compiled tools live in node_modules/.cache/sermon-studio/.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { STUDIO_ROOT } from "./runtime.mjs";

const CACHE = path.join(STUDIO_ROOT, "node_modules/.cache/sermon-studio");

/** True when this computer can build and run the Mac tools. */
export function macToolsAvailable() {
  if (process.platform !== "darwin") return false;
  try {
    execFileSync("xcrun", ["--find", "swiftc"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

/** Path to a compiled tool from scripts/mac/<name>.swift, rebuilding it when the source changed. */
export function macTool(name) {
  if (!macToolsAvailable()) throw new Error("This check needs a Mac with Apple's command line tools (xcode-select --install).");
  const source = path.join(STUDIO_ROOT, "scripts/mac", `${name}.swift`);
  const binary = path.join(CACHE, name);
  const stale = !fs.existsSync(binary) || fs.statSync(binary).mtimeMs < fs.statSync(source).mtimeMs;
  if (stale) {
    fs.mkdirSync(CACHE, { recursive: true });
    execFileSync("xcrun", ["swiftc", "-O", "-o", binary, source], { stdio: ["ignore", "ignore", "pipe"] });
  }
  return binary;
}
