import type { KbRecord } from "./types";
import {
  fingerprintQuestion as kbFingerprint,
  normalizeQuestion as kbNormalize,
} from "./queryNormalize";

/** Deterministic question normalize — shared with duplicates. */
export function normalizeQuestion(q: string): string {
  return kbNormalize(q);
}

const DIFFICULTY_CANON: Record<string, string> = {
  easy: "easy",
  basic: "easy",
  medium: "medium",
  intermediate: "medium",
  hard: "hard",
  advanced: "hard",
};

/** Match canonical Easy/Medium/Hard filters against legacy basic/intermediate/advanced values. */
export function difficultyMatches(recordDiff: unknown, filterDiff: string): boolean {
  const f = filterDiff.trim().toLowerCase();
  if (!f) return true;
  const r = String(recordDiff || "").trim().toLowerCase();
  if (!r) return false;
  return r === f || (DIFFICULTY_CANON[r] ?? r) === (DIFFICULTY_CANON[f] ?? f);
}

export function fingerprintQuestion(q: string): string {
  return kbFingerprint(q);
}

export function validateRecord(raw: unknown): { ok: true; record: KbRecord } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "not an object" };
  const r = raw as Partial<KbRecord>;
  if (!r.question || typeof r.question !== "string") return { ok: false, error: "missing question" };
  if (!r.answer || typeof r.answer !== "string") return { ok: false, error: "missing answer" };
  if (!r.id || typeof r.id !== "string") return { ok: false, error: "missing id" };
  if (!r.topic || typeof r.topic !== "string") return { ok: false, error: "missing topic" };
  return {
    ok: true,
    record: {
      id: r.id,
      question: r.question.trim(),
      answer: r.answer.trim(),
      shortAnswer: r.shortAnswer?.trim() || undefined,
      topic: r.topic.trim(),
      subtopics: r.subtopics || (r.category ? [r.category] : undefined),
      category: r.category || r.subtopics?.[0],
      difficulty: r.difficulty || "intermediate",
      tags: Array.isArray(r.tags) ? r.tags : [],
      aliases: Array.isArray(r.aliases) ? r.aliases : [],
      codeExamples: r.codeExamples,
      code: r.code,
      followUps: r.followUps,
      references: r.references,
      source: r.source,
      version: typeof r.version === "number" ? r.version : 3,
      status: r.status || "active",
      companies: r.companies,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    },
  };
}

export function makeId(topic: string, question: string): string {
  const base = `${topic}-${question}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
  let h = 2166136261;
  const s = `${topic}|${question}`;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${base}-${(h >>> 0).toString(36)}`;
}
