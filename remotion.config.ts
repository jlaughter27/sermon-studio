import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.setPixelFormat("yuv420p");
Config.setAllowHtmlInCanvasEnabled(true);

// Draw WebGL on the graphics card for CLI and Studio renders (same rule as scripts/lib/runtime.mjs
// studioGl()): 2–3.4x faster for WebGL scenes on Apple Silicon. SERMON_STUDIO_GL=swangle switches
// back to software drawing if a render fails with a GPU or WebGL error; "default" leaves Remotion's own.
const gl = (process.env.SERMON_STUDIO_GL ?? "").trim();
if (gl && gl !== "default") {
  Config.setChromiumOpenGlRenderer(gl as Parameters<typeof Config.setChromiumOpenGlRenderer>[0]);
} else if (!gl && (process.platform === "darwin" || process.platform === "win32")) {
  Config.setChromiumOpenGlRenderer("angle");
}
