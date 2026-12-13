/**
 * Manuscript reader — turns a preacher's real manuscript into a list of slide items.
 *
 * It understands three kinds of input:
 *   1. A raw manuscript where on-screen lines are marked with "(slide)" at the end of the
 *      paragraph (or are set in bold in a PDF), and scripture is pasted with verse numbers and
 *      a trailing reference such as "Re 22:20–21." or "John 3:16 (NIV)".
 *   2. A slide plan (see `formatPlan` / `parsePlan`) — the human-editable file this reader writes.
 *   3. The older tagged format ([SCRIPTURE Ref], "> quote — Author", [BREATHE], "# Series: Title").
 *
 * Rules it never breaks: scripture and statements keep the manuscript's wording, nothing is
 * shortened, and anything it changes or is unsure about is listed in `notes` for a person to check.
 *
 * Pure functions only (no rendering); file reading lives in `readManuscriptFile`.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

// ─── Bible books ─────────────────────────────────────────────────────────────
const BOOK_TABLE = [
  ["Genesis", "Ge Gen Gn"], ["Exodus", "Ex Exod Exo"], ["Leviticus", "Le Lev Lv"], ["Numbers", "Nu Num Nm"],
  ["Deuteronomy", "Dt Deut De"], ["Joshua", "Jos Josh"], ["Judges", "Jdg Judg Jg"], ["Ruth", "Ru Rut"],
  ["1 Samuel", "1Sa 1Sam 1S"], ["2 Samuel", "2Sa 2Sam 2S"], ["1 Kings", "1Ki 1Kgs 1K"], ["2 Kings", "2Ki 2Kgs 2K"],
  ["1 Chronicles", "1Ch 1Chr 1Chron"], ["2 Chronicles", "2Ch 2Chr 2Chron"], ["Ezra", "Ezr"], ["Nehemiah", "Ne Neh"],
  ["Esther", "Es Est Esth"], ["Job", "Jb"], ["Psalm", "Ps Psa Pss Psalms"], ["Proverbs", "Pr Prov Pro"],
  ["Ecclesiastes", "Ec Ecc Eccl Eccles"], ["Song of Solomon", "So Song SS SongofSongs Canticles"], ["Isaiah", "Is Isa"],
  ["Jeremiah", "Je Jer"], ["Lamentations", "La Lam"], ["Ezekiel", "Eze Ezek Ezk"], ["Daniel", "Da Dan Dn"],
  ["Hosea", "Ho Hos"], ["Joel", "Joe Jl"], ["Amos", "Am"], ["Obadiah", "Ob Obad"], ["Jonah", "Jon Jnh"],
  ["Micah", "Mic Mi"], ["Nahum", "Na Nah"], ["Habakkuk", "Hab Hb"], ["Zephaniah", "Zep Zeph"], ["Haggai", "Hag Hg"],
  ["Zechariah", "Zec Zech"], ["Malachi", "Mal Ml"], ["Matthew", "Mt Matt Mat"], ["Mark", "Mk Mr Mrk"],
  ["Luke", "Lk Lu Luk"], ["John", "Jn Jhn Joh"], ["Acts", "Ac Act"], ["Romans", "Ro Rom Rm"],
  ["1 Corinthians", "1Co 1Cor"], ["2 Corinthians", "2Co 2Cor"], ["Galatians", "Ga Gal"], ["Ephesians", "Eph Ep"],
  ["Philippians", "Php Phil Pp"], ["Colossians", "Col"], ["1 Thessalonians", "1Th 1Thess 1Thes"],
  ["2 Thessalonians", "2Th 2Thess 2Thes"], ["1 Timothy", "1Ti 1Tim"], ["2 Timothy", "2Ti 2Tim"], ["Titus", "Tt Tit"],
  ["Philemon", "Phm Phlm Philem"], ["Hebrews", "Heb He"], ["James", "Jas Jm"], ["1 Peter", "1Pe 1Pet 1Pt"],
  ["2 Peter", "2Pe 2Pet 2Pt"], ["1 John", "1Jn 1Jo 1Joh"], ["2 John", "2Jn 2Jo 2Joh"], ["3 John", "3Jn 3Jo 3Joh"],
  ["Jude", "Jud Jd"], ["Revelation", "Re Rev Rv Revelations"],
];
const bookKey = (s) => s.toLowerCase().replace(/[.\s]/g, "");
const BOOK_LOOKUP = new Map();
for (const [name, aliases] of BOOK_TABLE) {
  BOOK_LOOKUP.set(bookKey(name), name);
  for (const a of aliases.split(" ")) BOOK_LOOKUP.set(bookKey(a), name);
}
/** Canonical book name for a full name or common abbreviation, else null. */
export const lookupBook = (s) => BOOK_LOOKUP.get(bookKey(s ?? "")) ?? null;

const DASH = "[–—-]";
const VERSE = "(\\d{1,3})[a-c]?";
const TRANSLATION_TAIL = "(?:\\s?\\(?\\b([A-Z]{2,5}\\d{0,4})\\b\\)?)?";
const TAIL_PUNCT = "[.\\s”\"’')\\]]*$";
// groups: 1 chapter · 2 first verse · 3 end chapter (cross-chapter only) · 4 last verse · 5 translation
const REF_TAIL = new RegExp(`(\\d{1,3})\\s?:\\s?${VERSE}(?:\\s?${DASH}\\s?(?:(\\d{1,3})\\s?:\\s?)?${VERSE})?${TRANSLATION_TAIL}${TAIL_PUNCT}`);
// groups: 1 chapter · 2 translation   ("Psalm 23")
const REF_CHAPTER_ONLY = new RegExp(`(\\d{1,3})${TRANSLATION_TAIL}${TAIL_PUNCT}`);
/** Aliases that are also everyday words; too risky to accept without a verse number ("…as it is 40."). */
const AMBIGUOUS_ALIASES = new Set(["is", "am", "so", "he", "la", "re", "no"]);

/**
 * Finds a Bible reference at the very end of a paragraph, even when the book abbreviation is
 * glued to the last word of the verse ("good worksTt 2:13–14."), wrapped in brackets, or followed
 * by a closing quotation mark. The book must be capitalised ("Is 40:31", never "the time is 3:16").
 * Returns { book, chapter, from, to, toChapter, translation, bodyEnd } or null.
 */
export function findTrailingReference(text) {
  let m = text.match(REF_TAIL);
  const chapterOnly = !m;
  if (!m) m = text.match(REF_CHAPTER_ONLY);
  if (!m) return null;
  const before = text.slice(0, m.index).replace(/\s+$/, "");
  const words = before.split(/\s+/);
  const candidates = [];
  for (const n of [3, 2, 1]) {
    if (words.length >= n) candidates.push(words.slice(-n).join(" "));
  }
  const last = words[words.length - 1] ?? "";
  for (let i = 1; i < last.length; i++) {
    if (/[A-Z1-3]/.test(last[i])) candidates.push(last.slice(i));
  }
  for (const cand of candidates) {
    const book = lookupBook(cand);
    if (!book || !/^(?:[1-3]\s?)?[A-Z]/.test(cand)) continue;
    if (chapterOnly && AMBIGUOUS_ALIASES.has(bookKey(cand))) continue;
    // Drop a bracket or dash that only introduced the reference ("… life. — John 3:16", "(John 3:16)").
    const bodyEnd = before.slice(0, before.length - cand.length).replace(/[\s(\[—–-]+$/, "").length;
    if (chapterOnly) {
      return { book, chapter: Number(m[1]), from: null, to: null, toChapter: null, translation: m[2] ?? null, bodyEnd };
    }
    return {
      book,
      chapter: Number(m[1]),
      from: Number(m[2]),
      to: m[4] ? Number(m[4]) : Number(m[2]),
      toChapter: m[3] ? Number(m[3]) : null,
      translation: m[5] ?? null,
      bodyEnd,
    };
  }
  return null;
}

/**
 * Parses a typed reference such as "Revelation 22:20–21", "1 Co 13:4-7", "Ps 23",
 * "John 3:16–4:2" or "John 3:16 New Living Translation". Returns null when it has no chapter.
 */
export function parseReference(ref) {
  const m = String(ref ?? "")
    .trim()
    .match(new RegExp(`^(.+?)\\s+(\\d{1,3})(?:\\s?:\\s?${VERSE}(?:\\s?${DASH}\\s?(?:(\\d{1,3})\\s?:\\s?)?${VERSE})?)?(?:[\\s,]+\\(?([A-Za-z][A-Za-z0-9 ]{1,40}?)\\)?)?$`));
  if (!m) return null;
  return {
    book: lookupBook(m[1]) ?? m[1].trim(),
    chapter: Number(m[2]),
    from: m[3] ? Number(m[3]) : null,
    to: m[5] ? Number(m[5]) : m[3] ? Number(m[3]) : null,
    toChapter: m[4] ? Number(m[4]) : null,
    translation: m[6]?.trim() ?? null,
  };
}

/** "Revelation 22:20–21 ESV". A reference that could not be parsed is shown exactly as it was typed. */
export const formatReference = (ref, translation) => {
  if (ref.label) return ref.label;
  const { book, chapter, from, to, toChapter } = ref;
  const end = toChapter ? `–${toChapter}:${to}` : to != null && to !== from ? `–${to}` : "";
  const verses = from == null ? "" : `:${from}${end}`;
  return `${book} ${chapter}${verses}${translation ? ` ${translation}` : ""}`;
};

// ─── Text clean-up (never rewrites wording) ──────────────────────────────────
const SLIDE_MARK = /\(\s*slide\s*\)/gi;
const HAS_SLIDE_MARK = /\(\s*slide\s*\)/i;

/** Curly quotes and apostrophes, the way type should be set on a screen. */
export function smartQuotes(text) {
  return text
    .replace(/(^|[\s(\[{–—-])"/g, "$1“")
    .replace(/"/g, "”")
    .replace(/(\w)'(\w)/g, "$1’$2")
    .replace(/(^|[\s(\[{–—“-])'/g, "$1‘")
    .replace(/'/g, "’");
}

/** Whitespace, a missing space after a full stop ("word.Some"), and typographic quotes. */
export function cleanScreenText(text, notes = []) {
  let out = text.replace(SLIDE_MARK, " ").replace(/\s+/g, " ").trim();
  const glued = out.match(/[a-z][.!?][A-Z]/g);
  if (glued) {
    out = out.replace(/([a-z][.!?])([A-Z])/g, "$1 $2");
    notes.push(`Added a missing space after a full stop (${glued.length}×) in: “${out.slice(0, 50)}…”`);
  }
  out = out.replace(/\s+([,.;:!?])/g, "$1");
  return smartQuotes(out);
}

const LIGATURES = ["ffi", "ffl", "fi", "fl", "ff"];
let dictionary = null;
const loadDictionary = () => {
  if (dictionary !== null) return dictionary;
  dictionary = false;
  try {
    const words = fs.readFileSync("/usr/share/dict/words", "utf8").split("\n");
    dictionary = new Set(words.map((w) => w.toLowerCase()));
  } catch {
    // No system word list (Windows, some Linux): ligature loss is reported instead of repaired.
  }
  return dictionary;
};
const SUFFIXES = ["", "s", "es", "ed", "ing"];

/**
 * PDF text extraction often drops the "fi"/"fl" letter pairs ("finish" arrives as "nish") and
 * leaves the lost glyphs on lines of their own. When that debris is present, a word that is not in
 * the dictionary but becomes one with exactly one pair restored is repaired — and always reported,
 * because a word list can be wrong. Short fragments and contractions ("you've") are left alone.
 */
export function repairLigatures(text, notes = []) {
  const debris = /^\s*(?:fi|fl|ff|ffi|ffl)\s*$/gm;
  if (!debris.test(text)) return text;
  const cleaned = text.replace(debris, "");
  const dict = loadDictionary();
  if (!dict) {
    notes.push("This text lost its fi/fl letter pairs when it was copied out of a PDF (for example “finish” may read “nish”). Check every slide for missing letters.");
    return cleaned;
  }
  const known = (w) => SUFFIXES.some((suffix) => w.endsWith(suffix) && dict.has(w.slice(0, w.length - suffix.length)));
  const repairs = new Map();
  const out = cleaned.replace(/(?<![A-Za-z'’])[A-Za-z]{3,}(?!['’][A-Za-z])/g, (token) => {
    const lower = token.toLowerCase();
    if (known(lower)) return token;
    const options = new Set();
    for (const suffix of SUFFIXES) {
      if (!lower.endsWith(suffix)) continue;
      const stem = lower.slice(0, lower.length - suffix.length);
      for (let i = 0; i <= stem.length; i++) {
        for (const pair of LIGATURES) {
          if (dict.has(stem.slice(0, i) + pair + stem.slice(i))) options.add(token.slice(0, i) + pair + token.slice(i));
        }
      }
    }
    if (options.size !== 1) return token;
    const fixed = [...options][0];
    const key = `${token} → ${fixed}`;
    repairs.set(key, (repairs.get(key) ?? 0) + 1);
    return fixed;
  });
  if (repairs.size > 0) {
    notes.push(`Restored letters the PDF copy dropped — please confirm each: ${[...repairs].map(([k, n]) => `${k}${n > 1 ? ` (${n}×)` : ""}`).join(", ")}.`);
  } else {
    notes.push("This text lost some fi/fl letter pairs when it was copied out of a PDF. Check every slide for missing letters.");
  }
  return out;
}

// ─── Sentences and splitting ─────────────────────────────────────────────────
const ABBREVIATIONS = /(?:^|\s)(?:Dr|Mr|Mrs|Ms|St|Sr|Jr|vs|v|vv|cf|ch|etc|Rev|Fr|Prof)\.$/i;
const INITIAL = /(?:^|[\s.(“"])[A-Z]\.$/;

/** Splits into sentences without breaking initials ("G.K. Chesterton") or common abbreviations. */
export function splitSentences(text) {
  const rough = text.split(/(?<=[.!?…][”’"')\]]*)\s+(?=[A-Z0-9“‘"'(\[])/);
  const out = [];
  for (const piece of rough) {
    const prev = out[out.length - 1];
    if (prev && (INITIAL.test(prev) || ABBREVIATIONS.test(prev))) out[out.length - 1] = `${prev} ${piece}`;
    else out.push(piece);
  }
  return out.map((s) => s.trim()).filter(Boolean);
}

const wordCount = (s) => s.split(/\s+/).filter(Boolean).length;

/** Packs whole sentences into slides of at most `maxWords` (a longer single sentence stays whole). */
export function packSentences(sentences, maxWords) {
  const chunks = [];
  let cur = "";
  for (const s of sentences) {
    const next = cur ? `${cur} ${s}` : s;
    if (cur && wordCount(next) > maxWords) {
      chunks.push(cur);
      cur = s;
    } else {
      cur = next;
    }
  }
  if (cur) chunks.push(cur);
  return chunks;
}

/**
 * Removes inline verse numbers ("20 He who testifies … 21 The grace …") using the verse range
 * from the reference, so real numbers inside the verse text are left alone.
 * Returns { text, verseStarts: [{ verse, wordIndex }] }.
 */
export function stripVerseNumbers(body, from, to) {
  if (from == null) return { text: body.replace(/\s+/g, " ").trim(), verseStarts: [], removed: 0 };
  let text = ` ${body.replace(/\s+/g, " ").trim()} `;
  const marks = [];
  let cursor = 0;
  for (let v = from; v <= (to ?? from); v++) {
    const re = new RegExp(`([\\s”"’'.,;:!?])${v}(?=\\s|[A-Z“‘"'])\\s*`, "g");
    re.lastIndex = cursor;
    // A verse marker normally sits before a capital letter or an opening quotation mark. Prefer
    // that over an earlier real number that happens to equal the verse ("the 12 baskets. 12 And…").
    let m = null;
    for (let hit = re.exec(text); hit; hit = re.exec(text)) {
      const startsSentence = /^[A-Z“‘"']/.test(text.slice(hit.index + hit[0].length));
      if (!m) m = hit;
      if (startsSentence) {
        m = hit;
        break;
      }
    }
    if (!m) continue;
    text = `${text.slice(0, m.index + 1)}${m[1] === " " ? "" : " "}${text.slice(m.index + m[0].length)}`;
    cursor = m.index + 1;
    marks.push({ verse: v, charIndex: cursor });
  }
  const leadingTrim = text.length - text.trimStart().length;
  const clean = text.trim();
  const verseStarts = marks.map(({ verse, charIndex }) => ({
    verse,
    wordIndex: wordCount(clean.slice(0, Math.max(0, charIndex - leadingTrim))),
  }));
  // Per-slide references are only right when we know where EVERY verse starts. The first verse
  // number is often not typed (the passage simply begins there); any other gap means "unknown",
  // and each slide then carries the whole reference instead of a wrong one.
  const found = new Set(verseStarts.map((v) => v.verse));
  for (let v = from + 1; v <= (to ?? from); v++) {
    if (!found.has(v)) return { text: clean, verseStarts: [], removed: marks.length };
  }
  if (!found.has(from)) verseStarts.unshift({ verse: from, wordIndex: 0 });
  if (verseStarts[0].wordIndex !== 0) return { text: clean, verseStarts: [], removed: marks.length };
  return { text: clean, verseStarts, removed: marks.length };
}

/**
 * Splits a passage into slides at sentence ends (preferred) or clause breaks, as evenly as
 * possible, never exceeding `maxWords` when a legal break exists. No words are added or removed.
 * Returns [{ text, firstWord, lastWord }].
 */
export function splitPassage(text, maxWords) {
  const words = text.split(/\s+/).filter(Boolean);
  const n = words.length;
  if (n <= maxWords) return [{ text: words.join(" "), firstWord: 0, lastWord: n - 1 }];
  // cost of breaking AFTER word i (0 = ideal). Infinity = not allowed.
  const opensQuote = (w) => /^[“‘"']/.test(w);
  const endsClause = (w) => /[.!?…;:—–,][”’"')\]]*$/.test(w);
  const breakCost = words.map((w, i) => {
    if (i === n - 1) return 0;
    const next = words[i + 1];
    let c = Infinity;
    if (/[.!?…][”’"')\]]*$/.test(w)) c = 0;
    else if (/[;:—–][”’"')\]]*$/.test(w)) c = 0.25;
    else if (/,[”’"')\]]*$/.test(w)) c = /^(and|but|or|for|nor|so|yet|that|who|which|lest|to)$/i.test(next) ? 0.5 : 0.8;
    if (c === Infinity) return c;
    // Breaking just before someone starts speaking is natural ("…from the throne saying," | "“Behold, …").
    if (opensQuote(next)) c = Math.min(c, 0.2);
    // Never strand the first word or two of a quotation, or a two-word clause, at the end of a slide.
    for (let k = i; k >= Math.max(0, i - 2); k--) {
      if (opensQuote(words[k])) c += 3;
    }
    if (c > 0) {
      let clause = 1;
      while (i - clause >= 0 && !endsClause(words[i - clause])) clause++;
      if (clause <= 2) c += 1.5;
    }
    return c;
  });
  const solve = (allowAnywhere) => {
    const cost = (i) => (breakCost[i] === Infinity && allowAnywhere ? 6 : breakCost[i]);
    // With legal breaks only, a few extra slides are worth trying; beyond that, break mid-clause.
    const firstTry = Math.ceil(n / maxWords);
    for (let parts = firstTry; parts <= (allowAnywhere ? n : Math.min(n, firstTry + 6)); parts++) {
      const target = n / parts;
      // best[k][j]: lowest cost to set the first j words in k slides
      const best = Array.from({ length: parts + 1 }, () => new Array(n + 1).fill(Infinity));
      const from = Array.from({ length: parts + 1 }, () => new Array(n + 1).fill(-1));
      best[0][0] = 0;
      for (let k = 1; k <= parts; k++) {
        for (let j = k; j <= n; j++) {
          const endCost = cost(j - 1);
          if (endCost === Infinity) continue;
          for (let i = Math.max(k - 1, j - maxWords); i < j; i++) {
            if (best[k - 1][i] === Infinity) continue;
            const len = j - i;
            const c = best[k - 1][i] + ((len - target) / target) ** 2 + endCost + (len < 5 ? 2 : 0);
            if (c < best[k][j]) {
              best[k][j] = c;
              from[k][j] = i;
            }
          }
        }
      }
      if (best[parts][n] !== Infinity) {
        const cuts = [];
        let j = n;
        for (let k = parts; k >= 1; k--) {
          const i = from[k][j];
          cuts.unshift([i, j - 1]);
          j = i;
        }
        return cuts;
      }
    }
    return null;
  };
  const cuts = solve(false) ?? solve(true) ?? [[0, n - 1]];
  return cuts.map(([a, b]) => ({ text: words.slice(a, b + 1).join(" "), firstWord: a, lastWord: b }));
}

const verseAt = (verseStarts, wordIndex) => {
  let v = null;
  for (const s of verseStarts) {
    if (s.wordIndex <= wordIndex) v = s.verse;
  }
  return v;
};

// ─── Reading files ───────────────────────────────────────────────────────────
const decodeEntities = (s) =>
  s
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

const BOLD_FAMILY = /bold|heavy|black|semibold|demi/i;

/** Parses `pdftohtml -xml` output into paragraphs that remember bold and colour. */
export function paragraphsFromPdfXml(xml) {
  const fonts = new Map();
  for (const m of xml.matchAll(/<fontspec id="(\d+)" size="(\d+)" family="([^"]*)" color="([^"]*)"/g)) {
    fonts.set(m[1], { size: Number(m[2]), bold: BOLD_FAMILY.test(m[3]), color: m[4].toLowerCase() });
  }
  const lines = [];
  let page = 0;
  for (const m of xml.matchAll(/<page number="(\d+)"|<text top="(-?\d+)" left="(-?\d+)" width="(-?\d+)" height="(-?\d+)" font="(\d+)">([\s\S]*?)<\/text>/g)) {
    if (m[1]) {
      page = Number(m[1]);
      continue;
    }
    const font = fonts.get(m[6]) ?? { size: 12, bold: false, color: "#000000" };
    const text = decodeEntities(m[7]);
    const bold = font.bold || /<b>/.test(m[7]);
    const top = Number(m[2]);
    const prev = lines[lines.length - 1];
    const run = { text, bold, color: font.color, chars: text.trim().length };
    if (prev && prev.page === page && Math.abs(prev.top - top) <= 3) prev.runs.push({ ...run, left: Number(m[3]) });
    else lines.push({ page, top, height: Number(m[5]), runs: [{ ...run, left: Number(m[3]) }] });
  }
  const colorTally = new Map();
  for (const line of lines) {
    for (const r of line.runs) colorTally.set(r.color, (colorTally.get(r.color) ?? 0) + r.chars);
  }
  const bodyColor = [...colorTally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "#000000";

  const paragraphs = [];
  let cur = null;
  let prevLine = null;
  const flush = () => {
    if (cur && cur.text.trim()) paragraphs.push({ text: cur.text.replace(/\s+/g, " ").trim(), bold: cur.boldChars > cur.chars / 2, tinted: cur.tintChars > cur.chars / 2 });
    cur = null;
  };
  for (const line of lines) {
    const runs = [...line.runs].sort((a, b) => a.left - b.left);
    const text = runs.map((r) => r.text).join("");
    const chars = runs.reduce((a, r) => a + r.chars, 0);
    if (chars === 0) {
      flush();
      prevLine = line;
      continue;
    }
    const boldChars = runs.reduce((a, r) => a + (r.bold ? r.chars : 0), 0);
    const tintChars = runs.reduce((a, r) => a + (r.color !== bodyColor ? r.chars : 0), 0);
    const lineBold = boldChars > chars / 2;
    const lineTint = tintChars > chars / 2;
    const gap = prevLine && prevLine.page === line.page ? line.top - prevLine.top : 0;
    const styleChanged = cur && (lineBold !== cur.boldChars > cur.chars / 2 || lineTint !== cur.tintChars > cur.chars / 2);
    if (cur && (styleChanged || gap > line.height * 1.6)) flush();
    if (!cur) cur = { text: "", chars: 0, boldChars: 0, tintChars: 0 };
    cur.text += ` ${text}`;
    cur.chars += chars;
    cur.boldChars += boldChars;
    cur.tintChars += tintChars;
    prevLine = line;
  }
  flush();
  return paragraphs;
}

/**
 * Paragraphs from plain text. Blank lines separate paragraphs. When the blank lines are clearly
 * missing (several "(slide)" marks inside one block), breaks are guessed from line lengths and
 * the plan says so.
 */
export function paragraphsFromText(raw, notes = []) {
  const text = raw.replace(/\r\n?/g, "\n").replace(/\f/g, "\n\n");
  const blocks = text
    .split(/\n\s*\n/)
    .map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((b) => b.length > 0);
  const marksIn = (s) => (s.match(SLIDE_MARK) ?? []).length;
  const asParagraph = (t) => ({ text: t.replace(/\s+/g, " ").trim(), bold: false, tinted: false });
  const joined = blocks.map((b) => b.join(" "));
  const blankLinesMissing = joined.some((p) => marksIn(p) >= 2 || (marksIn(p) === 1 && !/\(\s*slide\s*\)\s*$/i.test(p)));
  if (!blankLinesMissing) return joined.map(asParagraph);

  notes.push("PARAGRAPH BREAKS WERE GUESSED: this text has no blank lines between paragraphs. Read every slide below against your manuscript — a slide may have picked up a spoken sentence, or lost its first line.");
  const widest = Math.max(...blocks.flat().map((l) => l.length));
  const paragraphs = [];
  for (const block of blocks) {
    let cur = "";
    for (const line of block) {
      cur = cur ? `${cur} ${line}` : line;
      const endsParagraph = /\(\s*slide\s*\)\s*$/i.test(line) || Boolean(findTrailingReference(cur)) || line.length < widest * 0.82;
      if (!endsParagraph) continue;
      // A "(slide)" mark alone on a line belongs to the paragraph before it.
      if (/^\(\s*slide\s*\)$/i.test(line) && paragraphs.length > 0 && cur === line) paragraphs[paragraphs.length - 1].text += ` ${line}`;
      else paragraphs.push(asParagraph(cur));
      cur = "";
    }
    if (cur) paragraphs.push(asParagraph(cur));
  }
  return paragraphs;
}

const which = (bin) => {
  for (const dir of ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", ...(process.env.PATH ?? "").split(path.delimiter)]) {
    if (!dir) continue;
    const full = path.join(dir, process.platform === "win32" ? `${bin}.exe` : bin);
    if (fs.existsSync(full)) return full;
  }
  return null;
};

/**
 * Reads a manuscript file into { kind: "paragraphs" | "plan", paragraphs?, text?, notes }.
 * Supports .pdf (needs poppler's pdftohtml), .txt/.md, and .docx/.rtf on macOS (textutil).
 */
export function readManuscriptFile(file) {
  const notes = [];
  const ext = path.extname(file).toLowerCase();
  if (ext === ".pdf") {
    const pdftohtml = which("pdftohtml");
    if (!pdftohtml) {
      throw new Error(
        "This computer cannot read PDF manuscripts yet. Either save or paste the manuscript as a .txt file, ask Claude to read the PDF and write the slide plan, or install the free 'poppler' tools (macOS: brew install poppler)."
      );
    }
    const xml = execFileSync(pdftohtml, ["-xml", "-i", "-q", "-stdout", file], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    return { kind: "paragraphs", paragraphs: paragraphsFromPdfXml(xml), notes };
  }
  let raw;
  if (ext === ".docx" || ext === ".rtf" || ext === ".doc") {
    const textutil = which("textutil");
    if (!textutil) throw new Error("Word files can only be read on a Mac. Save the manuscript as plain text (.txt) and run this again.");
    raw = execFileSync(textutil, ["-convert", "txt", "-stdout", file], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    notes.push("Read from a Word file as plain text, so bold was not seen. Slides come from the “(slide)” marks only.");
  } else {
    raw = fs.readFileSync(file, "utf8");
  }
  if (isPlanText(raw)) return { kind: "plan", text: raw, notes };
  const repaired = repairLigatures(raw, notes);
  return { kind: "paragraphs", paragraphs: paragraphsFromText(repaired, notes), notes };
}

// ─── Raw manuscript → items ──────────────────────────────────────────────────
const NAME = "(?:[A-Z][\\w’'-]*\\.?|[A-Z]\\.(?:[A-Z]\\.)*)";
// A quote needs a person-like name (two or more parts: "G.K. Chesterton", "Tim Keller") and an
// actual quotation mark, so "Big Idea: God finishes what he starts." stays a statement.
const QUOTE_COLON = new RegExp(`^(${NAME}(?:\\s${NAME}){1,3}):\\s+(.+)$`);
const QUOTE_SAID = new RegExp(`^(${NAME}(?:\\s${NAME}){1,3})\\s+(?:said|wrote|says|writes)\\b`);
const HAS_QUOTATION = /[“‘]/;
/** Words that start sentences or label a point — never part of a person's name. */
const NOT_A_NAME = /^(?:Then|When|And|But|So|The|A|An|If|As|Now|Here|There|What|Why|How|Who|Because|After|Before|While|Yet|Or|For|In|On|At|To|He|She|It|We|They|You|I|My|Our|His|Her|This|That|These|Those|God|Jesus|Christ|Lord|Scripture|Remember|Listen|Notice|Look|Big|Main|Key|Point|Idea|Truth|Question|Application|Today|Someone|Somebody|One|Every|Some|Many|Most|No|Not)$/;
const looksLikeName = (author) => author.split(/\s+/).every((part) => !NOT_A_NAME.test(part.replace(/[.,]/g, "")));

/**
 * Turns paragraphs into slide items.
 * options: { translation, maxStatementWords }
 * Returns { items, notes, stats }.
 */
export function itemsFromParagraphs(inputParagraphs, options = {}) {
  const notes = [];
  const { maxStatementWords = 20, translation = "" } = options;

  // A "(slide)" mark on a line of its own belongs to the paragraph before it.
  const paragraphs = [];
  for (const p of inputParagraphs) {
    const text = String(p.text ?? "").replace(/\s+/g, " ").trim();
    if (!text) continue;
    if (/^\(\s*slide\s*\)$/i.test(text) && paragraphs.length > 0) {
      const prev = paragraphs[paragraphs.length - 1];
      paragraphs[paragraphs.length - 1] = { ...prev, text: `${prev.text} (slide)` };
      continue;
    }
    paragraphs.push({ ...p, text });
  }

  const hasMark = (p) => HAS_SLIDE_MARK.test(p.text);
  const marked = paragraphs.some(hasMark);
  const anyBold = paragraphs.some((p) => p.bold);
  if (!marked && !anyBold) {
    const err = new Error(
      "I can't tell which lines belong on the screen. Mark each one by typing (slide) at the end of it, or make it bold in the PDF, then run this again. Scripture is found by its reference (for example “John 3:16”) at the end of the passage."
    );
    err.code = "NO_SLIDE_MARKS";
    throw err;
  }
  const items = [];
  let skipped = 0;
  const short = (t) => (t.length > 60 ? `${t.slice(0, 60)}…` : t);

  for (const p of paragraphs) {
    const text = p.text;
    // With "(slide)" marks in the manuscript only marked paragraphs go on screen; otherwise bold ones do.
    const isSlide = marked ? hasMark(p) : p.bold;
    const source = text.replace(SLIDE_MARK, "").replace(/\s+/g, " ").trim();
    const ref = findTrailingReference(source);

    // Scripture: a pasted passage that ends with its reference and is not one of the preacher's own lines.
    if (ref && (!isSlide || p.tinted)) {
      const rawBody = source.slice(0, ref.bodyEnd).trim();
      const stripped = ref.toChapter ? { text: rawBody, verseStarts: [], removed: 0 } : stripVerseNumbers(rawBody, ref.from, ref.to);
      const body = rawBody ? cleanScreenText(stripped.text, notes) : "";
      const label = formatReference(ref);
      // A passage is coloured like the others, carries verse numbers, or at least reads like pasted
      // text (ends a sentence, more than a few words). "Let's read John 3:16." is none of these.
      const readsLikePassage = /[.!?…,;:”’"')\]]$/.test(body) && wordCount(body) >= 6;
      const isPassage = Boolean(body) && (p.tinted || stripped.removed > 0 || readsLikePassage);
      if (isPassage) {
        if (/(?:^|\s)\d{1,3}(?:\s|$)|[A-Za-z”’"'.,;:!?]\d{1,3}(?=\s|[A-Z“])/.test(body)) {
          notes.push(`A number is still inside ${label}. Check it is part of the verse and not a leftover verse number: “${body.match(/.{0,18}\d{1,3}.{0,18}/)?.[0]?.trim()}”`);
        }
        if (!p.tinted && stripped.removed === 0) {
          notes.push(`Treated as scripture because it ends with ${label}. Check it is the passage itself and not a speaking note: “${short(body)}”`);
        }
        if (ref.toChapter) notes.push(`${label} runs across two chapters, so any verse numbers typed inside it were left in place. Remove them in the plan.`);
        items.push({ type: "SCRIPTURE", ref, translation: ref.translation ?? translation, text: body, verseStarts: stripped.verseStarts });
        continue;
      }
      if (!isSlide) {
        notes.push(
          body
            ? `A paragraph that ends with ${label} was left off the screen because it reads like a speaking note. If it is the passage, add it to the plan as [SCRIPTURE ${label}]: “${short(body)}”`
            : `${label} appears on a line of its own with no passage text, so nothing was put on screen for it.`
        );
        skipped++;
        continue;
      }
    }
    if (p.tinted && !isSlide && !ref) {
      notes.push(`This looks like scripture (it is coloured like the other passages) but has no reference at the end, so it was left off the screen: “${short(text)}”`);
    }
    if (!isSlide) {
      skipped++;
      continue;
    }

    const clean = cleanScreenText(text, notes);
    if (!clean) continue;
    if (!p.bold && wordCount(clean) > 45) {
      notes.push(`A marked paragraph is ${wordCount(clean)} words long. If only its last line belongs on the screen, put a blank line before that line: “${short(clean)}”`);
    }

    // "Tim Keller: “…”" — the name is the attribution, the rest is the quote.
    const colon = HAS_QUOTATION.test(clean) ? clean.match(QUOTE_COLON) : null;
    if (colon && looksLikeName(colon[1])) {
      const chunks = packSentences(splitSentences(colon[2]), maxStatementWords);
      for (const chunk of chunks) items.push({ type: "QUOTE", author: colon[1], text: chunk });
      if (/^[a-z]/.test(colon[2])) notes.push(`The quote from ${colon[1]} starts with a small letter, as in the manuscript: “${short(colon[2])}”. Capitalise it in the plan if you prefer.`);
      continue;
    }

    const saidMatch = HAS_QUOTATION.test(clean) ? clean.match(QUOTE_SAID) : null;
    const quotedAuthor = saidMatch && looksLikeName(saidMatch[1]) ? saidMatch[1] : null;
    // Keep runs of questions together and apart from statements.
    const groups = [];
    for (const sentence of splitSentences(clean)) {
      const kind = /\?[”’"')\]]*$/.test(sentence) ? "QUESTION" : "STATEMENT";
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.kind === kind) lastGroup.sentences.push(sentence);
      else groups.push({ kind, sentences: [sentence] });
    }
    const chunks = groups.flatMap((g) => packSentences(g.sentences, maxStatementWords).map((chunk) => ({ kind: g.kind, text: chunk })));
    // "C.S. Lewis said …": everything up to the last sentence that carries his quoted words is his;
    // what the preacher says after it (often a question to the room) is not.
    const lastQuoted = quotedAuthor ? chunks.reduce((lastIdx, c, i) => (/[“‘”’]/.test(c.text.replace(/(\w)’(\w)/g, "$1$2")) ? i : lastIdx), -1) : -1;
    chunks.forEach((chunk, i) => {
      if (i <= lastQuoted) {
        // "Charles Spurgeon wrote, “…”" — the name is shown as the attribution, so the lead-in
        // would put it on screen twice. Take the lead-in off the first slide and say so.
        let text = chunk.text;
        if (i === 0) {
          const lead = text.match(/^(.{2,80}?)\s+(?:once\s+)?(?:wrote|writes|said|says|put it(?:\s+this\s+way)?|observed|noted)\s*[,:]\s*(?=[“"‘])/);
          if (lead && lead[1].trim() === quotedAuthor) {
            text = text.slice(lead[0].length);
            notes.push(`Took “${lead[0].trim()}” off the quote slide, because ${quotedAuthor} is already shown as the attribution. Put it back in the plan if you want it on screen.`);
          }
        }
        items.push({ type: "QUOTE", author: quotedAuthor, text });
      } else items.push({ type: chunk.kind, text: chunk.text });
    });
    if (chunks.length > 1) {
      notes.push(`One marked paragraph became ${chunks.length} slides so each stays large: “${short(clean)}”. Merge them in the plan if you want it on one slide.`);
    }
  }
  return { items, notes, stats: { paragraphs: paragraphs.length, spokenOnly: skipped } };
}

// ─── Slide plan (the human-editable file) ────────────────────────────────────
// Tags are upper-case only, so a manuscript line such as "[Question]" is not mistaken for a plan.
const PLAN_TAG = /^\[(TITLE|STATEMENT|SCRIPTURE|QUOTE|QUESTION|CONTRAST|POINTS|BLANK|BREATHE)\b([^\]]*)\]\s*$/;
export const isPlanText = (raw) => raw.split("\n").some((l) => PLAN_TAG.test(l.trim()));

const HEADER_KEYS = ["series", "title", "kicker", "script", "translation", "look", "build"];

export function formatPlan({ meta, items, notes = [] }, rebuildCommand) {
  const out = [];
  out.push("# SLIDE PLAN — this is exactly what will be on the screen. Edit it, then rebuild:");
  out.push(`#   ${rebuildCommand}`);
  out.push("#");
  for (const key of HEADER_KEYS) {
    if (meta[key]) out.push(`# ${key[0].toUpperCase()}${key.slice(1)}: ${meta[key]}`);
  }
  out.push("#");
  out.push("# Slide types: [TITLE] [STATEMENT] [SCRIPTURE John 3:16] [QUOTE Author] [QUESTION] [CONTRAST] [POINTS Heading] [BLANK]");
  out.push("# Put *stars* around words to highlight them. A line `tone: light` or `tone: dark` under a tag changes that background.");
  out.push("# Scripture is shown word for word as typed here; long passages are split across slides for you.");
  out.push("# The Translation line above labels every passage. To label one passage differently, end its tag with it: [SCRIPTURE John 3:16 KJV]");
  if (notes.length) {
    out.push("#");
    out.push("# PLEASE CHECK:");
    for (const n of notes) out.push(`#  - ${n}`);
  }
  out.push("");
  for (const item of items) {
    switch (item.type) {
      case "TITLE":
        out.push("[TITLE]", item.text);
        if (item.kicker) out.push(`kicker: ${item.kicker}`);
        if (item.script) out.push(`script: ${item.script}`);
        break;
      case "SCRIPTURE":
        // The plan's "# Translation:" line is the label for every passage; a tag carries its own only when it differs.
        out.push(`[SCRIPTURE ${formatReference(item.ref, item.translation && item.translation !== meta.translation ? item.translation : "")}]`, scriptureWithVerseNumbers(item));
        break;
      case "QUOTE":
        out.push(`[QUOTE ${item.author ?? ""}]`.replace(" ]", "]"), item.text);
        break;
      case "CONTRAST":
        out.push("[CONTRAST]", `${item.left.title} | ${item.left.note ?? ""}`.trim(), `${item.right.title} | ${item.right.note ?? ""}`.trim());
        break;
      case "POINTS":
        out.push(`[POINTS ${item.heading ?? ""}]`.replace(" ]", "]"), ...item.points.map((p, i) => `${i + 1}. ${p.title}${p.body ? ` | ${p.body}` : ""}`));
        break;
      case "BLANK":
        out.push("[BLANK]");
        break;
      default:
        out.push(`[${item.type}]`, item.text);
    }
    if (item.tone) out.push(`tone: ${item.tone}`);
    out.push("");
  }
  return `${out.join("\n").trimEnd()}\n`;
}

/** Writes verse numbers back as (20) markers so the plan keeps per-slide references. */
function scriptureWithVerseNumbers(item) {
  if (!item.verseStarts?.length) return item.text;
  const words = item.text.split(/\s+/);
  const at = new Map(item.verseStarts.map((s) => [s.wordIndex, s.verse]));
  return words.map((w, i) => (at.has(i) ? `(${at.get(i)}) ${w}` : w)).join(" ");
}

/**
 * Reads (20) verse markers out of plan scripture text. Only numbers inside the passage's own
 * verse range count as markers; any other "(3)" is part of the text and stays.
 */
function scriptureFromPlan(text, ref) {
  const verseStarts = [];
  const words = [];
  const inRange = (n) => ref?.from != null && !ref.toChapter && n >= ref.from && n <= (ref.to ?? ref.from);
  for (const token of text.split(/\s+/).filter(Boolean)) {
    const m = token.match(/^\((\d{1,3})\)$/);
    if (m && inRange(Number(m[1]))) verseStarts.push({ verse: Number(m[1]), wordIndex: words.length });
    else words.push(token);
  }
  // Markers are only useful when they cover the passage from its first word (see stripVerseNumbers).
  const complete = verseStarts.length > 0 && verseStarts[0].wordIndex === 0 && verseStarts.every((v, i) => i === 0 || v.verse === verseStarts[i - 1].verse + 1) && verseStarts[verseStarts.length - 1].verse === (ref.to ?? ref.from);
  return { text: words.join(" "), verseStarts: complete ? verseStarts : [], hadMarkers: verseStarts.length > 0 };
}

/**
 * Reads a slide plan. Nothing typed under a tag is dropped: a line is only treated as a comment
 * when it starts with "# " (hash and a space), and only `tone:` (any slide) and `kicker:` /
 * `script:` (title slides) are read as settings.
 */
export function parsePlan(raw, options = {}) {
  const notes = [];
  const meta = {};
  const items = [];
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  let cur = null;
  const push = () => {
    if (!cur) return;
    const body = cur.lines.join(" ").replace(/\s+/g, " ").trim();
    const base = cur.tone ? { tone: cur.tone } : {};
    switch (cur.tag) {
      case "TITLE":
        items.push({ type: "TITLE", text: body || meta.title || "", kicker: cur.opts.kicker ?? meta.kicker, script: cur.opts.script ?? meta.script, ...base });
        break;
      case "SCRIPTURE": {
        const parsed = parseReference(cur.arg);
        if (!parsed) notes.push(`Could not read the reference “${cur.arg}”, so it will be shown exactly as typed. Write it like “John 3:16–17”.`);
        const ref = parsed ?? { label: cur.arg, from: null, to: null };
        let text = body;
        let verseStarts = [];
        const fromPlan = scriptureFromPlan(text, ref);
        if (fromPlan.hadMarkers) ({ text, verseStarts } = fromPlan);
        else if (parsed?.from != null && !parsed.toChapter && /(^|\s)\d{1,3}\s/.test(text)) ({ text, verseStarts } = stripVerseNumbers(text, parsed.from, parsed.to));
        if (!text) {
          notes.push(`[SCRIPTURE ${cur.arg}] has no text under it, so it was left out. Paste the passage from your Bible (the studio does not look verses up).`);
          break;
        }
        items.push({ type: "SCRIPTURE", ref, translation: parsed?.translation ?? meta.translation ?? options.translation ?? "", text: smartQuotes(text), verseStarts, ...base });
        break;
      }
      case "QUOTE":
        if (body) items.push({ type: "QUOTE", author: cur.arg || undefined, text: smartQuotes(body), ...base });
        break;
      case "CONTRAST": {
        const rows = cur.lines.filter(Boolean);
        if (rows.length !== 2) notes.push(`[CONTRAST] needs exactly two lines (left, then right); it has ${rows.length}. ${rows.length > 2 ? `Left off the screen: “${rows.slice(2).join(" / ")}”` : ""}`.trim());
        const side = (row = "") => {
          const [title, ...rest] = row.split("|").map((x) => x.trim());
          return { title: title ?? "", note: rest.join(" | ") || undefined };
        };
        if (rows.length >= 2) items.push({ type: "CONTRAST", left: side(rows[0]), right: side(rows[1]), ...base });
        break;
      }
      case "POINTS": {
        const points = cur.lines.filter(Boolean).map((l) => {
          const [title, ...rest] = l.replace(/^\s*(?:\d+[.)]|[-•])\s+/, "").split("|").map((x) => x.trim());
          return { title, body: rest.join(" | ") || undefined };
        });
        if (points.length) items.push({ type: "POINTS", heading: cur.arg || undefined, points, ...base });
        break;
      }
      case "BLANK":
      case "BREATHE":
        items.push({ type: "BLANK", ...base });
        if (body) notes.push(`Text under [${cur.tag}] is not shown (a blank slide has no words): “${body.slice(0, 50)}”`);
        break;
      default:
        if (body) items.push({ type: cur.tag, text: smartQuotes(body), ...base });
    }
    cur = null;
  };
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!cur) {
      const header = line.match(/^#\s*([A-Za-z]+)\s*:\s*(.+)$/);
      if (header) {
        const key = header[1].toLowerCase();
        if (HEADER_KEYS.includes(key)) meta[key] = header[2].trim();
        else if (!meta.title && items.length === 0) {
          // Older format: "# Series: Week title"
          meta.series = header[1].trim();
          meta.title = header[2].trim();
        }
        continue;
      }
      // Comment lines are written by the plan writer as "# …"; "#1 priority" is ordinary text.
      if (line === "#" || line.startsWith("# ")) continue;
    }
    const tag = line.match(PLAN_TAG);
    if (tag) {
      push();
      cur = { tag: tag[1], arg: tag[2].trim(), lines: [], opts: {} };
      continue;
    }
    if (!line) {
      push();
      continue;
    }
    if (!cur && line.startsWith("> ")) {
      // Older format: > "Quote text." — Author   (the author follows the LAST dash)
      const quoted = line.slice(2).match(/^(.*\S)\s+[—–]\s*([A-Z][^—–]*)$/);
      const text = (quoted ? quoted[1] : line.slice(2)).replace(/^["“]|["”]$/g, "");
      items.push({ type: "QUOTE", text: smartQuotes(text), author: quoted?.[2].trim() });
      continue;
    }
    if (!cur) cur = { tag: /\?[”"’']?$/.test(line) ? "QUESTION" : "STATEMENT", arg: "", lines: [], opts: {} };
    const tone = line.match(/^tone:\s*(light|dark|primary)\s*$/);
    if (tone) {
      cur.tone = tone[1] === "primary" ? undefined : tone[1];
      continue;
    }
    const titleOption = cur.tag === "TITLE" ? line.match(/^(kicker|script):\s*(.+)$/) : null;
    if (titleOption) {
      cur.opts[titleOption[1]] = titleOption[2].trim();
      continue;
    }
    cur.lines.push(line.replace(/^##\s+/, ""));
  }
  push();
  return { meta, items, notes };
}

// ─── Items → deck slides ─────────────────────────────────────────────────────
const MAX_POINTS_PER_SLIDE = 4;

const idLabel = (s) =>
  String(s)
    .replace(/[*“”‘’"']/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 26)
    .replace(/-$/, "") || "Slide";

/**
 * Builds kit slides from plan items.
 * options: { prefix, maxScriptureWords, scriptureWordsFor?: (itemIndex) => number }
 */
export function slidesFromItems(items, options = {}) {
  const { prefix = "SRM", maxScriptureWords = 36, scriptureWordsFor } = options;
  const slides = [];
  let n = 1;
  const id = (label) => `${prefix}-${String(n++).padStart(2, "0")}-${idLabel(label)}`;
  items.forEach((item, itemIndex) => {
    const tone = item.tone ? { tone: item.tone } : {};
    const src = { planItem: itemIndex };
    switch (item.type) {
      case "TITLE":
        slides.push({ slide: { id: id("Title"), layout: "kit-title", headline: item.text, ...(item.kicker ? { kicker: item.kicker } : {}), ...(item.script ? { script: item.script } : {}), ...tone }, ...src });
        break;
      case "STATEMENT":
        slides.push({ slide: { id: id(item.text), layout: "kit-statement", body: item.text, ...tone }, ...src });
        break;
      case "QUESTION":
        slides.push({ slide: { id: id(item.text), layout: "kit-question", body: item.text, ...tone }, ...src });
        break;
      case "QUOTE":
        slides.push({ slide: { id: id(item.author ? `${item.author} quote` : item.text), layout: "kit-quote", body: item.text, ...(item.author ? { author: item.author } : {}), ...tone }, ...src });
        break;
      case "SCRIPTURE": {
        const budget = scriptureWordsFor?.(itemIndex) ?? maxScriptureWords;
        const parts = splitPassage(item.text, budget);
        parts.forEach((part, k) => {
          const a = verseAt(item.verseStarts ?? [], part.firstWord);
          const b = verseAt(item.verseStarts ?? [], part.lastWord);
          const ref = a != null && b != null && item.ref.from != null ? { ...item.ref, from: a, to: b } : item.ref;
          const label = `${item.ref.book} ${item.ref.chapter} ${ref.from ?? ""}${parts.length > 1 ? ` ${String.fromCharCode(97 + k)}` : ""}`;
          slides.push({ slide: { id: id(label), layout: "kit-scripture", body: part.text, reference: formatReference(ref, item.translation), ...tone }, ...src });
        });
        break;
      }
      case "CONTRAST":
        slides.push({
          slide: { id: id(`${item.left.title} vs ${item.right.title}`), layout: "kit-contrast", leftTitle: item.left.title, ...(item.left.note ? { leftScript: item.left.note } : {}), rightTitle: item.right.title, ...(item.right.note ? { rightScript: item.right.note } : {}) },
          ...src,
        });
        break;
      case "POINTS": {
        // A slide holds up to four points; a longer list continues on the next slide, numbering intact.
        const groups = Math.ceil(item.points.length / MAX_POINTS_PER_SLIDE);
        const perSlide = Math.ceil(item.points.length / groups);
        for (let g = 0; g < groups; g++) {
          const start = g * perSlide;
          slides.push({
            slide: {
              id: id(`${item.heading ?? "Points"}${groups > 1 ? ` ${g + 1}` : ""}`),
              layout: "kit-points",
              ...(item.heading ? { kicker: item.heading } : {}),
              points: item.points.slice(start, start + perSlide).map((p, i) => ({ num: String(start + i + 1), title: p.title, body: p.body ?? p.title })),
              ...tone,
            },
            ...src,
          });
        }
        break;
      }
      case "BLANK":
        slides.push({ slide: { id: id("Blank"), layout: "kit-blank", ...tone }, ...src });
        break;
      default:
        break;
    }
  });
  return slides;
}

/**
 * How many words fit comfortably on one slide for this screen, from the safe box and the
 * minimum text sizes (mirrors src/core/churchConfig.ts). The fit check confirms it by measuring.
 */
export function wordBudgets(config) {
  const { width, height, safeHorizontalPct, safeVerticalPct } = config.screen;
  const safeW = width - 2 * Math.round(width * safeHorizontalPct);
  const safeH = height - 2 * Math.round(height * safeVerticalPct);
  const unit = safeH / 560;
  const boxW = safeW - 48 * unit;
  const boxH = safeH - 48 * unit;
  const minScripture = config.typography?.scripture ?? 44 * unit;
  const minStatement = config.typography?.statement ?? 54 * unit;
  const capacity = (size, lineHeight, maxLines, charEm, usableH) => {
    const linesFit = Math.min(maxLines, Math.floor(usableH / (size * lineHeight)));
    return Math.floor((linesFit * (boxW / (size * charEm))) / 5.7);
  };
  const scripture = capacity(minScripture * 1.25, 1.24, 7, 0.42, boxH - 90 * unit);
  const statement = capacity(minStatement * 1.3, 1.16, 5, 0.5, boxH);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  return { scripture: clamp(Math.round(scripture * 0.9), 12, 40), statement: clamp(Math.round(statement * 0.8), 8, 22) };
}
