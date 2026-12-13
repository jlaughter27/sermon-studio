#!/usr/bin/env node
/**
 * Sermon Studio Ultimate — Hardened Zero-CORS Local Visual Catalog Server
 *
 * Serves allowlisted assets (`/catalog/`, `/public/`, `/out/`) over http://127.0.0.1:4173
 * so `catalog/index.html` loads local `.woff2` fonts and QA PNGs cleanly without `file://` CORS,
 * while strictly blocking path traversal, malformed URIs, and dotfile exposure.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const PORT = Number(process.env.PORT ?? 4173);
const ALLOWED_PREFIXES = ["catalog/", "public/", "out/"];

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
};

const server = http.createServer((req, res) => {
  const rawUrl = (req.url ?? "/").split("?")[0];
  let decoded;
  try {
    decoded = rawUrl === "/" ? "/catalog/index.html" : decodeURIComponent(rawUrl);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad Request: Malformed URI");
    return;
  }

  const full = path.resolve(ROOT, "." + decoded);
  const rel = path.relative(ROOT, full).replace(/\\/g, "/");
  const hasDotSegment = rel.split("/").some((seg) => seg.startsWith("."));
  const isAllowed =
    full.startsWith(ROOT + path.sep) &&
    !hasDotSegment &&
    ALLOWED_PREFIXES.some((prefix) => rel.startsWith(prefix));

  if (!isAllowed || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const ext = path.extname(full).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME[ext] ?? "application/octet-stream",
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
  });
  fs.createReadStream(full).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`📚 Sermon Studio Visual Catalog → http://127.0.0.1:${PORT}/catalog/index.html`);
});
