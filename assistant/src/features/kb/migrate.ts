import type { KbItem } from "../../types";
import { KB_FORMAT_VERSION, type KbRecord, type KbSource } from "./types";
import { makeId } from "./normalize";

/** Legacy v2 row shape from questions.v2.json */
export interface LegacyKbRow {
  id?: string;
  topic?: string;
  category?: string;
  question: string;
  answer: string;
  difficulty?: string;
  tags?: string[];
  companies?: string[];
  code?: string;
  references?: Array<string | Record<string, unknown>>;
  source?: string;
  createdAt?: string;
  updatedAt?: string;
}

function mapDifficulty(d?: string): string {
  if (!d) return "intermediate";
  const x = d.toLowerCase();
  if (x === "medium") return "intermediate";
  if (x === "easy" || x === "basic") return "basic";
  if (x === "hard" || x === "advanced") return "advanced";
  return d;
}

export function legacyToRecord(row: LegacyKbRow): KbRecord {
  const topic = row.topic || "General";
  const question = row.question.trim();
  const id = row.id || makeId(topic, question);
  const source: KbSource | undefined = row.source
    ? { title: row.source, importedAt: row.updatedAt || row.createdAt || undefined }
    : { title: "questions.v2.json", importedAt: new Date().toISOString() };

  const codeExamples =
    row.code && row.code.trim()
      ? [{ code: row.code.trim(), language: "text" }]
      : undefined;

  return {
    id,
    question,
    answer: row.answer.trim(),
    shortAnswer: undefined,
    topic,
    subtopics: row.category ? [row.category] : [],
    category: row.category,
    difficulty: mapDifficulty(row.difficulty),
    tags: row.tags || [],
    aliases: [],
    codeExamples,
    code: row.code || undefined,
    followUps: undefined,
    references: row.references || [],
    source,
    version: KB_FORMAT_VERSION,
    status: "active",
    companies: row.companies || [],
    createdAt: row.createdAt || undefined,
    updatedAt: row.updatedAt || undefined,
  };
}

export function recordToKbItem(r: KbRecord): KbItem {
  return {
    id: r.id,
    topic: r.topic,
    category: r.category || r.subtopics?.[0] || "",
    question: r.question,
    answer: r.shortAnswer?.trim() ? `${r.shortAnswer}\n\n${r.answer}` : r.answer,
    tags: r.tags,
    code: r.code || r.codeExamples?.[0]?.code,
  };
}

export function migrateLegacyArray(rows: LegacyKbRow[]): KbRecord[] {
  return rows.map(legacyToRecord);
}

/** Adapter so existing retrieve(kb: KbItem[]) keeps working */
export function recordsToKbItems(records: KbRecord[]): KbItem[] {
  return records.filter((r) => r.status === "active").map(recordToKbItem);
}
