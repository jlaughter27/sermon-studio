/**
 * A small Markdown dialect for church handouts, turned into print-ready HTML.
 *
 *   # Title / ## Section / ### Subsection
 *   paragraphs, - bullets, 1. numbered items, **bold**, *italic*, --- (rule)
 *   > [SCRIPTURE John 3:16 NIV]       a scripture block: the following "> " lines are the passage,
 *   > For God so loved the world…     printed as a verse block and checked word for word
 *   > plain quoted text               an ordinary quotation
 *   [[word]]                          a fill-in blank: a line in the handout, the word in the answer key
 *   [lines: 3]                        three ruled lines for writing
 *   <<< page >>>                      start a new page
 *
 * Front matter between "---" lines at the top: title, size (letter | half-letter), kind.
 */

const escapeHtml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Inline marks. `mode` is "handout" (blanks shown as lines) or "key" (blanks filled in). */
const inline = (text, mode) =>
  escapeHtml(text)
    .replace(/\[\[([^\]]+)\]\]/g, (_, word) =>
      mode === "key" ? `<span class="blank filled">${word}</span>` : `<span class="blank" style="--chars:${Math.max(4, word.length)}"></span>`
    )
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");

export function parseFrontMatter(source) {
  const m = source.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { meta: {}, body: source };
  const meta = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (kv) meta[kv[1].toLowerCase()] = kv[2].trim();
  }
  return { meta, body: source.slice(m[0].length) };
}

/** Scripture blocks in a document: [{ ref, text, line }]. */
export function scriptureBlocks(body) {
  const blocks = [];
  const lines = body.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const head = lines[i].match(/^>\s*\[SCRIPTURE\s+([^\]]+)\]\s*$/);
    if (!head) continue;
    const text = [];
    let j = i + 1;
    while (j < lines.length && /^>/.test(lines[j]) && !/^>\s*\[SCRIPTURE/.test(lines[j])) {
      text.push(lines[j].replace(/^>\s?/, ""));
      j++;
    }
    blocks.push({ ref: head[1].trim(), text: text.join(" ").replace(/\s+/g, " ").trim(), line: i + 1 });
    i = j - 1;
  }
  return blocks;
}

/** Fill-in blanks in a document, in order. */
export const blanksIn = (body) => [...body.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]);

export function markdownToHtml(body, mode = "handout") {
  const lines = body.replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let list = null;
  let para = [];
  const flushPara = () => {
    if (para.length) out.push(`<p>${inline(para.join(" "), mode)}</p>`);
    para = [];
  };
  const closeList = () => {
    if (list) out.push(`</${list}>`);
    list = null;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      flushPara();
      closeList();
      continue;
    }
    if (trimmed === "<<< page >>>") {
      flushPara();
      closeList();
      out.push('<div class="page-break"></div>');
      continue;
    }
    const ruled = trimmed.match(/^\[lines:\s*(\d+)\]$/);
    if (ruled) {
      flushPara();
      closeList();
      out.push(`<div class="lines">${'<span class="line"></span>'.repeat(Math.min(20, Number(ruled[1])))}</div>`);
      continue;
    }
    const heading = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      flushPara();
      closeList();
      const level = heading[1].length;
      out.push(`<h${level}>${inline(heading[2], mode)}</h${level}>`);
      continue;
    }
    if (/^-{3,}$/.test(trimmed)) {
      flushPara();
      closeList();
      out.push("<hr>");
      continue;
    }
    const scripture = trimmed.match(/^>\s*\[SCRIPTURE\s+([^\]]+)\]$/);
    if (scripture) {
      flushPara();
      closeList();
      const text = [];
      while (i + 1 < lines.length && /^>/.test(lines[i + 1]) && !/^>\s*\[SCRIPTURE/.test(lines[i + 1])) text.push(lines[++i].replace(/^>\s?/, ""));
      out.push(`<blockquote class="scripture"><p>${inline(text.join(" "), mode)}</p><cite>${escapeHtml(scripture[1])}</cite></blockquote>`);
      continue;
    }
    if (/^>/.test(trimmed)) {
      flushPara();
      closeList();
      const text = [trimmed.replace(/^>\s?/, "")];
      while (i + 1 < lines.length && /^>/.test(lines[i + 1].trim()) && !/^>\s*\[SCRIPTURE/.test(lines[i + 1].trim())) text.push(lines[++i].trim().replace(/^>\s?/, ""));
      out.push(`<blockquote><p>${inline(text.join(" "), mode)}</p></blockquote>`);
      continue;
    }
    const bullet = trimmed.match(/^[-*]\s+(.*)$/);
    const numbered = trimmed.match(/^\d+[.)]\s+(.*)$/);
    if (bullet || numbered) {
      flushPara();
      const kind = bullet ? "ul" : "ol";
      if (list !== kind) {
        closeList();
        out.push(`<${kind}>`);
        list = kind;
      }
      out.push(`<li>${inline((bullet ?? numbered)[1], mode)}</li>`);
      continue;
    }
    closeList();
    para.push(trimmed);
  }
  flushPara();
  closeList();
  return out.join("\n");
}
