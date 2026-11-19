/**
 * Local FastAPI RAG sidecar client.
 * Prefer this when healthy; fall back to in-process TS retrievePipeline.
 */

import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "../setup/runtime";
import { exportJsonl } from "../kb/store";

const LS_PREF = "ia.usePythonRag";
const LS_BASE = "ia.ragSidecarBase";
const LS_TOKEN = "ia.ragSidecarToken";

export type RagSidecarStatus = {
  running: boolean;
  baseUrl?: string | null;
  port?: number | null;
  token?: string | null;
  pid?: number | null;
  error?: string | null;
};

export type SidecarHealth = {
  ok: boolean;
  records?: number;
  embed_ready?: boolean;
  rerank_ready?: boolean;
  llm?: { ok?: boolean; detail?: string };
  db?: string;
  error?: string;
};

export type SidecarAskResult = {
  answer: string;
  answer_type: string;
  sources: Array<{
    id: string;
    question: string;
    answer: string;
    topic: string;
    score: number;
    role?: string;
    reason?: string;
  }>;
  diagnostics: {
    original: string;
    normalized: string;
    intent: string;
    concepts: string[];
    candidates: Array<{
      id: string;
      question: string;
      score: number;
      role?: string;
      reason?: string;
      concepts_covered?: string[];
    }>;
    primary: unknown[];
    supporting: unknown[];
    retrieval_ms: number;
    rerank_ms?: number;
    methods?: Record<string, number>;
  };
  generation_ms?: number | null;
  error?: string | null;
};

function browserDefaults() {
  return {
    baseUrl: localStorage.getItem(LS_BASE) || "http://127.0.0.1:8787",
    token: localStorage.getItem(LS_TOKEN) || "dev-token-change-me",
  };
}

export function getPythonRagPreferred(): boolean {
  try {
    return localStorage.getItem(LS_PREF) === "1";
  } catch {
    return false;
  }
}

export function setPythonRagPreferred(on: boolean) {
  localStorage.setItem(LS_PREF, on ? "1" : "0");
}

export async function sidecarStatus(): Promise<RagSidecarStatus> {
  if (!isTauriRuntime()) {
    return { running: false, ...browserDefaults(), error: null };
  }
  return invoke<RagSidecarStatus>("rag_sidecar_status");
}

export async function startSidecar(): Promise<RagSidecarStatus> {
  if (!isTauriRuntime()) {
    const d = browserDefaults();
    return {
      running: false,
      baseUrl: d.baseUrl,
      token: d.token,
      error: "Browser: start manually — cd assistant/python-rag && python -m app.main",
    };
  }
  const st = await invoke<RagSidecarStatus>("rag_sidecar_start");
  if (st.baseUrl) localStorage.setItem(LS_BASE, st.baseUrl);
  if (st.token) localStorage.setItem(LS_TOKEN, st.token);
  return st;
}

export async function stopSidecar(): Promise<RagSidecarStatus> {
  if (!isTauriRuntime()) {
    return { running: false };
  }
  return invoke<RagSidecarStatus>("rag_sidecar_stop");
}

export async function resolveEndpoint(): Promise<{ baseUrl: string; token: string }> {
  if (isTauriRuntime()) {
    try {
      const st = await sidecarStatus();
      if (st.running && st.baseUrl && st.token) {
        return { baseUrl: st.baseUrl, token: st.token };
      }
    } catch {
      /* fall through */
    }
  }
  return browserDefaults();
}

async function authHeaders(token: string): Promise<HeadersInit> {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

export async function fetchSidecarHealth(): Promise<SidecarHealth> {
  const { baseUrl } = await resolveEndpoint();
  try {
    const r = await fetch(`${baseUrl}/api/v1/health`, {
      signal: AbortSignal.timeout(2500),
    });
    if (!r.ok) return { ok: false, error: `HTTP ${r.status}` };
    return (await r.json()) as SidecarHealth;
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function sidecarSearch(query: string): Promise<unknown> {
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/retrieval/search`, {
    method: "POST",
    headers: await authHeaders(token),
    body: JSON.stringify({ query }),
  });
  if (!r.ok) throw new Error(`search ${r.status}: ${await r.text()}`);
  return r.json();
}

export async function sidecarAsk(
  question: string,
  opts?: { answerLength?: "quick" | "balanced" | "detailed"; personal?: string }
): Promise<SidecarAskResult> {
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/assistant/ask`, {
    method: "POST",
    headers: await authHeaders(token),
    body: JSON.stringify({
      question,
      answer_length: opts?.answerLength || "quick",
      include_personal_context: Boolean(opts?.personal),
      personal_context: opts?.personal || null,
      stream: false,
    }),
  });
  if (!r.ok) throw new Error(`ask ${r.status}: ${await r.text()}`);
  return r.json();
}

/** Push current frontend KB JSONL into sidecar SQLite. */
export async function migrateKbToSidecar(replaceDuplicates = false): Promise<{
  ok: boolean;
  added: number;
  updated: number;
  skipped_duplicate: number;
  errors: string[];
}> {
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

export async function isSidecarReady(): Promise<boolean> {
  const h = await fetchSidecarHealth();
  return Boolean(h.ok);
}
