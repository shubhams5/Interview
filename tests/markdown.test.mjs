import test from "node:test";
import assert from "node:assert/strict";
import { renderInline, renderMarkdown } from "../js/markdown.js";
import { createHighlighter } from "../js/utils.js";

const ALLOWED_TAGS = ["p", "br", "strong", "code", "pre", "ul", "ol", "li", "div", "span", "button", "mark"];

// Removes every tag we emit. Anything left with < or > would be unescaped data.
function stripOwnTags(html) {
  return html.replace(new RegExp(`</?(${ALLOWED_TAGS.join("|")})(\\s[^<>]*)?/?>`, "g"), "");
}

const HOSTILE = [
  "<script>alert(1)</script>",
  "<img src=x onerror=alert(1)>",
  "`<b>x</b>`",
  "**<i>bold</i>**",
  "```js\n</code></pre><script>x</script>\n```",
  "```\nunclosed fence <b>",
  "unbalanced `backtick and **star",
  "- <a href=javascript:alert(1)>x</a>\n1. <svg onload=1>",
  "&lt;already&gt; & \"quotes\" 'single'",
  "```<script>```",
];

test("hostile input never leaks angle brackets from data", () => {
  for (const input of HOSTILE) {
    for (const highlighter of [undefined, createHighlighter(["script", "b", "x"])]) {
      const html = renderMarkdown(input, highlighter);
      assert.equal(/[<>]/.test(stripOwnTags(html)), false, `${input}\n=> ${html}`);
      assert.equal(/<(script|img|svg|a)\b/i.test(html), false, html);
    }
  }
});

test("regression: JSX question text stays literal", () => {
  const text = "What is wrong with users.map(user => { <div>{user.name}</div> });?";
  assert.equal(renderInline(text), "What is wrong with users.map(user =&gt; { &lt;div&gt;{user.name}&lt;/div&gt; });?");
});

test("inline code and bold", () => {
  assert.equal(renderInline("use `process.env` and **never** log"), "use <code>process.env</code> and <strong>never</strong> log");
});

test("unbalanced backticks and stars stay literal", () => {
  assert.equal(renderInline("a `b"), "a `b");
  assert.equal(renderInline("a ``"), "a ``");
  assert.equal(renderInline("a **b"), "a **b");
  assert.equal(renderInline("a `b\nc` d"), "a `b\nc` d");
});

test("paragraphs and line breaks", () => {
  assert.equal(renderMarkdown("one\ntwo\n\nthree"), "<p>one<br>two</p><p>three</p>");
  assert.equal(renderMarkdown(""), "");
  assert.equal(renderMarkdown(undefined), "");
});

test("bullet and numbered lists", () => {
  assert.equal(renderMarkdown("- a\n- **b**\n* c"), "<ul><li>a</li><li><strong>b</strong></li><li>c</li></ul>");
  assert.equal(renderMarkdown("1. one\n2) two"), "<ol><li>one</li><li>two</li></ol>");
  assert.equal(renderMarkdown("intro\n- a\noutro"), "<p>intro</p><ul><li>a</li></ul><p>outro</p>");
});

test("fenced code block keeps text, has Copy button, escapes", () => {
  const html = renderMarkdown("```js\nconst a = '<x>';\n  indented\n```");
  assert.match(html, /<span class="md-code-lang">js<\/span>/);
  assert.match(html, /class="copy-code-btn md-copy-btn"/);
  assert.match(html, /<pre><code>const a = &#39;&lt;x&gt;&#39;;\n {2}indented<\/code><\/pre>/);
});

test("unclosed fence runs to the end", () => {
  assert.match(renderMarkdown("```\na\nb"), /<pre><code>a\nb<\/code><\/pre>/);
});

test("highlighter marks matches in text and code, still escaped", () => {
  const highlighter = createHighlighter(["jwt"]);
  assert.equal(renderInline("Use `JWT` <tokens>", highlighter), 'Use <code><mark class="match-highlight">JWT</mark></code> &lt;tokens&gt;');
});
