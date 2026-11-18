/**
 * Markdown interview Q&A extraction.
 * Handles sudheerj-style `N. ### Question`, ATX headings, **Question:**, <details> answers.
 */

import { makeId } from "./normalize";
import { KB_FORMAT_VERSION, type KbRecord, type KbSource } from "./types";

export interface ExtractDiag {
  file: string;
  totalLines: number;
  headingsDetected: number;
  candidates: number;
  parsed: number;
  rejected: Array<{ reason: string; question?: string }>;
  warnings: string[];
  unsupportedPatterns: string[];
  skippedContent: number;
}

export interface MarkdownParseResult {
  records: KbRecord[];
  diag: ExtractDiag;
}

const QUESTION_START =
  /^(what|why|how|when|where|which|who|whom|whose|can|do|does|did|is|are|was|were|will|would|should|could|explain|describe|define|difference|compare|list|give|name|write|implement|create|design|tell|discuss|mention|state|identify|outline|summarize|provide|show|demonstrate|calculate|find|convert|optimize)\b/i;

const NON_QUESTION =
  /^(answer|note|notes|example|examples|output|hint|hints|tip|tips|solution|solutions|explanation|reference|references|see also|table of contents|contents|coding exercise|exercises?|bonus|summary|conclusion|introduction|overview|prerequisite|prerequisites|setup|installation|usage|api|properties|methods|options|parameters|returns?|type|syntax|browser support|polyfill|specification|related|further reading|back to top)\b/i;

function baseSource(partial?: Partial<KbSource>): KbSource {
  return {
    importedAt: new Date().toISOString(),
    licenseVerified: false,
    ...partial,
  };
}

function cleanQuestion(raw: string): string {
  return raw
    .replace(/^#+\s*/, "")
    .replace(/^\d+\.\s+/, "")
    .replace(/\*\*/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function isAnswerHeading(q: string): boolean {
  return /^(answer|ans)\b/i.test(q.trim());
}

function looksLikeQuestion(q: string): boolean {
  const t = q.trim();
  if (t.length < 8) return false;
  if (isAnswerHeading(t)) return false;
  if (NON_QUESTION.test(t)) return false;
  if (/^\[.+\]\(#.+\)$/.test(t)) return false; // TOC link-only heading
  if (/\?$/.test(t)) return true;
  if (QUESTION_START.test(t)) return true;
  if (/\b(vs\.?|versus|difference between|pros and cons)\b/i.test(t)) return true;
  return false;
}

type QHit = {
  question: string;
  level: number;
  kind: "numbered-atx" | "atx-numbered" | "atx" | "bold-q";
};

/** Detect a question heading line (not inside fenced code). */
export function matchQuestionHeading(line: string): QHit | null {
  // 1. ### What is …
  let m = /^\s*(\d+)\.\s+(#{1,6})\s+(.+?)\s*$/.exec(line);
  if (m) {
    const q = cleanQuestion(m[3]);
    if (!q || isAnswerHeading(q)) return null;
    if (!looksLikeQuestion(q) && q.length < 12) return null;
    return { question: q, level: m[2].length, kind: "numbered-atx" };
  }

  // #### 1. What is …  / ### 1. What …
  m = /^(#{2,5})\s+(\d+)\.\s+(.+?)\s*$/.exec(line);
  if (m) {
    const q = cleanQuestion(m[3]);
    if (!q || isAnswerHeading(q)) return null;
    if (!looksLikeQuestion(q) && !/\?$/.test(q) && q.length < 12) return null;
    return { question: q, level: m[1].length, kind: "atx-numbered" };
  }

  // **Question:** …
  m = /^\s*\*\*Question:\*\*\s*(.+?)\s*$/i.exec(line);
  if (m) {
    const q = cleanQuestion(m[1]);
    if (!q) return null;
    return { question: q, level: 3, kind: "bold-q" };
  }

  // ## / ### / #### unnumbered — heuristic only
  m = /^(#{2,4})\s+(.+?)\s*$/.exec(line);
  if (m) {
    const q = cleanQuestion(m[2]);
    if (!looksLikeQuestion(q)) return null;
    return { question: q, level: m[1].length, kind: "atx" };
  }

  // 1. What is … (plain numbered, no hashes) — only if question-shaped and not a bold label list
  m = /^\s*(\d+)\.\s+(?!\*\*)(?!`)(.+?)\s*$/.exec(line);
  if (m) {
    const q = cleanQuestion(m[2]);
    // Avoid nested answer lists: "1. Object literal syntax:"
    if (/:$/.test(q) && !/\?$/.test(q)) return null;
    if (!looksLikeQuestion(q)) return null;
    // Require strong signal — avoid grabbing every numbered paragraph
    if (!/\?$/.test(q) && !QUESTION_START.test(q)) return null;
    return { question: q, level: 3, kind: "numbered-atx" };
  }

  return null;
}

function stripTocAndMarkers(markdown: string): {
  text: string;
  skippedLines: number;
  hadStartMarker: boolean;
} {
  const raw = markdown.replace(/\r\n/g, "\n");
  const start = raw.search(/<!--\s*QUESTIONS_START\s*-->/i);
  let text = raw;
  let skippedLines = 0;
  let hadStartMarker = false;
  if (start >= 0) {
    hadStartMarker = true;
    const before = raw.slice(0, start);
    skippedLines = before.split("\n").length;
    text = raw.slice(start);
  }
  // Keep content after QUESTIONS_END (coding exercises live there)
  return { text, skippedLines, hadStartMarker };
}

function extractCodeExamples(
  answer: string
): Array<{ language?: string; code: string }> {
  const out: Array<{ language?: string; code: string }> = [];
  const re = /```(\w*)\r?\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(answer))) {
    const code = m[2].replace(/\s+$/, "");
    if (code.trim()) out.push({ language: m[1] || undefined, code });
  }
  return out;
}

function normalizeAnswer(body: string): string {
  let a = body.replace(/\r\n/g, "\n").trim();
  // Drop lone "back to top" nav lines
  a = a
    .split("\n")
    .filter((l) => !/\*\*\[⬆?\s*Back to Top\]\([^)]+\)\*\*/i.test(l.trim()))
    .join("\n")
    .trim();
  // Soften HTML details wrappers but keep inner markdown
  a = a
    .replace(/<\/?details[^>]*>/gi, "\n")
    .replace(/<summary[^>]*>[\s\S]*?<\/summary>/gi, "")
    .replace(/<\/?p>/gi, "\n")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return a;
}

function topicFromOpts(
  opts: { topic?: string; source?: Partial<KbSource>; filePath?: string },
  question: string
): { topic: string; tags: string[]; category?: string } {
  const file = opts.filePath || opts.source?.file || "";
  const coding =
    /coding-exercise/i.test(file) ||
    /\/question\.md$/i.test(file) ||
    /output of below code/i.test(question) ||
    /coding exercise/i.test(opts.topic || "");
  const topic =
    opts.topic ||
    (coding
      ? "Coding Exercise"
      : file
        ? file.replace(/\.[^.]+$/, "").split(/[/\\]/).pop() || "Imported"
        : "Imported");
  const tags = coding ? ["coding-exercise"] : [];
  return { topic, tags, category: coding ? "coding-exercise" : undefined };
}

/**
 * Parse interview Markdown into KbRecords with diagnostics.
 */
export function parseMarkdownQaDetailed(
  markdown: string,
  opts: { topic?: string; source?: Partial<KbSource>; filePath?: string } = {}
): MarkdownParseResult {
  const file = opts.filePath || opts.source?.file || "markdown";
  const { text, skippedLines, hadStartMarker } = stripTocAndMarkers(markdown);
  const lines = text.split("\n");
  const diag: ExtractDiag = {
    file,
    totalLines: markdown.replace(/\r\n/g, "\n").split("\n").length,
    headingsDetected: 0,
    candidates: 0,
    parsed: 0,
    rejected: [],
    warnings: [],
    unsupportedPatterns: [],
    skippedContent: skippedLines,
  };
  if (hadStartMarker) {
    diag.warnings.push(
      `Skipped ${skippedLines} lines before <!-- QUESTIONS_START --> (TOC / preamble)`
    );
  }

  const records: KbRecord[] = [];
  let inFence = false;
  let current: { question: string; kind: string } | null = null;
  let buf: string[] = [];
  let codingSection = /coding-exercise/i.test(file);

  const flush = () => {
    if (!current) return;
    diag.candidates += 1;
    const answer = normalizeAnswer(buf.join("\n"));
    buf = [];
    if (!answer) {
      diag.rejected.push({ reason: "empty answer", question: current.question });
      current = null;
      return;
    }
    if (answer.length < 3) {
      diag.rejected.push({ reason: "answer too short", question: current.question });
      current = null;
      return;
    }
    const meta = topicFromOpts(
      {
        ...opts,
        topic: codingSection ? opts.topic || "Coding Exercise" : opts.topic,
      },
      current.question
    );
    const codes = extractCodeExamples(answer);
    const id = makeId(meta.topic, current.question);
    const status =
      opts.source?.licenseVerified === false ? "needs_licence_review" : "active";
    records.push({
      id,
      question: current.question,
      answer,
      topic: meta.topic,
      category: meta.category,
      subtopics: meta.category ? [meta.category] : [],
      difficulty: meta.tags.includes("coding-exercise") ? "advanced" : "intermediate",
      tags: meta.tags,
      aliases: [],
      codeExamples: codes.length ? codes : undefined,
      version: KB_FORMAT_VERSION,
      status,
      source: baseSource({ title: current.question, ...opts.source }),
    });
    diag.parsed += 1;
    current = null;
  };

  for (const line of lines) {
    const fence = /^```/.test(line);
    if (fence) {
      inFence = !inFence;
      if (current) buf.push(line);
      continue;
    }
    if (inFence) {
      if (current) buf.push(line);
      continue;
    }

    if (/^#{1,3}\s+coding exercise\b/i.test(line)) {
      codingSection = true;
      // section header — not a question
      continue;
    }

    const hit = matchQuestionHeading(line);
    if (hit) {
      diag.headingsDetected += 1;
      flush();
      current = { question: hit.question, kind: hit.kind };
      continue;
    }

    // ##### Answer: … is content, not a new question
    if (current) buf.push(line);
  }
  flush();

  // Heuristic warning: many ###-like lines but few records
  const numberedHints = (text.match(/^\s*\d+\.\s+#{1,6}\s+/gm) || []).length;
  if (numberedHints >= 20 && diag.parsed < numberedHints * 0.5) {
    diag.warnings.push(
      `File looks like it has ~${numberedHints} numbered question headings but only ${diag.parsed} records parsed`
    );
  }
  if (numberedHints >= 50 && diag.parsed <= 5) {
    diag.warnings.push(
      "Extraction suspiciously low vs apparent question count — import not marked fully successful"
    );
  }

  // details without matching questions
  const detailsCount = (text.match(/<details[\s>]/gi) || []).length;
  if (detailsCount > 0 && diag.parsed === 0) {
    diag.unsupportedPatterns.push("HTML <details> answers present but no questions matched");
  }

  return { records, diag };
}

/** Back-compat: records only. */
export function parseMarkdownQa(
  markdown: string,
  opts: { topic?: string; source?: Partial<KbSource>; filePath?: string } = {}
): KbRecord[] {
  return parseMarkdownQaDetailed(markdown, opts).records;
}

/**
 * Coding-exercise README / question.md — problem + solution style.
 */
export function parseCodingExerciseMarkdown(
  markdown: string,
  opts: { topic?: string; source?: Partial<KbSource>; filePath?: string } = {}
): MarkdownParseResult {
  const file = opts.filePath || opts.source?.file || "exercise.md";
  const text = markdown.replace(/\r\n/g, "\n");
  const diag: ExtractDiag = {
    file,
    totalLines: text.split("\n").length,
    headingsDetected: 0,
    candidates: 0,
    parsed: 0,
    rejected: [],
    warnings: [],
    unsupportedPatterns: [],
    skippedContent: 0,
  };

  // Prefer shared Q&A parser first
  const primary = parseMarkdownQaDetailed(markdown, {
    ...opts,
    topic: opts.topic || "Coding Exercise",
    filePath: file,
  });
  if (primary.records.length > 0) {
    for (const r of primary.records) {
      if (!r.tags?.includes("coding-exercise")) {
        r.tags = [...(r.tags || []), "coding-exercise"];
      }
      r.category = r.category || "coding-exercise";
    }
    return primary;
  }

  // Fallback: title + body as one exercise record
  const titleM = /^#\s+(.+)$/m.exec(text);
  const title = titleM ? cleanQuestion(titleM[1]) : file.split(/[/\\]/).pop() || "Exercise";
  diag.headingsDetected = 1;
  diag.candidates = 1;

  const problem =
    /##\s*problem\b([\s\S]*?)(?=^##\s|$)/im.exec(text)?.[1]?.trim() ||
    /##\s*description\b([\s\S]*?)(?=^##\s|$)/im.exec(text)?.[1]?.trim() ||
    "";
  const constraints =
    /##\s*constraints?\b([\s\S]*?)(?=^##\s|$)/im.exec(text)?.[1]?.trim() || "";
  const examples =
    /##\s*examples?\b([\s\S]*?)(?=^##\s|$)/im.exec(text)?.[1]?.trim() || "";
  const solution =
    /##\s*(solution|approach|answer)\b([\s\S]*?)(?=^##\s|$)/im.exec(text)?.[2]?.trim() ||
    "";

  const parts = [
    problem && `## Problem\n\n${problem}`,
    constraints && `## Constraints\n\n${constraints}`,
    examples && `## Examples\n\n${examples}`,
    solution && `## Solution\n\n${solution}`,
  ].filter(Boolean);

  let answer = parts.join("\n\n").trim();
  if (!answer) {
    // Whole file minus H1
    answer = text.replace(/^#\s+.+\n+/, "").trim();
  }
  if (!answer) {
    diag.rejected.push({ reason: "empty exercise body", question: title });
    return { records: [], diag };
  }

  const codes = extractCodeExamples(answer);
  const topic = opts.topic || "Coding Exercise";
  const question = title.match(/\?$/) || QUESTION_START.test(title) ? title : `${title} — implement / explain`;
  const record: KbRecord = {
    id: makeId(topic, question),
    question,
    answer,
    topic,
    category: "coding-exercise",
    subtopics: ["coding-exercise"],
    difficulty: "advanced",
    tags: ["coding-exercise"],
    aliases: [],
    codeExamples: codes.length ? codes : undefined,
    version: KB_FORMAT_VERSION,
    status: opts.source?.licenseVerified === false ? "needs_licence_review" : "active",
    source: baseSource({ title: question, ...opts.source }),
  };
  diag.parsed = 1;
  return { records: [record], diag };
}

export function isCodingExercisePath(path: string): boolean {
  if (/coding-exercise/i.test(path)) return true;
  if (/(^|[/\\])question\.md$/i.test(path)) return true;
  if (/(^|[/\\])readme\.md$/i.test(path) && /exercise|challenge|problem/i.test(path)) {
    return true;
  }
  return false;
}
