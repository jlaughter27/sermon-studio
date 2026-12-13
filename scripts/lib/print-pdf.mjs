/**
 * Print an HTML file to PDF with the same Chrome that renders the slides (no extra install).
 * Text stays real text: selectable, searchable, sharp at any print size.
 */
import fs from "node:fs";
import { openBrowser } from "@remotion/renderer";

/** Opens one browser for a batch of pages. Call `close()` when done. */
export async function createPrinter() {
  const browser = await openBrowser("chrome");
  const print = async (htmlPath, pdfPath) => {
    const page = await browser.newPage({ context: () => null, logLevel: "error", indent: false, pageIndex: 0, onBrowserLog: null, onLog: () => {} });
    try {
      await page.goto({ url: `file://${htmlPath}`, timeout: 60000, options: {} });
      // Wait for web fonts so the PDF never prints a fallback face.
      await page.evaluate(() => document.fonts.ready.then(() => true));
      const res = await page._client().send("Page.printToPDF", { printBackground: true, preferCSSPageSize: true });
      const data = res?.value?.data ?? res?.data;
      if (!data) throw new Error("Chrome returned no PDF data");
      fs.writeFileSync(pdfPath, Buffer.from(data, "base64"));
    } finally {
      await page.close().catch(() => {});
    }
  };
  return { print, close: () => browser.close({ silent: true }) };
}
