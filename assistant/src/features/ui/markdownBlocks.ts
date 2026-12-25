export type InlineSpan =
  | { type: "text"; text: string }
  | { type: "strong"; text: string }
  | { type: "em"; text: string }
  | { type: "code"; text: string };

export type MarkdownBlock =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; lines: string[] }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "code"; lang: string; code: string }
  | { type: "table"; headers: string[]; rows: string[][] };

const TABLE_SEP_RE = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/;
const UL_RE = /^\s*[-*+]\s+(.*)$/;
const OL_RE = /^\s*\d+[.)]\s+(.*)$/;
const HEADING_RE = /^(#{1,4})\s+(.*)$/;
const FENCE_RE = /^```([a-zA-Z0-9_-]*)\s*$/;

function splitTableRow(line: string): string[] {
  const trimmed = line.trim();
  const inner = trimmed.replace(/^\|/, "").replace(/\|$/, "");
  const cells: string[] = [];
  let cur = "";
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] === "\\" && inner[i + 1] === "|") {
      cur += "|";
      i++;
      continue;
    }
    if (inner[i] === "|") {
      cells.push(cur.trim());
      cur = "";
      continue;
    }
    cur += inner[i];
  }
  cells.push(cur.trim());
  return cells;
}

function isTableHeaderPair(lines: string[], idx: number): boolean {
  if (idx + 1 >= lines.length) return false;
  if (!lines[idx].includes("|")) return false;
  if (!TABLE_SEP_RE.test(lines[idx + 1])) return false;
  return splitTableRow(lines[idx]).length >= 2;
}

export function parseInlineMarkdown(text: string): InlineSpan[] {
  const spans: InlineSpan[] = [];
  const re = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      spans.push({ type: "text", text: text.slice(last, m.index) });
    }
    const tok = m[0];
    if (tok.startsWith("`")) {
      spans.push({ type: "code", text: tok.slice(1, -1) });
    } else if (tok.startsWith("**")) {
      spans.push({ type: "strong", text: tok.slice(2, -2) });
    } else {
      spans.push({ type: "em", text: tok.slice(1, -1) });
    }
    last = m.index + tok.length;
  }
  if (last < text.length) {
    spans.push({ type: "text", text: text.slice(last) });
  }
  return spans.length ? spans : [{ type: "text", text }];
}

export function parseMarkdownBlocks(raw: string): MarkdownBlock[] {
  const lines = (raw || "").replace(/\r\n?/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    const fence = line.trim().match(FENCE_RE);
    if (fence) {
      const lang = fence[1] || "";
      i++;
      const codeLines: string[] = [];
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].trim().startsWith("```")) i++;
      blocks.push({ type: "code", lang, code: codeLines.join("\n") });
      continue;
    }

    if (isTableHeaderPair(lines, i)) {
      const headers = splitTableRow(lines[i]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        const cells = splitTableRow(lines[i]);
        while (cells.length < headers.length) cells.push("");
        rows.push(cells.slice(0, headers.length));
        i++;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    const h = line.trim().match(HEADING_RE);
    if (h) {
      blocks.push({ type: "heading", level: h[1].length, text: h[2].trim() });
      i++;
      continue;
    }

    if (UL_RE.test(line)) {
      const items: string[] = [];
      while (i < lines.length) {
        const um = lines[i].match(UL_RE);
        if (!um) break;
        items.push(um[1]);
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    if (OL_RE.test(line)) {
      const items: string[] = [];
      while (i < lines.length) {
        const om = lines[i].match(OL_RE);
        if (!om) break;
        items.push(om[1]);
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i];
      if (
        !cur.trim() ||
        FENCE_RE.test(cur.trim()) ||
        isTableHeaderPair(lines, i) ||
        HEADING_RE.test(cur.trim()) ||
        UL_RE.test(cur) ||
        OL_RE.test(cur)
      ) {
        break;
      }
      paraLines.push(cur);
      i++;
    }
    if (paraLines.length) {
      blocks.push({ type: "paragraph", lines: paraLines });
    }
  }

  return blocks;
}

function inlineToPlain(text: string): string {
  return parseInlineMarkdown(text)
    .map((span) => span.text)
    .join("");
}

/** Convert markdown answer to readable plain text for clipboard copy. */
export function markdownToPlainText(raw: string): string {
  const blocks = parseMarkdownBlocks(raw);
  if (!blocks.length) return (raw || "").trim();
  const parts: string[] = [];
  for (const block of blocks) {
    if (block.type === "heading") {
      parts.push(inlineToPlain(block.text));
    } else if (block.type === "paragraph") {
      parts.push(block.lines.map(inlineToPlain).join("\n"));
    } else if (block.type === "ul") {
      parts.push(block.items.map((item) => `- ${inlineToPlain(item)}`).join("\n"));
    } else if (block.type === "ol") {
      parts.push(
        block.items.map((item, i) => `${i + 1}. ${inlineToPlain(item)}`).join("\n")
      );
    } else if (block.type === "code") {
      parts.push(block.code);
    } else if (block.type === "table") {
      parts.push(block.headers.map(inlineToPlain).join(" | "));
      for (const row of block.rows) {
        parts.push(row.map(inlineToPlain).join(" | "));
      }
    }
  }
  return parts.join("\n\n").trim();
}
