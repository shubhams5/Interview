/**
 * Ingestion / Markdown Q&A / normalize self-check.
 * Run: npx tsx src/features/kb/ingest.check.ts
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  parseCodingExerciseMarkdown,
  parseJsonPayload,
  parseMarkdownQa,
  parseMarkdownQaDetailed,
  parsePlainTextQa,
} from "./ingest";
import { matchQuestionHeading } from "./markdownQa";
import { migrateLegacyArray } from "./migrate";
import { fingerprintQuestion, validateRecord } from "./normalize";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

const here = dirname(fileURLToPath(import.meta.url));
const fixtures = join(here, "fixtures");

{
  const md = `## What is a closure?\n\nA function with lexical scope.\n\n\`\`\`js\nconst f = () => x;\n\`\`\`\n`;
  const recs = parseMarkdownQa(md, { topic: "JS" });
  assert(recs.length === 1, "md one record");
  assert(recs[0].question.includes("closure"), "md question");
  assert(recs[0].codeExamples?.[0]?.code.includes("const f"), "md code");
  assert(recs[0].answer.includes("```js"), "preserve fence in answer");
}

{
  assert(
    matchQuestionHeading("1. ### What are the possible ways to create objects in JavaScript")
      ?.question.includes("possible ways"),
    "numbered ### heading"
  );
  assert(
    matchQuestionHeading("#### 1. What is the output of below code")?.question.includes(
      "output of below"
    ),
    "atx-numbered heading"
  );
  assert(matchQuestionHeading("##### Answer: 4") == null, "answer heading rejected");
  assert(
    matchQuestionHeading("1. **Object literal syntax:**") == null,
    "nested bold list not question"
  );
}

{
  const sample = readFileSync(join(fixtures, "sample-formats.md"), "utf8");
  const { records, diag } = parseMarkdownQaDetailed(sample, {
    topic: "JS",
    filePath: "sample-formats.md",
  });
  assert(diag.skippedContent > 0, "TOC before QUESTIONS_START skipped");
  assert(records.length >= 5, `sample formats expected >=5 got ${records.length}`);
  assert(
    records.some((r) => r.question.toLowerCase().includes("closure")),
    "closure present"
  );
  assert(
    records.some((r) => r.question.toLowerCase().includes("hoisting")),
    "hoisting present"
  );
  assert(
    records.some((r) => r.question.includes("==") || r.question.includes("===")),
    "unnumbered ## question"
  );
  assert(
    records.some((r) => /iife/i.test(r.question)),
    "**Question:** form"
  );
  assert(
    records.filter((r) => /output of below code/i.test(r.question)).length >= 2,
    "details coding exercises"
  );
  assert(
    records.some((r) => r.answer.includes("typeof null") || r.answer.includes("object")),
    "details answer kept"
  );
  assert(
    records.some((r) => (r.answer.match(/\|/g) || []).length >= 3),
    "table preserved"
  );
}

{
  const exercise = readFileSync(
    join(fixtures, "coding-exercise-debounce-README.md"),
    "utf8"
  );
  const { records } = parseCodingExerciseMarkdown(exercise, {
    filePath: "coding-exercise/debounce-function/README.md",
  });
  assert(records.length === 1, "coding exercise one record");
  assert(records[0].tags?.includes("coding-exercise"), "coding tag");
  assert(records[0].answer.includes("## Problem"), "problem section");
  assert(records[0].codeExamples?.some((c) => c.code.includes("debounce")), "solution code");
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

{
  // Regression: sudheerj-style javascript.md fixture (518 numbered + coding block)
  const jsPath = join(fixtures, "javascript.md");
  const js = readFileSync(jsPath, "utf8");
  const { records, diag } = parseMarkdownQaDetailed(js, {
    topic: "JavaScript",
    filePath: "javascript.md",
  });
  const numberedInFile = (js.match(/^\s*\d+\.\s+#{1,6}\s+/gm) || []).length;
  assert(numberedInFile >= 500, `fixture still has many numbered headings (${numberedInFile})`);
  assert(
    records.length >= Math.floor(numberedInFile * 0.9),
    `javascript.md expected ~${numberedInFile}+ records, got ${records.length} (headings=${diag.headingsDetected}, rejected=${diag.rejected.length})`
  );
  assert(records.length > 100, "javascript.md large extract");
  assert(
    !diag.warnings.some((w) => /suspiciously low/i.test(w)),
    "no suspiciously-low warning on healthy parse"
  );
  // answers keep code
  assert(
    records.slice(0, 20).some((r) => r.answer.includes("```")),
    "code fences kept in answers"
  );
  // coding exercises after QUESTIONS_END
  const coding = records.filter((r) => /output of below code/i.test(r.question));
  assert(coding.length >= 50, `coding exercises expected >=50 got ${coding.length}`);
  console.log(
    `javascript.md: extracted=${records.length} headings=${diag.headingsDetected} rejected=${diag.rejected.length} coding=${coding.length}`
  );
}

{
  // Duplicates by fingerprint across two identical questions
  const md = `1. ### What is foo\n\nFoo answer.\n\n1. ### What is foo\n\nFoo answer again.\n`;
  const recs = parseMarkdownQa(md, { topic: "T" });
  assert(recs.length === 2, "parser emits both; dedupe is merge step");
  assert(
    fingerprintQuestion(recs[0].question) === fingerprintQuestion(recs[1].question),
    "duplicate fingerprint"
  );
}

console.log("ingest.check: ok");
