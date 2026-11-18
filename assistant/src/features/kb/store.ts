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

export function kbStats() {
  const all = getKbRecords();
  const active = all.filter((r) => r.status === "active");
  const topics = new Map<string, number>();
  for (const r of active) {
    topics.set(r.topic, (topics.get(r.topic) || 0) + 1);
  }
  return {
    total: all.length,
    active: active.length,
    disabled: all.length - active.length,
    topics: [...topics.entries()].sort((a, b) => a[0].localeCompare(b[0])),
  };
}

export function searchKb(query: string, limit = 20): KbRecord[] {
  const q = query.toLowerCase().trim();
  if (!q) return getKbRecords().filter((r) => r.status === "active").slice(0, limit);
  return getKbRecords()
    .filter((r) => r.status === "active")
    .filter(
      (r) =>
        r.question.toLowerCase().includes(q) ||
        r.topic.toLowerCase().includes(q) ||
        (r.tags || []).some((t) => t.toLowerCase().includes(q)) ||
        (r.aliases || []).some((a) => a.toLowerCase().includes(q))
    )
    .slice(0, limit);
}

export function setRecordStatus(id: string, status: KbRecord["status"]): void {
  const r = records.find((x) => x.id === id);
  if (!r) return;
  r.status = status;
  itemsCache = null;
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
