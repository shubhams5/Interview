import { classifyCaught, classifyHttpError, LlmError } from "./errors";
import { resolveOpenRouterKey } from "./credentials";
import type { PersonalContextSummary } from "../context/types";

export interface StreamInput {
  question: string;
  context: Array<{ question: string; answer: string }>;
  personalContext?: PersonalContextSummary | null;
  /** When true, personal context is included — UI must disclose external send */
  includePersonalContext?: boolean;
  signal?: AbortSignal;
  /** Override models; else env / defaults */
  model?: string;
  fallbackModel?: string;
  /** Milliseconds; default 45000 */
  timeoutMs?: number;
  apiKey?: string;
}

export interface StreamMeta {
  modelUsed: string;
  usedFallback: boolean;
  timeToFirstTokenMs: number | null;
  totalMs: number;
}

function defaultModels() {
  const model =
    (import.meta.env.VITE_OPENROUTER_MODEL as string | undefined)?.trim() ||
    "openai/gpt-4o-mini";
  const fallback =
    (import.meta.env.VITE_OPENROUTER_FALLBACK_MODEL as string | undefined)?.trim() ||
    "openai/gpt-4o-mini";
  return { model, fallback };
}

function buildMessages(input: StreamInput) {
  const contextBlock = input.context
    .slice(0, 3)
    .map((c, i) => `[${i + 1}] Q: ${c.question}\nA: ${c.answer}`)
    .join("\n\n");

  let personal = "";
  if (input.includePersonalContext && input.personalContext?.text) {
    personal = `\n\nCandidate personal context (local; user opted in):\n${input.personalContext.text.slice(0, 4000)}`;
  }

  return [
    {
      role: "system",
      content:
        "You are an interview coach. Answer briefly for spoken interview use: 1) direct answer 2) short explanation 3) example only if useful. First sentence must be useful immediately. No fluff.",
    },
    {
      role: "user",
      content: contextBlock
        ? `Context from knowledge base:\n${contextBlock}${personal}\n\nQuestion: ${input.question}`
        : `Question: ${input.question}${personal}`,
    },
  ];
}

function mergeSignals(user: AbortSignal | undefined, timeoutMs: number): { signal: AbortSignal; cleanup: () => void } {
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

async function* streamModel(
  model: string,
  apiKey: string,
  input: StreamInput,
  signal: AbortSignal
): AsyncGenerator<string> {
  let res: Response;
  try {
    res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:5173",
        "X-Title": "Interview Assistant",
      },
      body: JSON.stringify({
        model,
        stream: true,
        messages: buildMessages(input),
      }),
      signal,
    });
  } catch (err) {
    throw classifyCaught(err, signal);
  }

  if (!res.ok) {
    const body = await res.text();
    throw classifyHttpError(res.status, body);
  }
  if (!res.body) throw new LlmError("OpenRouter returned empty body", "unknown");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const processLine = function* (line: string): Generator<string> {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) return;
    const data = trimmed.slice(5).trim();
    if (!data || data === "[DONE]") return;
    try {
      const json = JSON.parse(data) as {
        choices?: Array<{ delta?: { content?: string }; finish_reason?: string | null }>;
        error?: { message?: string };
      };
      if (json.error?.message) {
        throw new LlmError(json.error.message, "server");
      }
      const token = json.choices?.[0]?.delta?.content;
      if (token) yield token;
    } catch (err) {
      if (err instanceof LlmError) throw err;
      /* skip partial JSON */
    }
  };

  while (true) {
    let done: boolean;
    let value: Uint8Array | undefined;
    try {
      ({ done, value } = await reader.read());
    } catch (err) {
      throw classifyCaught(err, signal);
    }
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      yield* processLine(line);
    }
  }

  // Flush decoder + final buffered SSE line(s)
  buffer += decoder.decode();
  if (buffer.trim()) {
    for (const line of buffer.split("\n")) {
      yield* processLine(line);
    }
  }
}

/**
 * Stream answer. Fallback only if primary fails before any token (no duplicate partial + fallback text).
 * Does not retry auth / abort. Rate-limit and 5xx may try fallback once.
 */
export async function* streamAnswer(input: StreamInput): AsyncGenerator<string> {
  const resolved = input.apiKey
    ? { key: input.apiKey }
    : await resolveOpenRouterKey();
  const apiKey = resolved.key;
  if (!apiKey) {
    throw new LlmError(
      "Missing OpenRouter API key. Desktop: save via Settings (OS keyring). Browser: set key in Settings or local .env for dev only.",
      "config"
    );
  }

  const defaults = defaultModels();
  const primary = input.model || defaults.model;
  const fallback = input.fallbackModel || defaults.fallback;
  const timeoutMs = input.timeoutMs ?? 45_000;
  const { signal, cleanup } = mergeSignals(input.signal, timeoutMs);

  let yielded = 0;
  try {
    try {
      for await (const token of streamModel(primary, apiKey, input, signal)) {
        yielded += 1;
        yield token;
      }
      return;
    } catch (err) {
      const classified = classifyCaught(err, signal);
      if (classified.kind === "aborted" || classified.kind === "auth" || classified.kind === "forbidden") {
        throw classified;
      }
      if (yielded > 0) {
        // Partial already shown — do not restart with fallback (would duplicate / scramble)
        throw classified;
      }
      if (!classified.retryable && classified.kind !== "unknown" && classified.kind !== "config") {
        // Still allow fallback for unknown / model-not-found style errors with no tokens
      }
      // Fallback once
      for await (const token of streamModel(fallback, apiKey, input, signal)) {
        yield token;
      }
    }
  } finally {
    cleanup();
  }
}

/** Helper for UI timing: wraps streamAnswer with TTFT measurement. */
export async function* streamAnswerTimed(
  input: StreamInput,
  onMeta?: (meta: Partial<StreamMeta>) => void
): AsyncGenerator<string> {
  const defaults = defaultModels();
  const started = performance.now();
  let ttft: number | null = null;
  let modelUsed = input.model || defaults.model;
  let usedFallback = false;
  let firstError: LlmError | null = null;

  const resolved = input.apiKey
    ? { key: input.apiKey }
    : await resolveOpenRouterKey();
  if (!resolved.key) {
    throw new LlmError(
      "Missing OpenRouter API key. Desktop: save via Settings (OS keyring). Browser: set key in Settings or local .env for dev only.",
      "config"
    );
  }

  const primary = input.model || defaults.model;
  const fallback = input.fallbackModel || defaults.fallback;
  const timeoutMs = input.timeoutMs ?? 45_000;
  const { signal, cleanup } = mergeSignals(input.signal, timeoutMs);

  const run = async function* (model: string): AsyncGenerator<string> {
    for await (const token of streamModel(model, resolved.key!, input, signal)) {
      if (ttft == null) {
        ttft = performance.now() - started;
        onMeta?.({ timeToFirstTokenMs: ttft, modelUsed: model });
      }
      yield token;
    }
  };

  try {
    try {
      modelUsed = primary;
      yield* run(primary);
    } catch (err) {
      firstError = classifyCaught(err, signal);
      if (
        firstError.kind === "aborted" ||
        firstError.kind === "auth" ||
        firstError.kind === "forbidden" ||
        ttft != null
      ) {
        throw firstError;
      }
      usedFallback = true;
      modelUsed = fallback;
      onMeta?.({ usedFallback: true, modelUsed: fallback });
      yield* run(fallback);
    }
  } finally {
    cleanup();
    onMeta?.({
      modelUsed,
      usedFallback,
      timeToFirstTokenMs: ttft,
      totalMs: performance.now() - started,
    });
  }
}
