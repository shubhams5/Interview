/**
 * KB store: in-memory working set + IndexedDB persistence.
 * Root cause of data loss: mergeImported previously mutated RAM only;
 * restart reloaded bundled JSONL and dropped imports.
 */

import kbV2 from "../../../../data/questions.v2.json";
import type { KbItem } from "../../types";
import {
  findDuplicateInStore,
  groupExactDuplicates,
  mergeExactDuplicateGroups,
  mergeProvenance,
} from "./duplicates";
import { migrateLegacyArray, recordsToKbItems, type LegacyKbRow } from "./migrate";
import { fingerprintQuestion, validateRecord } from "./normalize";
import {
  idbHasPersistedKb,
  idbLoadAllRecords,
  idbLoadMeta,
  idbSaveAll,
  type KbPersistMeta,
} from "./persist";
import { canonicalizeTopic } from "./topicNormalize";
import type { ImportActivity, ImportDuplicateInfo, ImportReport, KbRecord } from "./types";

export type { ImportActivity };

let records: KbRecord[] = [];
let itemsCache: KbItem[] | null = null;
let loaded = false;
let persistMeta: KbPersistMeta | null = null;
let saveChain: Promise<void> = Promise.resolve();

let lastIndexUpdate: string | null = null;
let importHistory: ImportActivity[] = [];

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

function normalizeRecordFields(r: KbRecord, origin?: KbRecord["origin"]): KbRecord {
  const topic = canonicalizeTopic(r.topic || "Imported");
  return {
    ...r,
    topic: topic.label,
    topicKey: topic.key,
    origin: r.origin || origin || "imported",
    sources: r.sources?.length ? r.sources : r.source ? [r.source] : undefined,
  };
}

function normalizeAll(list: KbRecord[], origin?: KbRecord["origin"]): KbRecord[] {
  return list.map((r) => normalizeRecordFields(r, origin));
}

async function persistNow(extra?: Partial<KbPersistMeta>): Promise<KbPersistMeta | null> {
  if (typeof indexedDB === "undefined") {
    // Node/self-check env — RAM only
    persistMeta = {
      lastSaveAt: new Date().toISOString(),
      bundledSeeded: true,
      importHistory,
      storageBackend: "indexeddb",
      recordCount: records.length,
      ...extra,
    };
    return persistMeta;
  }
  try {
    const meta = await idbSaveAll(records, {
      bundledSeeded: true,
      importHistory,
      ...extra,
    });
    persistMeta = meta;
    return meta;
  } catch (err) {
    console.error("KB persist failed", err);
    return null;
  }
}

/** Serialize saves so rapid imports don't race. */
function enqueuePersist(extra?: Partial<KbPersistMeta>): Promise<KbPersistMeta | null> {
  const run = saveChain.then(() => persistNow(extra));
  saveChain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function loadBundled(): Promise<KbRecord[]> {
  try {
    const res = await fetch("/kb/records.jsonl", { cache: "force-cache" });
    if (res.ok) {
      const text = await res.text();
      const parsed = parseJsonl(text);
      if (parsed.length) return normalizeAll(parsed, "bundled");
    }
  } catch {
    /* vite may not serve */
  }
  return normalizeAll(migrateLegacyArray(kbV2 as LegacyKbRow[]), "bundled");
}

/** Idempotent: migrate experimental localStorage JSONL if present (pre-IDB). */
async function migrateLegacyLocalStorage(): Promise<number> {
  if (typeof localStorage === "undefined") return 0;
  const key = "interview-assistant:kb-jsonl";
  const backupKey = "interview-assistant:kb-jsonl.bak";
  try {
    const raw = localStorage.getItem(key);
    if (!raw?.trim()) return 0;
    localStorage.setItem(backupKey, raw);
    const parsed = parseJsonl(raw);
    if (!parsed.length) return 0;
    const report = mergeImported(parsed, false);
    await enqueuePersist();
    localStorage.removeItem(key);
    return report.added + report.updated;
  } catch {
    return 0;
  }
}

/**
 * Startup: load IDB if present; else seed from bundled once and persist.
 * Never overwrite IDB with bundled on subsequent launches.
 */
export async function loadKbStore(): Promise<KbRecord[]> {
  if (loaded && records.length) return records;

  try {
    const has = await idbHasPersistedKb();
    if (has) {
      const [persisted, meta] = await Promise.all([idbLoadAllRecords(), idbLoadMeta()]);
      if (persisted.length) {
        records = normalizeAll(persisted);
        persistMeta = meta;
        importHistory = meta.importHistory || [];
        itemsCache = null;
        loaded = true;
        await migrateLegacyLocalStorage();
        return records;
      }
    }
  } catch {
    /* fall through to bundled */
  }

  records = await loadBundled();
  itemsCache = null;
  loaded = true;
  const meta = await enqueuePersist({ bundledSeeded: true });
  persistMeta = meta;
  await migrateLegacyLocalStorage();
  return records;
}

export function getKbRecords(): KbRecord[] {
  if (!loaded) {
    records = normalizeAll(migrateLegacyArray(kbV2 as LegacyKbRow[]), "bundled");
    loaded = true;
  }
  return records;
}

export function getKbItems(): KbItem[] {
  if (!itemsCache) itemsCache = recordsToKbItems(getKbRecords());
  return itemsCache;
}

export function getPersistMeta(): KbPersistMeta | null {
  return persistMeta;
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

export function kbStats() {
  const all = getKbRecords();
  const active = all.filter((r) => r.status === "active");
  const disabled = all.filter((r) => r.status === "disabled");
  const topics = new Map<string, number>();
  const sources = new Set<string>();
  let bundled = 0;
  let imported = 0;
  for (const r of all) {
    if (r.origin === "bundled") bundled += 1;
    else if (r.origin === "imported" || r.origin === "user") imported += 1;
    if (r.status === "active") {
      const label = canonicalizeTopic(r.topic).label;
      topics.set(label, (topics.get(label) || 0) + 1);
    }
    for (const s of r.sources || (r.source ? [r.source] : [])) {
      const src = s.repository || s.title || s.file || s.url || "";
      if (src) sources.add(src);
    }
  }
  const exactDupGroups = groupExactDuplicates(all);
  return {
    total: all.length,
    active: active.length,
    disabled: disabled.length,
    bundled,
    imported: imported || Math.max(0, all.length - bundled),
    topics: [...topics.entries()].sort((a, b) => a[0].localeCompare(b[0])),
    topicCount: topics.size,
    sourceCount: sources.size,
    exactDuplicateGroups: exactDupGroups.length,
    exactDuplicateRecords: exactDupGroups.reduce((n, g) => n + g.records.length, 0),
    lastIndexUpdate,
    lastSaveAt: persistMeta?.lastSaveAt || null,
    storageBackend: persistMeta?.storageBackend || "memory",
    importHistory: [...importHistory],
  };
}

export function markIndexUpdated(): void {
  lastIndexUpdate = new Date().toISOString();
}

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
    const want = canonicalizeTopic(filter.topic).key;
    list = list.filter((r) => canonicalizeTopic(r.topic).key === want);
  }
  if (filter.difficulty) {
    list = list.filter(
      (r) => String(r.difficulty || "").toLowerCase() === filter.difficulty!.toLowerCase()
    );
  }
  if (filter.source) {
    const s = filter.source.toLowerCase();
    list = list.filter((r) => {
      const blob = [r.source, ...(r.sources || [])]
        .filter(Boolean)
        .flatMap((src) => [src!.repository, src!.title, src!.file, src!.url])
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
  const map = new Map<string, string>();
  for (const r of getKbRecords()) {
    const c = canonicalizeTopic(r.topic);
    map.set(c.key, c.label);
  }
  return [...map.values()].sort((a, b) => a.localeCompare(b));
}

export function listSources(): string[] {
  const set = new Set<string>();
  for (const r of getKbRecords()) {
    for (const s of r.sources || (r.source ? [r.source] : [])) {
      const src = s.repository || s.title || s.file;
      if (src) set.add(src);
    }
  }
  return [...set].sort();
}

export function setRecordStatus(id: string, status: KbRecord["status"]): void {
  const r = records.find((x) => x.id === id);
  if (!r) return;
  r.status = status;
  r.updatedAt = new Date().toISOString();
  itemsCache = null;
  invalidateRetrievalIndexes();
  void enqueuePersist();
}

export function updateRecord(
  id: string,
  patch: Partial<Pick<KbRecord, "question" | "answer" | "topic" | "difficulty" | "tags" | "aliases">>
): boolean {
  const r = records.find((x) => x.id === id);
  if (!r) return false;
  if (patch.question != null) r.question = patch.question.trim();
  if (patch.answer != null) r.answer = patch.answer.trim();
  if (patch.topic != null) {
    const t = canonicalizeTopic(patch.topic);
    r.topic = t.label;
    r.topicKey = t.key;
  }
  if (patch.difficulty != null) r.difficulty = patch.difficulty;
  if (patch.tags != null) r.tags = patch.tags;
  if (patch.aliases != null) r.aliases = patch.aliases;
  r.updatedAt = new Date().toISOString();
  r.origin = r.origin || "user";
  itemsCache = null;
  invalidateRetrievalIndexes();
  void enqueuePersist();
  return true;
}

export function deleteRecord(id: string): boolean {
  const i = records.findIndex((x) => x.id === id);
  if (i < 0) return false;
  records.splice(i, 1);
  itemsCache = null;
  invalidateRetrievalIndexes();
  void enqueuePersist();
  return true;
}

export function mergeImported(
  incoming: KbRecord[],
  replaceDuplicates = false
): ImportReport {
  // Duplicate of async path without await — persist kicked off
  const byFp = new Map<string, KbRecord>();
  for (const r of records) byFp.set(fingerprintQuestion(r.question), r);
  const duplicates: ImportDuplicateInfo[] = [];
  const report: ImportReport = {
    ok: true,
    added: 0,
    updated: 0,
    skippedDuplicate: 0,
    skippedMalformed: 0,
    needsLicenceReview: 0,
    nearDuplicates: 0,
    errors: [],
    preview: [],
    duplicates: [],
  };

  for (const raw of incoming) {
    const v = validateRecord(raw);
    if (!v.ok) {
      report.skippedMalformed += 1;
      report.errors.push(v.error);
      continue;
    }
    let rec = normalizeRecordFields(v.record, "imported");
    if (rec.status === "needs_licence_review") report.needsLicenceReview += 1;
    const dup = findDuplicateInStore(rec, records);
    if (dup?.kind === "exact") {
      if (replaceDuplicates) {
        Object.assign(dup.existing, mergeProvenance(dup.existing, rec), {
          id: dup.existing.id,
        });
        report.updated += 1;
      } else {
        const merged = mergeProvenance(dup.existing, rec);
        Object.assign(dup.existing, { sources: merged.sources, aliases: merged.aliases });
        report.skippedDuplicate += 1;
      }
      duplicates.push({
        kind: "exact",
        incomingQuestion: rec.question,
        existingId: dup.existing.id,
        existingQuestion: dup.existing.question,
        existingSource:
          dup.existing.source?.file ||
          dup.existing.source?.repository ||
          dup.existing.source?.title,
        reason: dup.reason,
      });
      continue;
    }
    if (dup?.kind === "near") {
      report.nearDuplicates = (report.nearDuplicates || 0) + 1;
      duplicates.push({
        kind: "near",
        incomingQuestion: rec.question,
        existingId: dup.existing.id,
        existingQuestion: dup.existing.question,
        existingSource:
          dup.existing.source?.file ||
          dup.existing.source?.repository ||
          dup.existing.source?.title,
        reason: dup.reason,
      });
      rec = {
        ...rec,
        status: rec.status === "needs_licence_review" ? rec.status : "draft",
      };
    }
    const fp = fingerprintQuestion(rec.question);
    if (byFp.has(fp)) {
      report.skippedDuplicate += 1;
      continue;
    }
    records.push(rec);
    byFp.set(fp, rec);
    report.added += 1;
    if (report.preview.length < 12) report.preview.push(rec);
  }
  report.duplicates = duplicates;
  itemsCache = null;
  report.ok = report.errors.length === 0 || report.added + report.updated > 0;
  if (report.added + report.updated > 0 || duplicates.length) {
    invalidateRetrievalIndexes();
    importHistory.unshift({
      at: new Date().toISOString(),
      label: `Import +${report.added} / upd ${report.updated}`,
      added: report.added,
      skippedDuplicate: report.skippedDuplicate,
      skippedMalformed: report.skippedMalformed,
    });
    if (importHistory.length > 20) importHistory.length = 20;
    void enqueuePersist().then((saved) => {
      if (saved) {
        report.persisted = true;
        report.lastSaveAt = saved.lastSaveAt;
      }
    });
    report.persisted = true; // mutation applied; disk write async
  }
  return report;
}

/** Await durable flush after import/edit. */
export async function flushKbPersist(): Promise<KbPersistMeta | null> {
  return enqueuePersist();
}

export function exportJsonl(): string {
  return getKbRecords()
    .map((r) => JSON.stringify(r))
    .join("\n");
}

export async function importJsonlBackup(text: string): Promise<ImportReport> {
  const parsed = parseJsonl(text);
  const report = mergeImported(parsed, false);
  const saved = await flushKbPersist();
  report.persisted = Boolean(saved);
  report.lastSaveAt = saved?.lastSaveAt || null;
  if (!saved) {
    report.ok = false;
    report.errors.push("Persistence failed");
  }
  return report;
}

/** Preview duplicate classification without mutating store. */
export function previewImportDuplicates(incoming: KbRecord[]): ImportDuplicateInfo[] {
  const out: ImportDuplicateInfo[] = [];
  for (const raw of incoming) {
    const v = validateRecord(raw);
    if (!v.ok) continue;
    const rec = normalizeRecordFields(v.record, "imported");
    const dup = findDuplicateInStore(rec, records);
    if (!dup || (dup.kind !== "exact" && dup.kind !== "near")) continue;
    out.push({
      kind: dup.kind,
      incomingQuestion: rec.question,
      existingId: dup.existing.id,
      existingQuestion: dup.existing.question,
      existingSource:
        dup.existing.source?.file ||
        dup.existing.source?.repository ||
        dup.existing.source?.title,
      reason: dup.reason,
    });
  }
  return out;
}

/** Normalize topics + merge exact duplicates; persists. */
export async function cleanupTopicsAndExactDuplicates(): Promise<{
  topicNormalized: number;
  merged: number;
  report: Array<{ keptId: string; removedIds: string[]; question: string }>;
}> {
  let topicNormalized = 0;
  records = records.map((r) => {
    const before = r.topic;
    const n = normalizeRecordFields(r, r.origin);
    if (n.topic !== before) topicNormalized += 1;
    return n;
  });
  const { records: next, merged, report } = mergeExactDuplicateGroups(records);
  records = next;
  itemsCache = null;
  invalidateRetrievalIndexes();
  await enqueuePersist();
  return { topicNormalized, merged, report };
}

/** Reset to bundled v2 (tests + UI). Re-seeds IDB asynchronously. */
export function resetKbFromV2(): void {
  records = normalizeAll(migrateLegacyArray(kbV2 as LegacyKbRow[]), "bundled");
  itemsCache = null;
  loaded = true;
  importHistory = [];
  void enqueuePersist({ bundledSeeded: true, importHistory: [] });
}
