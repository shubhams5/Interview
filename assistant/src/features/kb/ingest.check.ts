/**
 * Ingestion / normalize / migrate self-check.
 * Run: npx tsx src/features/kb/ingest.check.ts
 */
import { parseMarkdownQa, parseJsonPayload, parsePlainTextQa } from "./ingest";
import { migrateLegacyArray } from "./migrate";
import { fingerprintQuestion, validateRecord } from "./normalize";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

{
  const md = `## What is a closure?\n\nA function with lexical scope.\n\n\`\`\`js\nconst f = () => x;\n\`\`\`\n`;
  const recs = parseMarkdownQa(md, { topic: "JS" });
  assert(recs.length === 1, "md one record");
  assert(recs[0].question.includes("closure"), "md question");
  assert(recs[0].codeExamples?.[0]?.code.includes("const f"), "md code");
}

{
  const json = JSON.stringify([
    { id: "a1", topic: "T", question: "Q1?", answer: "A1" },
    { id: "a2", topic: "T", question: "Q2?", answer: "A2" },
  ]);
  const recs = parseJsonPayload(json);
  assert(recs.length === 2, "json array");
}

{
  const txt = `Q: What is TCP?\nA: Reliable stream protocol.\n\nQ: What is UDP?\nA: Datagram protocol.`;
  const recs = parsePlainTextQa(txt);
  assert(recs.length === 2, "plain qa");
}

{
  const bad = validateRecord({ question: "only q" });
  assert(!bad.ok, "reject missing answer");
}

{
  const migrated = migrateLegacyArray([
    {
      id: "x",
      topic: "Node",
      category: "Runtime",
      question: "Explain Event Loop.",
      answer: "Callbacks when stack empty.",
      difficulty: "Medium",
      tags: ["node"],
      code: "setTimeout(()=>{},0)",
    },
  ]);
  assert(migrated[0].difficulty === "intermediate", "medium→intermediate");
  assert(migrated[0].codeExamples?.[0]?.code.includes("setTimeout"), "code migrated");
  assert(
    fingerprintQuestion("Explain Event Loop.") === fingerprintQuestion("explain event loop"),
    "fingerprint"
  );
}

console.log("ingest.check: ok");
