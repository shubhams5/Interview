import test from "node:test";
import assert from "node:assert/strict";
import { escapeHtml, createHighlighter, setText } from "../js/utils.js";

const REGRESSION = "What is wrong with users.map(user => { <div>{user.name}</div> });?";

test("escapeHtml escapes all special chars", () => {
  assert.equal(escapeHtml(`<a href="x">&'</a>`), "&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;");
});

test("highlighter without tokens escapes", () => {
  assert.equal(createHighlighter([])(REGRESSION).includes("<div>"), false);
});

test("highlighter never emits data angle brackets, only its own <mark>", () => {
  for (const tokens of [["users"], ["div"], ["lt"], ["amp"], ["gt"], ["<div>"], ["&"], ["quot", "#39"], ["mark"]]) {
    const html = createHighlighter(tokens)(REGRESSION + ` & "q" 'a'`);
    const stripped = html.replaceAll('<mark class="match-highlight">', "").replaceAll("</mark>", "");
    assert.equal(/[<>]/.test(stripped), false, `tokens=${tokens}: ${html}`);
  }
});

test("highlighter output decodes back to original text", () => {
  const decode = (h) =>
    h.replace(/<\/?mark[^>]*>/g, "").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&amp;", "&");
  for (const tokens of [["lt"], ["amp"], ["div"], ["<div>"]]) {
    assert.equal(decode(createHighlighter(tokens)(REGRESSION)), REGRESSION);
  }
});

test("highlighter marks matches case-insensitively", () => {
  assert.equal(createHighlighter(["react"])("React & more"), '<mark class="match-highlight">React</mark> &amp; more');
});

test("setText uses textContent without highlighter, escaped html with", () => {
  const el = {};
  setText(el, REGRESSION, null);
  assert.equal(el.textContent, REGRESSION);
  assert.equal(el.innerHTML, undefined);
  const el2 = {};
  setText(el2, REGRESSION, createHighlighter(["users"]));
  assert.equal(el2.innerHTML.includes("<div>"), false);
});
