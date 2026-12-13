/**
 * Quiet, honest handling of messages from the render browser.
 *
 * A shared copy of the studio does not contain the licensed typefaces, photos and textures that
 * the hand-built showcase scenes preload, so the browser reports a "404 Not Found" for each one in
 * every tab, even when the slide being rendered never uses them. Printed raw, that is dozens of
 * alarming lines per export. This collects them and reports them once, in plain words, and still
 * prints every other warning and error unchanged.
 */
const NOT_FOUND = /status of 404/;
const FONT_NOTE = /licensed typeface file\(s\) are not in public\/fonts/;
/** Chrome's own notices that say nothing about the slides. */
const BROWSER_NOISE = [/Automatic fallback to software WebGL/, /GL Driver Message/];

export function createBrowserLogFilter() {
  const missing = new Set();
  const alreadyPrinted = new Set();
  let fontsMissing = false;

  const onBrowserLog = (entry) => {
    const text = String(entry?.text ?? "");
    const url = String(entry?.stackTrace?.[0]?.url ?? "");
    if (FONT_NOTE.test(text)) {
      fontsMissing = true;
      return;
    }
    if (NOT_FOUND.test(text) && url.includes("/public/")) {
      missing.add(decodeURIComponent(url.slice(url.indexOf("/public/") + 1)));
      return;
    }
    if (entry?.type !== "error" && entry?.type !== "warning") return;
    const key = text.replace(/0x[0-9a-f]+/gi, "0x…"); // the same message arrives once per browser tab; say it once
    if (BROWSER_NOISE.some((pattern) => pattern.test(text)) || alreadyPrinted.has(key)) return;
    alreadyPrinted.add(key);
    console.error(`[browser ${entry.type}${url ? ` · ${url.split("/").pop()}` : ""}] ${text}`);
  };

  /** One plain line at the end of a command, or nothing when every file was present. */
  const report = () => {
    if (missing.size === 0 && !fontsMissing) return;
    const count = missing.size;
    console.log(
      `\nNote: ${count > 0 ? `${count} ` : ""}licensed typeface and artwork files used by the hand-built showcase scenes are not in this folder ` +
        "(docs/ASSETS-NOT-INCLUDED.md). The Paper & Ink slides do not use them. A slide that does need one stops with an error naming the file."
    );
  };

  return { onBrowserLog, report, missing };
}
