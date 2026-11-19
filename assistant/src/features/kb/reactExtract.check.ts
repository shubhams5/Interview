/**
 * React markdown extraction + retrieval regression.
 * Run: npx tsx src/features/kb/reactExtract.check.ts
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { matchQuestionHeading, parseMarkdownQaDetailed } from "./markdownQa";
import {
  getKbItems,
  mergeImported,
  resetKbFromV2,
  searchKb,
} from "./store";
import { resetEmbeddingIndex, retrievePipeline } from "../rag/pipeline";
import { fingerprintQuestion } from "../rag/queryNormalize";
import { classifyDuplicate } from "./duplicates";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

const here = dirname(fileURLToPath(import.meta.url));
const md = readFileSync(join(here, "fixtures/react-core.md"), "utf8");

// 1) Heading match with indented numbered ATX
{
  const hit = matchQuestionHeading("1.  ### What is React?");
  assert(hit?.question === "What is React?", `heading match got ${hit?.question}`);
}

// 2) Extract + answer + topic
{
  const { records, diag } = parseMarkdownQaDetailed(md, {
    topic: "React",
    filePath: "react.md",
  });
  assert(diag.parsed >= 3, `parsed ${diag.parsed}`);
  const react = records.find((r) => r.question === "What is React?");
  assert(react, "What is React? extracted");
  assert(
    /open-source|front-end JavaScript library/i.test(react!.answer),
    "answer has React definition"
  );
  assert(react!.topic === "React", `topic=${react!.topic}`);
}

// 3) Fingerprint: What ≠ Why
{
  assert(
    fingerprintQuestion("What is React?") !== fingerprintQuestion("Why React?"),
    "what/why fingerprints distinct"
  );
  assert(
    classifyDuplicate(
      {
        id: "a",
        question: "Why React?",
        answer: "A",
        topic: "React",
        version: 3,
        status: "active",
      },
      {
        id: "b",
        question: "What is React?",
        answer: "B",
        topic: "React",
        version: 3,
        status: "active",
      }
    ).kind !== "exact",
    "What is React? not exact-dup of Why React?"
  );
}

// 4) Import searchable + ranks above React.memo
{
  resetKbFromV2();
  resetEmbeddingIndex();
  const { records } = parseMarkdownQaDetailed(md, {
    topic: "React",
    filePath: "react.md",
  });
  const rep = mergeImported(records, false);
  assert(rep.added >= 1, `added ${rep.added} (skipped ${rep.skippedDuplicate})`);

  const found = searchKb("what is react", 10);
  assert(
    found.some((r) => r.question === "What is React?"),
    `searchable; got ${found.map((r) => r.question).join(" | ")}`
  );
  assert(
    found[0]?.question === "What is React?" ||
      found.findIndex((r) => r.question === "What is React?") <
        found.findIndex((r) => /React\.memo/i.test(r.question)),
    "What is React? ranks before React.memo in browse"
  );

  const r = retrievePipeline(getKbItems(), "What is React?", {
    embeddingProvider: "ngram-hash",
    limit: 5,
  });
  const topQ =
    r.usedHits[0]?.question || r.selectedHits[0]?.question || r.hits[0]?.question || "";
  assert(
    /What is React\?/i.test(topQ) && !/memo/i.test(topQ),
    `retrieval primary should be What is React? got "${topQ}" route=${r.answerRoute}`
  );
  assert(r.hits.length >= 1, "candidates preserved");
  // Secondary matches retained when available
  assert(
    r.hits.length >= 2 || r.selectedHits.length >= 1,
    `secondary/candidates: hits=${r.hits.length} selected=${r.selectedHits.length}`
  );
}

console.log("reactExtract.check: ok");
