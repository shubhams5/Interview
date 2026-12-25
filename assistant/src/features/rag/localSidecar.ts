/**
 * Python FastAPI backend client (Ask / LLM settings / health).
 * Phase 8: sole file left under features/rag — TS retrieval engine deleted.
 */

import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "../setup/runtime";
import { syncSidecarStorage } from "../transcription/sttAuth";
import { applyBackendSttLimits } from "../transcription/sttLimits";

/** @deprecated use `migrateKbToSidecar` from `features/kb/kbApi` */
export { migrateKbToSidecar } from "../kb/kbApi";

const LS_BASE = "ia.ragSidecarBase";
const LS_TOKEN = "ia.ragSidecarToken";

export type RagSidecarStatus = {
  running: boolean;
  baseUrl?: string | null;
  port?: number | null;
  token?: string | null;
  pid?: number | null;
  error?: string | null;
  restarts?: number;
  watching?: boolean;
};

export type SidecarHealth = {
  ok: boolean;
  ready?: boolean;
  alive?: boolean;
  backend_version?: string;
  records?: number;
  embed_ready?: boolean;
  rerank_ready?: boolean;
  stt_loaded?: boolean;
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
    normalized_transcript?: string;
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
    matched_aliases?: string[];
    selected_evidence_ids?: string[];
    rejection_reason?: string;
    decision?: string;
    llm_provider?: string;
    llm_model?: string;
  };
  generation_ms?: number | null;
  error?: string | null;
  llm_provider?: string | null;
  llm_model?: string | null;
  llm_used_fallback?: boolean | null;
  llm_preferred_mode?: string | null;
  llm_primary_ms?: number | null;
  llm_fallback_ms?: number | null;
  request_id?: string | null;
  latency?: {
    request_id?: string;
    stages_ms?: Record<string, number>;
    durations_ms?: Record<string, number>;
    total_ms?: number;
  } | null;
};

export class BackendUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BackendUnavailableError";
  }
}

function browserDefaults() {
  // No hard-coded token — set ia.ragSidecarToken or RAG_TOKEN when running python manually.
  return {
    baseUrl: localStorage.getItem(LS_BASE) || "http://127.0.0.1:8787",
    token: localStorage.getItem(LS_TOKEN) || "",
  };
}

/** @deprecated Phase 1: Python is always required for Ask. */
export function getPythonRagPreferred(): boolean {
  return true;
}

/** @deprecated no-op — preference removed. */
export function setPythonRagPreferred(_on: boolean) {
  try {
    localStorage.removeItem("ia.usePythonRag");
  } catch {
    /* ignore */
  }
}

export async function sidecarStatus(): Promise<RagSidecarStatus> {
  if (!isTauriRuntime()) {
    return { running: false, ...browserDefaults(), error: null };
  }
  const st = await invoke<RagSidecarStatus>("rag_sidecar_status");
  syncSidecarStorage(st.token, st.baseUrl);
  return st;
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
  syncSidecarStorage(st.token, st.baseUrl);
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

/**
 * Gate for Ask/RAG: uses /api/v1/ready (DB usable).
 * LLM down does not fail this check — probe /api/v1/llm/health separately.
 */
export async function fetchSidecarHealth(): Promise<SidecarHealth> {
  const { baseUrl } = await resolveEndpoint();
  try {
    const r = await fetch(`${baseUrl}/api/v1/ready`, {
      signal: AbortSignal.timeout(2500),
    });
    if (!r.ok) return { ok: false, ready: false, error: `HTTP ${r.status}` };
    const body = (await r.json()) as SidecarHealth;
    return { ...body, ok: body.ready !== false && body.ok !== false };
  } catch (e) {
    return { ok: false, ready: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function fetchSidecarAlive(): Promise<boolean> {
  const { baseUrl } = await resolveEndpoint();
  try {
    const r = await fetch(`${baseUrl}/api/v1/health`, {
      signal: AbortSignal.timeout(1500),
    });
    return r.ok;
  } catch {
    return false;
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

export type LlmProviderMode =
  | "openrouter"
  | "ollama"
  | "openrouter-then-ollama"
  | "ollama-then-openrouter"
  | "chain";

export type SidecarAskOpts = {
  answerLength?: "auto" | "quick" | "balanced" | "detailed";
  personal?: string;
  signal?: AbortSignal;
  providerMode?: LlmProviderMode;
  openrouterModel?: string;
  ollamaModel?: string;
  ollamaBaseUrl?: string;
};

function askBody(question: string, opts?: SidecarAskOpts) {
  return {
    question,
    answer_length: opts?.answerLength || "auto",
    include_personal_context: Boolean(opts?.personal),
    personal_context: opts?.personal || null,
    stream: false,
    provider_mode: opts?.providerMode || null,
    openrouter_model: opts?.openrouterModel || null,
    ollama_model: opts?.ollamaModel || null,
    ollama_base_url: opts?.ollamaBaseUrl || null,
  };
}

export async function sidecarAsk(
  question: string,
  opts?: SidecarAskOpts
): Promise<SidecarAskResult> {
  const healthy = await fetchSidecarHealth();
  if (!healthy.ok) {
    throw new BackendUnavailableError(
      `Python backend unavailable${healthy.error ? ` (${healthy.error})` : ""}. ` +
        `Start: cd assistant/python-rag && python -m app.main — or use KB → Start sidecar.`
    );
  }
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/assistant/ask`, {
    method: "POST",
    headers: await authHeaders(token),
    body: JSON.stringify(askBody(question, opts)),
    signal: opts?.signal,
  });
  if (!r.ok) throw new Error(`ask ${r.status}: ${await r.text()}`);
  return r.json();
}

export type SidecarStreamHandlers = {
  onEvent?: (ev: import("./streamAnswer").AssistantStreamEvent) => void;
};

/**
 * Default answer path: SSE /api/v1/assistant/stream.
 * Caller reduces events (see streamAnswer.reduceStreamEvent).
 * Throws BackendUnavailableError if health fails; AbortError if signal aborted.
 */
export async function sidecarAskStream(
  question: string,
  opts?: SidecarAskOpts & SidecarStreamHandlers
): Promise<void> {
  const healthy = await fetchSidecarHealth();
  if (!healthy.ok) {
    throw new BackendUnavailableError(
      `Python backend unavailable${healthy.error ? ` (${healthy.error})` : ""}. ` +
        `Start: cd assistant/python-rag && python -m app.main — or use KB → Start sidecar.`
    );
  }
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/assistant/stream`, {
    method: "POST",
    headers: await authHeaders(token),
    body: JSON.stringify({ ...askBody(question, opts), stream: true }),
    signal: opts?.signal,
  });
  if (!r.ok) throw new Error(`stream ${r.status}: ${await r.text()}`);
  if (!r.body) throw new Error("stream: empty body");

  const reader = r.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  while (true) {
    if (opts?.signal?.aborted) {
      try {
        await reader.cancel();
      } catch {
        /* ignore */
      }
      throw new DOMException("Aborted", "AbortError");
    }
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const chunks = buf.split("\n\n");
    buf = chunks.pop() || "";
    for (const chunk of chunks) {
      const dataLine = chunk
        .split("\n")
        .map((l) => l.trimEnd())
        .find((l) => l.startsWith("data:"));
      if (!dataLine) continue;
      const raw = dataLine.replace(/^data:\s?/, "");
      if (!raw || raw === "[DONE]") continue;
      let ev: import("./streamAnswer").AssistantStreamEvent;
      try {
        ev = JSON.parse(raw) as import("./streamAnswer").AssistantStreamEvent;
      } catch {
        continue;
      }
      opts?.onEvent?.(ev);
    }
  }
}

export async function pushOpenRouterKeyToBackend(apiKey: string): Promise<void> {
  return pushProviderKeyToBackend("openrouter", apiKey);
}

export async function pushProviderKeyToBackend(
  providerId: string,
  apiKey: string,
): Promise<void> {
  const healthy = await fetchSidecarHealth();
  if (!healthy.ok) return; // offline — key stays in keyring until backend up
  const { baseUrl, token } = await resolveEndpoint();
  if (!token) return;
  const r = await fetch(`${baseUrl}/api/v1/llm/provider-key`, {
    method: "PUT",
    headers: await authHeaders(token),
    body: JSON.stringify({ provider_id: providerId, api_key: apiKey }),
  });
  if (!r.ok) throw new Error(`llm key sync ${r.status}: ${await r.text()}`);
}

export async function syncLlmSettingsToBackend(patch: {
  mode?: LlmProviderMode;
  openrouter_model?: string;
  ollama_base_url?: string;
  ollama_model?: string;
  ollama_keep_alive?: string;
  groq_model?: string;
  gemini_model?: string;
  provider_order?: string[];
}): Promise<void> {
  const healthy = await fetchSidecarHealth();
  if (!healthy.ok) return;
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/llm/settings`, {
    method: "PUT",
    headers: await authHeaders(token),
    body: JSON.stringify(patch),
  });
  if (!r.ok) throw new Error(`llm settings ${r.status}: ${await r.text()}`);
}

export async function fetchLlmHealth(): Promise<unknown> {
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/llm/health`, {
    headers: await authHeaders(token),
    signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw new Error(`llm health ${r.status}`);
  return r.json();
}

export async function isSidecarReady(): Promise<boolean> {
  const h = await fetchSidecarHealth();
  return Boolean(h.ok);
}

export interface BackendRetrievalSettings {
  embed_enabled: boolean;
  rerank_enabled: boolean;
  rerank_candidates: number;
  retrieval_limit: number;
  context_limit: number;
  kb_relevance_threshold: number;
  kb_dense_threshold: number;
  fe_embedding_provider?: string;
}

export interface BackendSttSettings {
  model: string;
  device: "cpu" | "cuda" | "auto";
  compute_type: "int8" | "float16" | "float32" | "int8_float16";
  state: string;
  loaded: boolean;
  error?: string | null;
  available_models?: string[];
  restarted?: boolean;
  vocab_bias_enabled: boolean;
  initial_prompt: string;
  hotwords: string;
  cpu_threads: number;
  preload: boolean;
  max_window_s: number;
  max_utterance_s: number;
  partial_interval_ms: number;
  silence_commit_ms: number;
  min_speech_ms: number;
  sample_rate: number;
}

export interface BackendLlmProviderSpec {
  id: string;
  label: string;
  model: string;
  enabled: boolean;
  first_token_timeout_s: number;
  total_timeout_s: number;
  key_configured: boolean;
}

export async function fetchBackendRetrievalSettings(): Promise<BackendRetrievalSettings | null> {
  const healthy = await fetchSidecarHealth();
  if (!healthy.ok) return null;
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/retrieval/settings`, {
    headers: await authHeaders(token),
    signal: AbortSignal.timeout(2500),
  });
  if (!r.ok) return null;
  return (await r.json()) as BackendRetrievalSettings;
}

export async function fetchBackendSttSettings(): Promise<BackendSttSettings | null> {
  const healthy = await fetchSidecarHealth();
  if (!healthy.ok) return null;
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/stt/settings`, {
    headers: await authHeaders(token),
    signal: AbortSignal.timeout(2500),
  });
  if (!r.ok) return null;
  const body = (await r.json()) as BackendSttSettings;
  applyBackendSttLimits(body);
  return body;
}

export interface ProviderTestResult {
  ok: boolean;
  provider: string;
  detail: string;
  model?: string;
  latency_ms?: number;
}

export async function testBackendLlmProvider(
  providerId: string
): Promise<ProviderTestResult> {
  const healthy = await fetchSidecarHealth();
  if (!healthy.ok) {
    return {
      ok: false,
      provider: providerId,
      detail: "Local backend offline",
    };
  }
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/llm/test`, {
    method: "POST",
    headers: await authHeaders(token),
    body: JSON.stringify({ provider_id: providerId }),
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) {
    return {
      ok: false,
      provider: providerId,
      detail: `HTTP ${r.status}: ${await r.text()}`,
    };
  }
  return (await r.json()) as ProviderTestResult;
}

export async function fetchBackendLlmProviders(): Promise<BackendLlmProviderSpec[] | null> {
  const healthy = await fetchSidecarHealth();
  if (!healthy.ok) return null;
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/llm/providers`, {
    headers: await authHeaders(token),
    signal: AbortSignal.timeout(2500),
  });
  if (!r.ok) return null;
  const body = (await r.json()) as { providers?: BackendLlmProviderSpec[] };
  return Array.isArray(body.providers) ? body.providers : null;
}

export async function syncProviderTimeoutsToBackend(
  providerId: string,
  firstTokenTimeoutS: number,
  totalTimeoutS: number,
): Promise<BackendLlmProviderSpec[]> {
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/llm/providers`, {
    method: "PUT",
    headers: await authHeaders(token),
    body: JSON.stringify({
      provider_id: providerId,
      first_token_timeout_s: firstTokenTimeoutS,
      total_timeout_s: totalTimeoutS,
    }),
  });
  if (!r.ok) throw new Error(`provider timeout (${providerId}) ${r.status}: ${await r.text()}`);
  const body = (await r.json()) as { registry?: BackendLlmProviderSpec[] };
  return body.registry ?? [];
}

/** Keep FE embeddingProvider / rerank / retrieval limits consistent with backend. */
export async function syncRetrievalSettingsToBackend(input: {
  embeddingProvider: "ngram-hash" | "bge-small" | "none";
  rerankEnabled?: boolean;
  kbRelevanceThreshold?: number;
  kbDenseThreshold?: number;
  retrievalLimit?: number;
  contextLimit?: number;
  rerankCandidates?: number;
}): Promise<BackendRetrievalSettings | null> {
  const healthy = await fetchSidecarHealth();
  if (!healthy.ok) return null;
  const { baseUrl, token } = await resolveEndpoint();
  const embed_enabled = input.embeddingProvider === "bge-small";
  const r = await fetch(`${baseUrl}/api/v1/retrieval/settings`, {
    method: "PUT",
    headers: await authHeaders(token),
    body: JSON.stringify({
      embed_enabled,
      rerank_enabled: Boolean(input.rerankEnabled),
      kb_relevance_threshold: input.kbRelevanceThreshold,
      kb_dense_threshold: input.kbDenseThreshold,
      retrieval_limit: input.retrievalLimit,
      context_limit: input.contextLimit,
      rerank_candidates: input.rerankCandidates,
    }),
  });
  if (!r.ok) throw new Error(`retrieval settings ${r.status}: ${await r.text()}`);
  return (await r.json()) as BackendRetrievalSettings;
}

export async function syncSttSettingsToBackend(input: {
  vocabBiasEnabled: boolean;
  initialPrompt?: string;
  hotwords?: string;
  model?: string;
  device?: "cpu" | "cuda" | "auto";
  computeType?: "int8" | "float16" | "float32" | "int8_float16";
  maxWindowS?: number;
  maxUtteranceS?: number;
  partialIntervalMs?: number;
  silenceCommitMs?: number;
  minSpeechMs?: number;
}): Promise<BackendSttSettings | null> {
  const healthy = await fetchSidecarHealth();
  if (!healthy.ok) return null;
  const { baseUrl, token } = await resolveEndpoint();
  const r = await fetch(`${baseUrl}/api/v1/stt/settings`, {
    method: "PUT",
    headers: await authHeaders(token),
    body: JSON.stringify({
      vocab_bias_enabled: input.vocabBiasEnabled,
      initial_prompt: input.initialPrompt ?? "",
      hotwords: input.hotwords ?? "",
      model: input.model,
      device: input.device,
      compute_type: input.computeType,
      max_window_s: input.maxWindowS,
      max_utterance_s: input.maxUtteranceS,
      partial_interval_ms: input.partialIntervalMs,
      silence_commit_ms: input.silenceCommitMs,
      min_speech_ms: input.minSpeechMs,
    }),
  });
  if (!r.ok) throw new Error(`stt settings ${r.status}: ${await r.text()}`);
  const body = (await r.json()) as BackendSttSettings;
  applyBackendSttLimits(body);
  return body;
}
