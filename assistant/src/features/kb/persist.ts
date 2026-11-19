/**
 * Persistent KB store via IndexedDB (survives restart; large quota).
 * No SQLite in repo — IDB is the durable layer without new Tauri native deps.
 * Canonical records live here; search indexes rebuild from this.
 */

import type { ImportActivity, KbRecord } from "./types";

const DB_NAME = "interview-assistant-kb";
const DB_VERSION = 1;
const STORE_RECORDS = "records";
const STORE_META = "meta";

export interface KbPersistMeta {
  lastSaveAt: string | null;
  bundledSeeded: boolean;
  importHistory: ImportActivity[];
  storageBackend: "indexeddb";
  recordCount: number;
}

const DEFAULT_META: KbPersistMeta = {
  lastSaveAt: null,
  bundledSeeded: false,
  importHistory: [],
  storageBackend: "indexeddb",
  recordCount: 0,
};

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

/** Replace all records + meta in one transaction. */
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

/** True when IDB already holds a seeded / imported KB. */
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
