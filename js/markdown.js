import { escapeHtml } from "./utils.js";

// Safe, small markdown subset. Every piece of data goes through escapeHtml (or the search highlighter,
// which escapes too) before any tag is added, so data can never inject HTML.
// Supports: `inline code`, **bold**, - / * bullets, 1. / 1) numbered lists, ``` fenced code, paragraphs.
// highlighter: optional (text) => safe HTML, used for every text segment.

const FENCE_OPEN = /^```\s*([\w+-]*)\s*$/;
const FENCE_CLOSE = /^```\s*$/;
const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;

export function renderInline(text, highlighter) {
  const esc = highlighter || escapeHtml;
  return String(text ?? "")
    .split(/(`[^`\n]+`)/)
    .map((part, i) => {
      if (i % 2) {
        return `<code>${esc(part.slice(1, -1))}</code>`;
      }

      return part
        .split(/(\*\*[^*\n]+\*\*)/)
        .map((segment, j) => (j % 2 ? `<strong>${esc(segment.slice(2, -2))}</strong>` : esc(segment)))
        .join("");
    })
    .join("");
}

export function renderMarkdown(text, highlighter) {
  const esc = highlighter || escapeHtml;
  const lines = String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n");
  const html = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    const fence = line.match(FENCE_OPEN);
    if (fence) {
      const body = [];
      i += 1;
      // ponytail: an unclosed fence runs to the end of the text (CommonMark behavior).
      while (i < lines.length && !FENCE_CLOSE.test(lines[i])) {
        body.push(lines[i]);
        i += 1;
      }
      i += 1;
      html.push(`<div class="md-code"><div class="md-code-head"><span class="md-code-lang">${escapeHtml(fence[1])}</span><button type="button" class="copy-code-btn md-copy-btn">Copy</button></div><pre><code>${esc(body.join("\n"))}</code></pre></div>`);
      continue;
    }

    const listPattern = BULLET.test(line) ? BULLET : NUMBERED.test(line) ? NUMBERED : null;
    if (listPattern) {
      const items = [];
      while (i < lines.length && listPattern.test(lines[i])) {
        items.push(`<li>${renderInline(lines[i].match(listPattern)[1], highlighter)}</li>`);
        i += 1;
      }
      const tag = listPattern === BULLET ? "ul" : "ol";
      html.push(`<${tag}>${items.join("")}</${tag}>`);
      continue;
    }

    const paragraph = [];
    while (i < lines.length && lines[i].trim() && !FENCE_OPEN.test(lines[i]) && !BULLET.test(lines[i]) && !NUMBERED.test(lines[i])) {
      paragraph.push(renderInline(lines[i], highlighter));
      i += 1;
    }
    html.push(`<p>${paragraph.join("<br>")}</p>`);
  }

  return html.join("");
}
