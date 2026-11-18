import { classifyCaught, classifyHttpError, LlmError } from "./errors";
import { readSseTokens } from "./sse";

export interface CompatStreamOpts {
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: Array<{ role: string; content: string }>;
  signal: AbortSignal;
  maxTokens?: number;
  /** Extra body fields (e.g. keep_alive for Ollama) */
  extra?: Record<string, unknown>;
  /** Extra headers */
  headers?: Record<string, string>;
  providerLabel?: string;
}

export interface CompatTimingHooks {
  onRequestStart?: () => void;
  onHeaders?: (ms: number) => void;
  onFirstChunk?: (ms: number) => void;
  onFirstToken?: (ms: number) => void;
}

/**
 * Stream OpenAI-compatible chat.completions (OpenRouter, Ollama /v1, etc.).
 */
export async function* streamOpenAiCompat(
  opts: CompatStreamOpts,
  hooks?: CompatTimingHooks
): AsyncGenerator<string> {
  const base = opts.baseUrl.replace(/\/$/, "");
  const url = `${base}/chat/completions`;
  const label = opts.providerLabel || "LLM";
  const t0 = performance.now();
  hooks?.onRequestStart?.();

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${opts.apiKey}`,
        "Content-Type": "application/json",
        ...opts.headers,
      },
      body: JSON.stringify({
        model: opts.model,
        stream: true,
        messages: opts.messages,
        ...(opts.maxTokens != null ? { max_tokens: opts.maxTokens } : {}),
        ...opts.extra,
      }),
      signal: opts.signal,
    });
  } catch (err) {
    throw classifyCaught(err, opts.signal);
  }

  hooks?.onHeaders?.(performance.now() - t0);

  if (!res.ok) {
    const body = await res.text();
    const err = classifyHttpError(res.status, body);
    throw new LlmError(`${label}: ${err.message}`, err.kind, err.status);
  }
  if (!res.body) throw new LlmError(`${label} returned empty body`, "unknown");

  let firstChunk = false;
  let firstToken = false;
  for await (const token of readSseTokens(res.body, opts.signal)) {
    if (!firstChunk) {
      firstChunk = true;
      hooks?.onFirstChunk?.(performance.now() - t0);
    }
    if (!firstToken && token.trim()) {
      firstToken = true;
      hooks?.onFirstToken?.(performance.now() - t0);
    }
    yield token;
  }
}

export function mergeSignals(
  user: AbortSignal | undefined,
  timeoutMs: number
): { signal: AbortSignal; cleanup: () => void } {
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  user?.addEventListener("abort", onAbort);
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  return {
    signal: ctrl.signal,
    cleanup: () => {
      user?.removeEventListener("abort", onAbort);
      window.clearTimeout(timer);
    },
  };
}
