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
  getPersistLastError,
  loadDurableKb,
  preferredBackend,
  saveDurableKb,
  type KbPersistMeta,
  type StorageBackend,
} from "./persist";
import { canonicalizeTopic } from "./topicNormalize";
import type { ImportActivity, ImportDuplicateInfo, ImportReport, KbRecord } from "./types";
import { isTauriRuntime } from "../setup/runtime";

export type { ImportActivity };

let records: KbRecord[] = [];
let itemsCache: KbItem[] | null = null;
/** True only after loadKbStore finishes (durable or first seed). */
let isInitialized = false;
/** Sync bundled preview only — never proof that durable store was read. */
let hasSyncFallback = false;
let loadPromise: Promise<KbRecord[]> | null = null;
let persistMeta: KbPersistMeta | null = null;
let saveChain: Promise<void> = Promise.resolve();
let importChain: Promise<void> = Promise.resolve();
let initError: string | null = null;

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

async function persistNow(
  extra?: Partial<KbPersistMeta>,
  opts?: { allowShrink?: boolean }
): Promise<KbPersistMeta | null> {
  try {
    const meta = await saveDurableKb(
      records,
      {
        bundledSeeded: true,
        importHistory,
        ...extra,
      },
      opts
    );
    persistMeta = meta;
    return meta;
  } catch (err) {
    console.error("KB persist failed", err);
    initError = err instanceof Error ? err.message : String(err);
    return null;
  }
}

/** Serialize saves so rapid imports don't race. */
function enqueuePersist(
  extra?: Partial<KbPersistMeta>,
  opts?: { allowShrink?: boolean }
): Promise<KbPersistMeta | null> {
  const run = saveChain.then(() => persistNow(extra, opts));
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
 * Startup: durable store first (Tauri file / browser IDB).
 * Never treat sync bundled fallback as initialized.
 * Never overwrite durable imports with bundled seed.
 */
export async function loadKbStore(): Promise<KbRecord[]> {
  if (isInitialized && records.length) return records;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    initError = null;
    try {
      const loaded = await loadDurableKb();
      if (loaded.fromDurable && loaded.records.length) {
        records = normalizeAll(loaded.records);
        persistMeta = loaded.meta;
        importHistory = loaded.meta.importHistory || [];
        itemsCache = null;
        hasSyncFallback = false;
        isInitialized = true;
        await migrateLegacyLocalStorage();
        invalidateRetrievalIndexes();
        return records;
      }
    } catch (err) {
      initError = err instanceof Error ? err.message : String(err);
      console.warn("KB durable load failed", err);
      // Do NOT seed over a possible partial failure if we already have RAM imports
      if (records.length > 400 && !hasSyncFallback) {
        isInitialized = true;
        return records;
      }
    }

    // Only seed when durable store empty / missing
    records = await loadBundled();
    itemsCache = null;
    hasSyncFallback = false;
    isInitialized = true;
    const meta = await enqueuePersist({ bundledSeeded: true }, { allowShrink: true });
    persistMeta = meta;
    if (!meta && preferredBackend() !== "memory") {
      initError =
        initError ||
        getPersistLastError() ||
        "KB seed write failed — imports may not survive restart";
    }
    await migrateLegacyLocalStorage();
    invalidateRetrievalIndexes();
    return records;
  })();

  return loadPromise;
}

export function isKbInitialized(): boolean {
  return isInitialized;
}

export function getKbInitError(): string | null {
  return initError || getPersistLastError();
}

export interface KbStorageDiagnostics {
  runtime: "tauri" | "browser" | "unknown";
  backend: StorageBackend;
  initialized: boolean;
  storePath: string | null;
  lastSaveAt: string | null;
  lastIndexUpdate: string | null;
  recordCount: number;
  error: string | null;
  note: string;
}

export function getKbStorageDiagnostics(): KbStorageDiagnostics {
  const runtime = isTauriRuntime()
    ? "tauri"
    : typeof window !== "undefined"
      ? "browser"
      : "unknown";
  const backend = persistMeta?.storageBackend || preferredBackend();
  return {
    runtime,
    backend,
    initialized: isInitialized,
    storePath: persistMeta?.storePath || null,
    lastSaveAt: persistMeta?.lastSaveAt || null,
    lastIndexUpdate,
    recordCount: records.length,
    error: getKbInitError(),
    note:
      runtime === "tauri"
        ? "Tauri uses app-data JSON file. Browser IndexedDB is a separate dataset — export/import to migrate."
        : "Browser uses IndexedDB (origin-scoped). Not shared with the desktop app — export/import to migrate.",
  };
}

/**
 * Sync read for retrieval/UI. If async load not done, use ephemeral bundled
 * without flipping isInitialized (so loadKbStore still restores IDB).
 */
export function getKbRecords(): KbRecord[] {
  if (isInitialized || hasSyncFallback) return records;
  records = normalizeAll(migrateLegacyArray(kbV2 as LegacyKbRow[]), "bundled");
  itemsCache = null;
  hasSyncFallback = true;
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
    storageBackend: persistMeta?.storageBackend || preferredBackend(),
    storePath: persistMeta?.storePath || null,
    initError: getKbInitError(),
    runtime: isTauriRuntime() ? "tauri" : "browser",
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
    // Prefer exact / prefix question matches over substring-only (React vs React.memo)
    list = [...list].sort((a, b) => {
      const aq = a.question.toLowerCase();
      const bq = b.question.toLowerCase();
      const score = (qq: string) => {
        if (qq === q || qq === `${q}?`) return 0;
        if (qq.startsWith(q)) return 1;
        if (new RegExp(`\\b${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(qq))
          return 2;
        return 3;
      };
      return score(aq) - score(bq) || aq.length - bq.length;
    });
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

function mergeImportedSync(
  incoming: KbRecord[],
  replaceDuplicates = false
): ImportReport {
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
        const merged = mergeProvenance(dup.existing, rec);
        // Never silently overwrite a different user/edited answer
        const keepAnswer =
          dup.existing.origin === "user" ||
          (dup.existing.updatedAt &&
            dup.existing.answer.trim() !== rec.answer.trim() &&
            dup.existing.answer.length >= rec.answer.length * 0.5)
            ? dup.existing.answer
            : merged.answer;
        Object.assign(dup.existing, merged, {
          id: dup.existing.id,
          answer: keepAnswer,
        });
        report.updated += 1;
      } else {
        const merged = mergeProvenance(dup.existing, rec);
        Object.assign(dup.existing, {
          sources: merged.sources,
          aliases: merged.aliases,
          codeExamples: merged.codeExamples,
        });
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
  }
  return report;
}

/** Sync merge for tests / preview callers. Prefer mergeImportedAndPersist. */
export function mergeImported(
  incoming: KbRecord[],
  replaceDuplicates = false
): ImportReport {
  return mergeImportedSync(incoming, replaceDuplicates);
}

/** Serialize imports + await durable persist. */
export async function mergeImportedAndPersist(
  incoming: KbRecord[],
  replaceDuplicates = false
): Promise<ImportReport> {
  const run = importChain.then(async () => {
    if (!isInitialized) await loadKbStore();
    const report = mergeImportedSync(incoming, replaceDuplicates);
    if (report.added + report.updated > 0 || (report.duplicates?.length || 0) > 0) {
      const saved = await enqueuePersist();
      report.persisted = Boolean(saved);
      report.lastSaveAt = saved?.lastSaveAt || null;
      if (!saved && preferredBackend() !== "memory") {
        report.ok = false;
        report.errors.push(getPersistLastError() || "Persistence failed");
      }
    } else {
      report.persisted = true;
    }
    return report;
  });
  importChain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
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
  return mergeImportedAndPersist(parsed, false);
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

export interface CleanupPreview {
  topicNormalized: number;
  exactGroups: number;
  recordsToRemove: number;
  sample: Array<{ keptId: string; removedIds: string[]; question: string; topic: string }>;
}

/** Dry-run: no mutation. */
export function previewCleanupTopicsAndExactDuplicates(): CleanupPreview {
  let topicNormalized = 0;
  const normalized = records.map((r) => {
    const n = normalizeRecordFields(r, r.origin);
    if (n.topic !== r.topic) topicNormalized += 1;
    return n;
  });
  const groups = groupExactDuplicates(normalized);
  const { merged, report } = mergeExactDuplicateGroups(normalized);
  return {
    topicNormalized,
    exactGroups: groups.length,
    recordsToRemove: merged,
    sample: report.slice(0, 12).map((r) => {
      const kept = normalized.find((x) => x.id === r.keptId);
      return { ...r, topic: kept?.topic || "" };
    }),
  };
}

/** Normalize topics + merge exact duplicates; persists. Idempotent. */
export async function cleanupTopicsAndExactDuplicates(): Promise<{
  topicNormalized: number;
  merged: number;
  report: Array<{ keptId: string; removedIds: string[]; question: string }>;
}> {
  if (!isInitialized) await loadKbStore();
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

/** Reset to bundled v2 (tests + UI). Re-seeds durable store (destructive). */
export function resetKbFromV2(): void {
  records = normalizeAll(migrateLegacyArray(kbV2 as LegacyKbRow[]), "bundled");
  itemsCache = null;
  isInitialized = true;
  hasSyncFallback = false;
  loadPromise = Promise.resolve(records);
  importHistory = [];
  void enqueuePersist({ bundledSeeded: true, importHistory: [] }, { allowShrink: true });
}
