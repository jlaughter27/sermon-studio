import fs from "node:fs";
import path from "node:path";

/**
 * Cost-guarded Nano Banana plate generator tied to your claimed Google AI Studio
 * monthly subscription credits (.env.local → GEMINI_API_KEY).
 *
 * Usage:
 *   node scripts/generate-plate.mjs "ancient stone olive grove at dawn" --name=olive-dawn --confirm-cost
 *
 * Guards:
 *   - Dry run unless --confirm-cost is passed.
 *   - --name and --model are validated; the output never leaves public/plates and an existing
 *     file is never replaced unless --overwrite is passed.
 *   - MAX_NANO_BANANA_PER_RUN (env or .env.local, default 6) caps images per invocation; 0 blocks every paid call.
 *   - Each paid call is appended to studio-memory/spend-ledger.jsonl (never the prompt text or the key)
 *     and the month-to-date total is printed before spending.
 */
const ROOT = path.resolve(import.meta.dirname, "..");
const ENV_LOCAL = path.join(ROOT, ".env.local");
if (fs.existsSync(ENV_LOCAL)) {
  for (const line of fs.readFileSync(ENV_LOCAL, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
}

const NAME_RE = /^[a-z0-9][a-z0-9-]{0,59}$/;
const MODEL_RE = /^[a-z0-9][a-z0-9.-]{1,80}$/;
const EST_COST_USD = 0.04; // rough per-image estimate shown in the dry run and written to the ledger
const IMAGES_PER_RUN = 1; // this script requests exactly one image per invocation
const DEFAULT_MAX_PER_RUN = 6;
const PLATES_DIR = path.join(ROOT, "public/plates");
const LEDGER_REL = "studio-memory/spend-ledger.jsonl";
const LEDGER_PATH = path.join(ROOT, LEDGER_REL);

/** Sums the estimated spend recorded in the ledger for one calendar month (UTC, "YYYY-MM"). */
function readLedgerMonth(ledgerPath, month) {
  const summary = { calls: 0, totalUsd: 0, unreadable: 0 };
  if (!fs.existsSync(ledgerPath)) return summary;
  for (const line of fs.readFileSync(ledgerPath, "utf8").split("\n")) {
    if (!line.trim()) continue;
    try {
      const entry = JSON.parse(line);
      if (typeof entry.ts !== "string" || !entry.ts.startsWith(month)) continue;
      const cost = Number(entry.estCostUsd);
      summary.calls += 1;
      if (Number.isFinite(cost) && cost > 0) summary.totalUsd += cost;
    } catch {
      summary.unreadable += 1;
    }
  }
  return summary;
}

const args = process.argv.slice(2);
const promptArg = args.find((a) => !a.startsWith("--"));
const nameArg = (args.find((a) => a.startsWith("--name=")) ?? "--name=custom-plate").split("=")[1];
const modelArg = (args.find((a) => a.startsWith("--model=")) ?? "--model=gemini-nano-banana-3").split("=")[1];
const confirm = args.includes("--confirm-cost");
const overwrite = args.includes("--overwrite");

if (!promptArg) {
  console.log(
    'Usage: node scripts/generate-plate.mjs "<scene description>" --name=my-plate [--confirm-cost] [--overwrite]'
  );
  process.exit(1);
}

if (!NAME_RE.test(nameArg)) {
  console.error(
    `Invalid --name=${JSON.stringify(nameArg)}. Use lowercase letters, digits and "-" only (max 60 characters, starting with a letter or digit).`
  );
  process.exit(1);
}
if (!MODEL_RE.test(modelArg)) {
  console.error(
    `Invalid --model=${JSON.stringify(modelArg)}. Use lowercase letters, digits, "." and "-" only (2-81 characters, starting with a letter or digit).`
  );
  process.exit(1);
}
const outPath = path.resolve(PLATES_DIR, `${nameArg}.png`);
if (!outPath.startsWith(path.resolve(PLATES_DIR) + path.sep)) {
  console.error(`Refusing: the output for --name=${JSON.stringify(nameArg)} would leave public/plates.`);
  process.exit(1);
}

const fullPrompt = [
  "Ultra-realistic cinematic 16:9 photograph shot on 70mm cinema lens, shallow depth of field, subtle 35mm film grain.",
  `Subject: ${promptArg}.`,
  "CRITICAL COMPOSITION RULE FOR ULTRA-WIDE LED WALL: Frame primary architectural or scenic details strictly inside the FAR LEFT 24% and FAR RIGHT 24% wings, leaving the ENTIRE CENTER 52% calm, softly lit, unobstructed atmosphere so sermon typography sits cleanly in the middle.",
  "NO text, NO letters, NO watermarks, NO logos.",
].join(" ");

if (!confirm) {
  console.log("DRY RUN (no API credits spent).");
  console.log(`  Model:    ${modelArg}`);
  console.log(
    `  Est cost: ~$${EST_COST_USD.toFixed(2)} (covered by your monthly Google AI Studio subscription credits)`
  );
  console.log(`  Output:   public/plates/${nameArg}.png`);
  console.log(`  Prompt:   ${fullPrompt}\n`);
  console.log("Re-run with --confirm-cost to generate.");
  process.exit(0);
}

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey || apiKey === "your-key-here") {
  console.error("Missing GEMINI_API_KEY in .env.local. Follow the AI Studio credit-claim steps first.");
  process.exit(1);
}

// ── Spend guards: everything below runs before any paid call ────────────────
const capRaw = (process.env.MAX_NANO_BANANA_PER_RUN ?? String(DEFAULT_MAX_PER_RUN)).trim();
if (!/^\d{1,6}$/.test(capRaw)) {
  console.error(
    `Invalid MAX_NANO_BANANA_PER_RUN=${JSON.stringify(capRaw)} (expected a whole number such as ${DEFAULT_MAX_PER_RUN}). Refusing to spend credits.`
  );
  process.exit(1);
}
const maxPerRun = Number(capRaw);
if (IMAGES_PER_RUN > maxPerRun) {
  console.error(
    `Refusing: this run would generate ${IMAGES_PER_RUN} image(s) but MAX_NANO_BANANA_PER_RUN=${maxPerRun}.`
  );
  process.exit(1);
}

const existing = fs.lstatSync(outPath, { throwIfNoEntry: false });
if (existing?.isSymbolicLink()) {
  console.error(`Refusing: public/plates/${nameArg}.png is a symlink; it will not be written through.`);
  process.exit(1);
}
if (existing && !overwrite) {
  console.error(
    `Refusing to overwrite the existing public/plates/${nameArg}.png. Choose another --name or add --overwrite.`
  );
  process.exit(1);
}

const month = new Date().toISOString().slice(0, 7);
const monthToDate = readLedgerMonth(LEDGER_PATH, month);
console.log(
  `Spend ledger (${LEDGER_REL}), ${month} to date: ~$${monthToDate.totalUsd.toFixed(2)} estimated across ${monthToDate.calls} paid call(s).` +
    (monthToDate.unreadable ? ` (${monthToDate.unreadable} unreadable line(s) ignored)` : "")
);
console.log(`This call: ~$${EST_COST_USD.toFixed(2)} estimated (${modelArg}).`);

try {
  // Prove the ledger is writable before money is spent.
  fs.mkdirSync(path.dirname(LEDGER_PATH), { recursive: true });
  fs.appendFileSync(LEDGER_PATH, "");
} catch (err) {
  console.error(`Refusing to spend credits: the spend ledger is not writable (${err.message}).`);
  process.exit(1);
}

// The key travels in a request header, never in the URL (URLs end up in logs and error messages).
const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelArg}:generateContent`;
const res = await fetch(url, {
  method: "POST",
  headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
  body: JSON.stringify({
    contents: [{ parts: [{ text: fullPrompt }] }],
    generationConfig: { responseModalities: ["IMAGE"] },
  }),
});

if (!res.ok) {
  console.error(`Gemini API error (${res.status}):`, await res.text());
  process.exit(1);
}

// One ledger line per paid call, written as soon as the API has accepted it.
try {
  fs.appendFileSync(
    LEDGER_PATH,
    JSON.stringify({
      ts: new Date().toISOString(),
      script: "generate-plate",
      model: modelArg,
      name: nameArg,
      estCostUsd: EST_COST_USD,
      promptChars: fullPrompt.length,
    }) + "\n"
  );
} catch (err) {
  console.error(`WARNING: this paid call could not be recorded in ${LEDGER_REL} (${err.message}). Add it by hand.`);
}

const data = await res.json();
const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
if (!part) {
  console.error("No image returned in response:", JSON.stringify(data).slice(0, 400));
  process.exit(1);
}

fs.mkdirSync(PLATES_DIR, { recursive: true });
fs.writeFileSync(outPath, Buffer.from(part.inlineData.data, "base64"));
console.log(`✓ Saved ultra-realistic plate → ${outPath}`);
