/**
 * In-memory KB store backed by bundled JSONL (or migrated v2).
 * Embeddings generated lazily once via EmbeddingIndex — not on every Ask.
 */

import kbV2 from "../../../../data/questions.v2.json";
import type { KbItem } from "../../types";
import { migrateLegacyArray, recordsToKbItems, type LegacyKbRow } from "./migrate";
import { fingerprintQuestion, validateRecord } from "./normalize";
import type { ImportReport, KbRecord } from "./types";

let records: KbRecord[] = [];
let itemsCache: KbItem[] | null = null;
let loaded = false;

function parseJsonl(text: string): KbRecord[] {
  const out: KbRecord[] = [];
  for (const line of text.split(/\n/)) {
    const t = line.trim();
    if (!t) continue;
    try {
      const v = validateRecord(JSON.parse(t));
      if (v.ok) out.push(v.record);
    } catch {
      /* skip bad line */
    }
  }
  return out;
}

/** Prefer fetch of /kb/records.jsonl from public; else migrate bundled v2. */
export async function loadKbStore(): Promise<KbRecord[]> {
  if (loaded && records.length) return records;
  try {
    const res = await fetch("/kb/records.jsonl", { cache: "force-cache" });
    if (res.ok) {
      const text = await res.text();
      const parsed = parseJsonl(text);
      if (parsed.length) {
        records = parsed;
        itemsCache = null;
        loaded = true;
        return records;
      }
    }
  } catch {
    /* vite may not serve data/kb yet */
  }
  records = migrateLegacyArray(kbV2 as LegacyKbRow[]);
  itemsCache = null;
  loaded = true;
  return records;
}

export function getKbRecords(): KbRecord[] {
  if (!loaded) {
    records = migrateLegacyArray(kbV2 as LegacyKbRow[]);
    loaded = true;
  }
  return records;
}

export function getKbItems(): KbItem[] {
  if (!itemsCache) itemsCache = recordsToKbItems(getKbRecords());
  return itemsCache;
}

export interface KbBrowseFilter {
  query?: string;
  topic?: string;
  difficulty?: string;
  source?: string;
  status?: "all" | "active" | "disabled" | "draft" | "needs_licence_review";
  limit?: number;
  offset?: number;
}

export interface ImportActivity {
  at: string;
  label: string;
  added: number;
  skippedDuplicate: number;
  skippedMalformed: number;
}

let lastIndexUpdate: string | null = null;
let importHistory: ImportActivity[] = [];

export function kbStats() {
  const all = getKbRecords();
  const active = all.filter((r) => r.status === "active");
  const disabled = all.filter((r) => r.status === "disabled");
  const topics = new Map<string, number>();
  const sources = new Set<string>();
  for (const r of all) {
    if (r.status === "active") topics.set(r.topic, (topics.get(r.topic) || 0) + 1);
    const src =
      r.source?.repository || r.source?.title || r.source?.file || r.source?.url || "";
    if (src) sources.add(src);
  }
  return {
    total: all.length,
    active: active.length,
    disabled: disabled.length,
    topics: [...topics.entries()].sort((a, b) => a[0].localeCompare(b[0])),
    sourceCount: sources.size,
    lastIndexUpdate,
    importHistory: [...importHistory],
  };
}

export function markIndexUpdated(): void {
  lastIndexUpdate = new Date().toISOString();
}

/** Invalidate retrieval indexes after KB mutation (import/edit/delete). */
export function invalidateRetrievalIndexes(): void {
  markIndexUpdated();
  void import("../rag/pipeline")
    .then((m) => m.resetEmbeddingIndex())
    .catch(() => undefined);
}

export function getImportHistory(): ImportActivity[] {
  return [...importHistory];
}

export function searchKb(query: string, limit = 20): KbRecord[] {
  return browseKb({ query, status: "active", limit }).records;
}

export function browseKb(filter: KbBrowseFilter = {}): {
  records: KbRecord[];
  total: number;
} {
  const q = (filter.query || "").toLowerCase().trim();
  let list = getKbRecords();
  if (filter.status && filter.status !== "all") {
    if (filter.status === "disabled") {
      list = list.filter((r) => r.status === "disabled");
    } else {
      list = list.filter((r) => r.status === filter.status);
    }
  }
  if (filter.topic) {
    list = list.filter((r) => r.topic === filter.topic);
  }
  if (filter.difficulty) {
    list = list.filter(
      (r) => String(r.difficulty || "").toLowerCase() === filter.difficulty!.toLowerCase()
    );
  }
  if (filter.source) {
    const s = filter.source.toLowerCase();
    list = list.filter((r) => {
      const blob = [
        r.source?.repository,
        r.source?.title,
        r.source?.file,
        r.source?.url,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return blob.includes(s);
    });
  }
  if (q) {
    list = list.filter(
      (r) =>
        r.question.toLowerCase().includes(q) ||
        r.answer.toLowerCase().includes(q) ||
        r.topic.toLowerCase().includes(q) ||
        (r.tags || []).some((t) => t.toLowerCase().includes(q)) ||
        (r.aliases || []).some((a) => a.toLowerCase().includes(q))
    );
  }
  const total = list.length;
  const offset = filter.offset ?? 0;
  const limit = filter.limit ?? 50;
  return { records: list.slice(offset, offset + limit), total };
}

export function listTopics(): string[] {
  return [...new Set(getKbRecords().map((r) => r.topic))].sort();
}

export function listSources(): string[] {
  const set = new Set<string>();
  for (const r of getKbRecords()) {
    const src = r.source?.repository || r.source?.title || r.source?.file;
    if (src) set.add(src);
  }
  return [...set].sort();
}

export function setRecordStatus(id: string, status: KbRecord["status"]): void {
  const r = records.find((x) => x.id === id);
  if (!r) return;
  r.status = status;
  itemsCache = null;
  invalidateRetrievalIndexes();
}

export function updateRecord(
  id: string,
  patch: Partial<Pick<KbRecord, "question" | "answer" | "topic" | "difficulty" | "tags" | "aliases">>
): boolean {
  const r = records.find((x) => x.id === id);
  if (!r) return false;
  if (patch.question != null) r.question = patch.question.trim();
  if (patch.answer != null) r.answer = patch.answer.trim();
  if (patch.topic != null) r.topic = patch.topic.trim();
  if (patch.difficulty != null) r.difficulty = patch.difficulty;
  if (patch.tags != null) r.tags = patch.tags;
  if (patch.aliases != null) r.aliases = patch.aliases;
  r.updatedAt = new Date().toISOString();
  itemsCache = null;
  invalidateRetrievalIndexes();
  return true;
}

export function deleteRecord(id: string): boolean {
  const i = records.findIndex((x) => x.id === id);
  if (i < 0) return false;
  records.splice(i, 1);
  itemsCache = null;
  invalidateRetrievalIndexes();
  return true;
}

export function mergeImported(incoming: KbRecord[], replaceDuplicates = false): ImportReport {
  const byFp = new Map<string, KbRecord>();
  for (const r of records) {
    byFp.set(fingerprintQuestion(r.question), r);
  }
  const report: ImportReport = {
    ok: true,
    added: 0,
    updated: 0,
    skippedDuplicate: 0,
    skippedMalformed: 0,
    needsLicenceReview: 0,
    errors: [],
    preview: [],
  };

  for (const raw of incoming) {
    const v = validateRecord(raw);
    if (!v.ok) {
      report.skippedMalformed += 1;
      report.errors.push(v.error);
      continue;
    }
    const rec = v.record;
    if (rec.status === "needs_licence_review") report.needsLicenceReview += 1;
    const fp = fingerprintQuestion(rec.question);
    const existing = byFp.get(fp);
    if (existing) {
      if (replaceDuplicates) {
        Object.assign(existing, rec, { id: existing.id });
        report.updated += 1;
      } else {
        report.skippedDuplicate += 1;
      }
      continue;
    }
    records.push(rec);
    byFp.set(fp, rec);
    report.added += 1;
    if (report.preview.length < 12) report.preview.push(rec);
  }
  itemsCache = null;
  report.ok = report.errors.length === 0 || report.added + report.updated > 0;
  if (report.added + report.updated > 0) {
    invalidateRetrievalIndexes();
    importHistory.unshift({
      at: new Date().toISOString(),
      label: `Import +${report.added} / upd ${report.updated}`,
      added: report.added,
      skippedDuplicate: report.skippedDuplicate,
      skippedMalformed: report.skippedMalformed,
    });
    if (importHistory.length > 20) importHistory.length = 20;
  }
  return report;
}

export function exportJsonl(): string {
  return getKbRecords()
    .map((r) => JSON.stringify(r))
    .join("\n");
}

/** Reset to bundled v2 (tests). */
export function resetKbFromV2(): void {
  records = migrateLegacyArray(kbV2 as LegacyKbRow[]);
  itemsCache = null;
  loaded = true;
}
