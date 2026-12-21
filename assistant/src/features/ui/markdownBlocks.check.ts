import assert from "node:assert/strict";
import { parseInlineMarkdown, parseMarkdownBlocks } from "./markdownBlocks.ts";

const sample = [
  "Next.js provides the **Page Router** and **App Router**.",
  "",
  "| Feature | Page Router | App Router |",
  "|---|---|---|",
  "| Directory | Uses `pages/` | Uses `app/` |",
  "| Routing | File-based `pages/about.js` | Folder-based `app/about/page.tsx` |",
  "",
  "- **Server Components** by default",
  "- Nested layouts",
  "",
  "```ts",
  "export const runtime = 'edge';",
  "```",
].join("\n");

const blocks = parseMarkdownBlocks(sample);
assert.equal(blocks[0].type, "paragraph");
assert.equal(blocks[1].type, "table");
if (blocks[1].type === "table") {
  assert.deepEqual(blocks[1].headers, ["Feature", "Page Router", "App Router"]);
  assert.equal(blocks[1].rows.length, 2);
  assert.equal(blocks[1].rows[0][1], "Uses `pages/`");
}
assert.equal(blocks[2].type, "ul");
assert.equal(blocks[3].type, "code");
if (blocks[3].type === "code") {
  assert.equal(blocks[3].lang, "ts");
  assert.equal(blocks[3].code, "export const runtime = 'edge';");
}

const spans = parseInlineMarkdown("Use `pages/` for **Page Router** and *legacy* routes");
assert.deepEqual(spans, [
  { type: "text", text: "Use " },
  { type: "code", text: "pages/" },
  { type: "text", text: " for " },
  { type: "strong", text: "Page Router" },
  { type: "text", text: " and " },
  { type: "em", text: "legacy" },
  { type: "text", text: " routes" },
]);

console.log("markdownBlocks.check.ts OK");
