/**
 * Thin client for Python canonical KB APIs (Phase 5–7).
 * Local TS store stays as backup until migration verified — do not delete.
 */

import { canonicalizeTopic } from "./topicNormalize";
import type { KbRecord, KbStatus } from "./types";
import { exportJsonl, getKbRecords, kbStats } from "./store";

const LS_BASE = "ia.ragSidecarBase";
const LS_TOKEN = "ia.ragSidecarToken";

export type KbBrowseSource = "python" | "local";

export type KnowledgeStatsDto = {
  total: number;
  active: number;
  disabled: number;
  bundled: number;
  imported: number;
  topics: number;
  fts_docs: number;
  embedding_docs: number;
  db_path: string;
  schema_version: number;
  embed_model?: string | null;
  embed_ready?: boolean;
  rerank_ready?: boolean;
};

export type ImportReportDto = {
  ok: boolean;
  added: number;
  updated: number;
  skipped_duplicate: number;
  skipped_malformed?: number;
  errors: string[];
};

export type ReconcileSnapshot = {
  frontendTotal: number;
  frontendActive: number;
  pythonTotal: number | null;
  pythonActive: number | null;
  delta: number | null;
  backendOk: boolean;
  error?: string;
};

async function resolveEndpoint(): Promise<{ baseUrl: string; token: string }> {
  const { isTauriRuntime } = await import("../setup/runtime");
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const st = await invoke<{
        running?: boolean;
        baseUrl?: string | null;
        token?: string | null;
      }>("rag_sidecar_status");
      if (st?.baseUrl) {
        return {
          baseUrl: st.baseUrl.replace(/\/$/, ""),
          token: st.token || localStorage.getItem(LS_TOKEN) || "ia-000000000000498c18e988a9a8325618",
        };
      }
    } catch {
      /* fall through */
    }
  }
  return {
    baseUrl: (localStorage.getItem(LS_BASE) || "http://127.0.0.1:8787").replace(/\/$/, ""),
    token: localStorage.getItem(LS_TOKEN) || "ia-000000000000498c18e988a9a8325618",
  };
}

async function authHeaders(token: string): Promise<HeadersInit> {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

export async function fetchKnowledgeStats(): Promise<KnowledgeStatsDto> {
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/knowledge/stats`, {
    headers: await authHeaders(token),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`knowledge stats ${r.status}: ${await r.text()}`);
  return r.json();
}

export async function listKnowledgeRecords(opts: {
  status?: string;
  topic_key?: string;
  q?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<{ total: number; items: Record<string, unknown>[] }> {
  const { baseUrl, token } = await resolveEndpoint();
  const qs = new URLSearchParams();
  if (opts.status) qs.set("status", opts.status);
  if (opts.topic_key) qs.set("topic_key", opts.topic_key);
  if (opts.q) qs.set("q", opts.q);
  qs.set("limit", String(opts.limit ?? 100));
  qs.set("offset", String(opts.offset ?? 0));
  const r = await fetch(`${baseUrl}/api/v1/knowledge/records?${qs}`, {
    headers: await authHeaders(token),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`knowledge list ${r.status}: ${await r.text()}`);
  return r.json();
}

export async function getKnowledgeRecord(id: string): Promise<Record<string, unknown>> {
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/knowledge/records/${encodeURIComponent(id)}`, {
    headers: await authHeaders(token),
  });
  if (!r.ok) throw new Error(`knowledge get ${r.status}: ${await r.text()}`);
  return r.json();
}

export async function deleteKnowledgeRecord(id: string): Promise<void> {
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/knowledge/records/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: await authHeaders(token),
  });
  if (!r.ok) throw new Error(`knowledge delete ${r.status}: ${await r.text()}`);
}

/** Map Python SQLite row → FE KbRecord shape. */
export function pythonRecordToKb(raw: Record<string, unknown>): KbRecord {
  const sourceRaw = raw.source as Record<string, unknown> | null | undefined;
  const sourcesRaw = (raw.sources as Record<string, unknown>[] | undefined) || [];
  const code = typeof raw.code === "string" ? raw.code : undefined;
  const topic = String(raw.topic || "Imported");
  const status = (raw.status as KbStatus) || "active";
  return {
    id: String(raw.id || ""),
    question: String(raw.question || ""),
    answer: String(raw.answer || ""),
    topic,
    topicKey: String(raw.topic_key || canonicalizeTopic(topic).key),
    subtopics: Array.isArray(raw.subtopics) ? (raw.subtopics as string[]) : [],
    difficulty: (raw.difficulty as string) || undefined,
    aliases: Array.isArray(raw.aliases) ? (raw.aliases as string[]) : [],
    tags: Array.isArray(raw.tags) ? (raw.tags as string[]) : [],
    status,
    origin: (raw.origin as KbRecord["origin"]) || "imported",
    code,
    codeExamples: code ? [{ code }] : undefined,
    source: sourceRaw
      ? {
          repository: sourceRaw.repository as string | undefined,
          url: sourceRaw.url as string | undefined,
          file: sourceRaw.file as string | undefined,
          license: sourceRaw.license as string | undefined,
          title: sourceRaw.title as string | undefined,
          importedAt: (sourceRaw.imported_at || sourceRaw.importedAt) as string | undefined,
        }
      : undefined,
    sources: sourcesRaw.map((s) => ({
      repository: s.repository as string | undefined,
      url: s.url as string | undefined,
      file: s.file as string | undefined,
      license: s.license as string | undefined,
      title: s.title as string | undefined,
      importedAt: (s.imported_at || s.importedAt) as string | undefined,
    })),
    version: 3,
    createdAt: (raw.created_at as string) || undefined,
    updatedAt: (raw.updated_at as string) || undefined,
  };
}

export async function updateKnowledgeRecord(
  id: string,
  patch: {
    question?: string;
    answer?: string;
    topic?: string;
    status?: KbStatus;
    aliases?: string[];
    tags?: string[];
    difficulty?: string;
    code?: string | null;
    origin?: KbRecord["origin"];
  }
): Promise<ImportReportDto> {
  const current = await getKnowledgeRecord(id);
  const body = {
    id,
    question: patch.question ?? String(current.question || ""),
    answer: patch.answer ?? String(current.answer || ""),
    topic: patch.topic ?? String(current.topic || "Imported"),
    status: patch.status ?? (current.status as string) ?? "active",
    aliases: patch.aliases ?? (current.aliases as string[]) ?? [],
    tags: patch.tags ?? (current.tags as string[]) ?? [],
    difficulty: patch.difficulty ?? (current.difficulty as string) ?? null,
    code: patch.code !== undefined ? patch.code : (current.code as string) ?? null,
    origin: patch.origin ?? (current.origin as string) ?? "imported",
    subtopics: (current.subtopics as string[]) ?? [],
    source: current.source ?? null,
    sources: current.sources ?? [],
  };
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/knowledge/records/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: await authHeaders(token),
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`knowledge update ${r.status}: ${await r.text()}`);
  return r.json();
}

export async function createKnowledgeRecord(input: {
  question: string;
  answer: string;
  topic?: string;
  status?: KbStatus;
}): Promise<ImportReportDto> {
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/knowledge/records`, {
    method: "POST",
    headers: await authHeaders(token),
    body: JSON.stringify({
      question: input.question,
      answer: input.answer,
      topic: input.topic || "Imported",
      status: input.status || "active",
      origin: "user",
    }),
  });
  if (!r.ok) throw new Error(`knowledge create ${r.status}: ${await r.text()}`);
  return r.json();
}

/** True when /ready says RAG usable. */
export async function isPythonKbReady(): Promise<boolean> {
  try {
    const { baseUrl } = await resolveEndpoint();
    const r = await fetch(`${baseUrl}/api/v1/ready`, {
      signal: AbortSignal.timeout(2500),
    });
    if (!r.ok) return false;
    const body = (await r.json()) as { ready?: boolean; ok?: boolean };
    return body.ready !== false && body.ok !== false;
  } catch {
    return false;
  }
}

export type PythonBrowseFilter = {
  query?: string;
  topic?: string;
  difficulty?: string;
  source?: string;
  status?: "all" | KbStatus;
  limit?: number;
  offset?: number;
};

/**
 * Browse Python KB. Difficulty/source filtered client-side when set
 * (API has q/status/topic_key only) — ponytail: fetch up to 2k then page.
 */
export async function browseKnowledgeRecords(
  filter: PythonBrowseFilter = {}
): Promise<{ records: KbRecord[]; total: number; source: KbBrowseSource }> {
  const limit = filter.limit ?? 25;
  const offset = filter.offset ?? 0;
  const needClientExtra = Boolean(filter.difficulty || filter.source);

  const list = await listKnowledgeRecords({
    status: filter.status && filter.status !== "all" ? filter.status : undefined,
    topic_key: filter.topic ? canonicalizeTopic(filter.topic).key : undefined,
    q: filter.query?.trim() || undefined,
    limit: needClientExtra ? 2000 : limit,
    offset: needClientExtra ? 0 : offset,
  });

  let records = list.items.map(pythonRecordToKb);

  if (filter.difficulty) {
    const d = filter.difficulty.toLowerCase();
    records = records.filter((r) => String(r.difficulty || "").toLowerCase() === d);
  }
  if (filter.source) {
    const s = filter.source.toLowerCase();
    records = records.filter((r) => {
      const blob = [r.source, ...(r.sources || [])]
        .filter(Boolean)
        .flatMap((src) => [src!.repository, src!.title, src!.file, src!.url])
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return blob.includes(s);
    });
  }

  if (needClientExtra) {
    const total = records.length;
    return {
      records: records.slice(offset, offset + limit),
      total,
      source: "python",
    };
  }
  return { records, total: list.total, source: "python" };
}

export async function exportKnowledgeJsonl(status?: string): Promise<string> {
  const { baseUrl, token } = await resolveEndpoint();
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  const r = await fetch(`${baseUrl}/api/v1/knowledge/export/jsonl${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!r.ok) throw new Error(`knowledge export ${r.status}: ${await r.text()}`);
  return r.text();
}

/** Push current frontend KB JSONL into Python SQLite (canonical). */
export async function migrateKbToSidecar(replaceDuplicates = false): Promise<ImportReportDto> {
  const text = exportJsonl();
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/knowledge/import/jsonl`, {
    method: "POST",
    headers: await authHeaders(token),
    body: JSON.stringify({ text, replace_duplicates: replaceDuplicates }),
  });
  if (!r.ok) throw new Error(`import ${r.status}: ${await r.text()}`);
  return r.json();
}

/** Compare local FE store vs Python stats without mutating. */
export async function reconcileSnapshot(): Promise<ReconcileSnapshot> {
  const fe = kbStats();
  const frontendTotal = getKbRecords().length || fe.total;
  try {
    const py = await fetchKnowledgeStats();
    return {
      frontendTotal,
      frontendActive: fe.active,
      pythonTotal: py.total,
      pythonActive: py.active,
      delta: frontendTotal - py.total,
      backendOk: true,
    };
  } catch (e) {
    return {
      frontendTotal,
      frontendActive: fe.active,
      pythonTotal: null,
      pythonActive: null,
      delta: null,
      backendOk: false,
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

export function downloadTextFile(filename: string, text: string, mime = "application/x-ndjson"): void {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
