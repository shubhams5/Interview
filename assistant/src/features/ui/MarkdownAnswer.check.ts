import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MarkdownAnswer } from "./MarkdownAnswer.tsx";

const sample = [
  "## Key Concepts",
  "",
  "Use **hooks** with `useState` for *local* state.",
  "",
  "- **Immutable** updates",
  "- Derived values via `useMemo`",
  "",
  "1. Read state",
  "2. Schedule render",
  "",
  "```ts",
  "const [count, setCount] = useState(0);",
  "```",
  "",
  "| Hook | Purpose |",
  "|---|---|",
  "| `useState` | Local **state** |",
].join("\n");

const html = renderToStaticMarkup(createElement(MarkdownAnswer, { text: sample }));

assert.match(html, /<div class="a-text md-answer">/);
assert.match(html, /<p class="md-h md-h-2">Key Concepts<\/p>/);
assert.match(html, /<strong>hooks<\/strong>/);
assert.match(html, /<em>local<\/em>/);
assert.match(html, /<code class="md-inline-code">useState<\/code>/);
assert.match(
  html,
  /<ul class="md-list"><li><strong>Immutable<\/strong> updates<\/li><li>Derived values via <code class="md-inline-code">useMemo<\/code><\/li><\/ul>/
);
assert.match(html, /<ol class="md-list"><li>Read state<\/li><li>Schedule render<\/li><\/ol>/);
assert.match(
  html,
  /<pre class="md-pre"><code class="language-ts">const \[count, setCount\] = useState\(0\);<\/code><\/pre>/
);
assert.match(html, /<div class="md-table-wrap"><table class="md-table">/);

const plainHtml = renderToStaticMarkup(createElement(MarkdownAnswer, { text: "" }));
assert.equal(plainHtml, '<p class="a-text"></p>');

console.log("MarkdownAnswer.check.ts OK");
