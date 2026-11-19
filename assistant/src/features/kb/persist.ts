/**
 * KB durable storage facade.
 *
 * Browser → IndexedDB (origin-scoped; NOT shared with Tauri).
 * Tauri → JSON file under OS app data dir (survives restart / reboot).
 *
 * Same schema in both. Migrate between runtimes via Export / Restore JSONL.
 */

import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "../setup/runtime";
import type { ImportActivity, KbRecord } from "./types";

const DB_NAME = "interview-assistant-kb";
const DB_VERSION = 1;
const STORE_RECORDS = "records";
const STORE_META = "meta";

export type StorageBackend = "indexeddb" | "tauri-file" | "memory";

export interface KbPersistMeta {
  lastSaveAt: string | null;
  bundledSeeded: boolean;
  importHistory: ImportActivity[];
  storageBackend: StorageBackend;
  recordCount: number;
  storePath?: string | null;
}

export interface KbPersistBundle {
  version: 1;
  meta: KbPersistMeta;
  records: KbRecord[];
}

const DEFAULT_META: KbPersistMeta = {
  lastSaveAt: null,
  bundledSeeded: false,
  importHistory: [],
  storageBackend: "memory",
  recordCount: 0,
  storePath: null,
};

let lastError: string | null = null;
let cachedPath: string | null = null;

export function getPersistLastError(): string | null {
  return lastError;
}

export function clearPersistLastError(): void {
  lastError = null;
}

export function preferredBackend(): StorageBackend {
  if (isTauriRuntime()) return "tauri-file";
  if (typeof indexedDB !== "undefined") return "indexeddb";
  return "memory";
}

// —— IndexedDB ——

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_RECORDS)) {
        db.createObjectStore(STORE_RECORDS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IDB open failed"));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("IDB tx failed"));
    tx.onabort = () => reject(tx.error || new Error("IDB tx aborted"));
  });
}

export async function idbLoadAllRecords(): Promise<KbRecord[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_RECORDS, "readonly");
    const req = tx.objectStore(STORE_RECORDS).getAll();
    req.onsuccess = () => resolve((req.result as KbRecord[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function idbLoadMeta(): Promise<KbPersistMeta> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, "readonly");
    const req = tx.objectStore(STORE_META).get("main");
    req.onsuccess = () => {
      const row = req.result as { key: string; value: KbPersistMeta } | undefined;
      resolve(row?.value ? { ...DEFAULT_META, ...row.value } : { ...DEFAULT_META });
    };
    req.onerror = () => reject(req.error);
  });
}

export async function idbSaveAll(
  records: KbRecord[],
  meta: Partial<KbPersistMeta>
): Promise<KbPersistMeta> {
  const db = await openDb();
  const prev = await idbLoadMeta().catch(() => ({ ...DEFAULT_META }));
  const nextMeta: KbPersistMeta = {
    ...prev,
    ...meta,
    lastSaveAt: new Date().toISOString(),
    storageBackend: "indexeddb",
    recordCount: records.length,
  };
  const tx = db.transaction([STORE_RECORDS, STORE_META], "readwrite");
  const recStore = tx.objectStore(STORE_RECORDS);
  const metaStore = tx.objectStore(STORE_META);
  recStore.clear();
  for (const r of records) {
    recStore.put(r);
  }
  metaStore.put({ key: "main", value: nextMeta });
  await txDone(tx);
  return nextMeta;
}

export async function idbClearAll(): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([STORE_RECORDS, STORE_META], "readwrite");
  tx.objectStore(STORE_RECORDS).clear();
  tx.objectStore(STORE_META).clear();
  await txDone(tx);
}

export async function idbHasPersistedKb(): Promise<boolean> {
  try {
    const meta = await idbLoadMeta();
    if (meta.bundledSeeded || meta.recordCount > 0) return true;
    const rows = await idbLoadAllRecords();
    return rows.length > 0;
  } catch {
    return false;
  }
}

// —— Tauri file ——

async function tauriPath(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  if (cachedPath) return cachedPath;
  try {
    cachedPath = await invoke<string>("kb_store_path");
    return cachedPath;
  } catch (err) {
    lastError = err instanceof Error ? err.message : String(err);
    return null;
  }
}

async function tauriLoadBundle(): Promise<KbPersistBundle | null> {
  const raw = await invoke<string>("kb_load_store");
  if (!raw?.trim()) return null;
  const parsed = JSON.parse(raw) as KbPersistBundle;
  if (!parsed || !Array.isArray(parsed.records)) {
    throw new Error("Invalid kb-store.json shape");
  }
  return parsed;
}

async function tauriSaveBundle(bundle: KbPersistBundle): Promise<void> {
  await invoke("kb_save_store", { payload: JSON.stringify(bundle) });
}

// —— Unified API ——

export interface LoadPersistResult {
  records: KbRecord[];
  meta: KbPersistMeta;
  backend: StorageBackend;
  fromDurable: boolean;
}

/**
 * Load durable KB. Never invents records — empty when no store.
 * Does not seed bundled (caller decides).
 */
export async function loadDurableKb(): Promise<LoadPersistResult> {
  lastError = null;
  const backend = preferredBackend();

  if (backend === "tauri-file") {
    try {
      const path = await tauriPath();
      const bundle = await tauriLoadBundle();
      if (bundle && bundle.records.length) {
        return {
          records: bundle.records,
          meta: {
            ...DEFAULT_META,
            ...bundle.meta,
            storageBackend: "tauri-file",
            recordCount: bundle.records.length,
            storePath: path,
          },
          backend: "tauri-file",
          fromDurable: true,
        };
      }
      // Empty file: try migrate from IDB (same WebView may have older IDB seed)
      try {
        if (await idbHasPersistedKb()) {
          const [rows, meta] = await Promise.all([idbLoadAllRecords(), idbLoadMeta()]);
          if (rows.length) {
            const nextMeta: KbPersistMeta = {
              ...DEFAULT_META,
              ...meta,
              storageBackend: "tauri-file",
              recordCount: rows.length,
              storePath: path,
              lastSaveAt: new Date().toISOString(),
            };
            await tauriSaveBundle({ version: 1, meta: nextMeta, records: rows });
            return {
              records: rows,
              meta: nextMeta,
              backend: "tauri-file",
              fromDurable: true,
            };
          }
        }
      } catch {
        /* IDB optional in Tauri */
      }
      return {
        records: [],
        meta: { ...DEFAULT_META, storageBackend: "tauri-file", storePath: path },
        backend: "tauri-file",
        fromDurable: false,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      throw err;
    }
  }

  if (backend === "indexeddb") {
    try {
      const has = await idbHasPersistedKb();
      if (has) {
        const [rows, meta] = await Promise.all([idbLoadAllRecords(), idbLoadMeta()]);
        if (rows.length) {
          return {
            records: rows,
            meta: { ...DEFAULT_META, ...meta, storageBackend: "indexeddb", recordCount: rows.length },
            backend: "indexeddb",
            fromDurable: true,
          };
        }
      }
      return {
        records: [],
        meta: { ...DEFAULT_META, storageBackend: "indexeddb" },
        backend: "indexeddb",
        fromDurable: false,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      throw err;
    }
  }

  return {
    records: [],
    meta: { ...DEFAULT_META, storageBackend: "memory" },
    backend: "memory",
    fromDurable: false,
  };
}

/**
 * Persist full record set. Refuses to shrink a large store down to
 * bundled-sized wipe when prior durable count was much larger (safety).
 */
export async function saveDurableKb(
  records: KbRecord[],
  meta: Partial<KbPersistMeta>,
  opts: { allowShrink?: boolean } = {}
): Promise<KbPersistMeta> {
  lastError = null;
  const backend = preferredBackend();

  if (backend === "memory" || (backend === "indexeddb" && typeof indexedDB === "undefined")) {
    return {
      ...DEFAULT_META,
      ...meta,
      lastSaveAt: new Date().toISOString(),
      storageBackend: "memory",
      recordCount: records.length,
    };
  }

  // Shrink guard
  try {
    const existing = await loadDurableKb();
    if (
      !opts.allowShrink &&
      existing.fromDurable &&
      existing.records.length >= 200 &&
      records.length < existing.records.length * 0.5 &&
      records.length <= 400
    ) {
      const msg = `Refused persist: would shrink KB ${existing.records.length} → ${records.length}. Export first or pass allowShrink.`;
      lastError = msg;
      throw new Error(msg);
    }
  } catch (err) {
    if (lastError?.includes("Refused persist")) throw err;
    /* load probe failed — continue save */
  }

  const path = backend === "tauri-file" ? await tauriPath() : null;
  const nextMeta: KbPersistMeta = {
    ...DEFAULT_META,
    ...meta,
    lastSaveAt: new Date().toISOString(),
    storageBackend: backend,
    recordCount: records.length,
    storePath: path,
  };

  try {
    if (backend === "tauri-file") {
      await tauriSaveBundle({ version: 1, meta: nextMeta, records });
      // Best-effort mirror to IDB for tooling
      try {
        await idbSaveAll(records, { ...nextMeta, storageBackend: "indexeddb" });
      } catch {
        /* optional */
      }
      return nextMeta;
    }
    return await idbSaveAll(records, nextMeta);
  } catch (err) {
    lastError = err instanceof Error ? err.message : String(err);
    throw err;
  }
}
