/**
 * React markdown extraction regression (Phase 8: no TS retrieval pipeline).
 * Run: npx tsx src/features/kb/reactExtract.check.ts
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyDuplicate } from "./duplicates";
import { matchQuestionHeading, parseMarkdownQaDetailed } from "./markdownQa";
import { fingerprintQuestion } from "./normalize";
import {
  getKbItems,
  mergeImported,
  resetKbFromV2,
  searchKb,
} from "./store";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

const here = dirname(fileURLToPath(import.meta.url));
const md = readFileSync(join(here, "fixtures/react-core.md"), "utf8");

{
  const hit = matchQuestionHeading("1.  ### What is React?");
  assert(hit?.question === "What is React?", `heading match got ${hit?.question}`);
}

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

{
  resetKbFromV2();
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
  assert(getKbItems().length >= 1, "kb items present");
}

console.log("reactExtract.check: ok");
