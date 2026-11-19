/**
 * Unified LLM entry: OpenRouter and/or Ollama with explicit fallback.
 * Never silent-switches providers.
 */

import { resolveOpenRouterKey } from "./credentials";
import { classifyCaught, LlmError } from "./errors";
import { ANSWER_LENGTH_LIMITS, buildMessages, type AnswerLengthMode } from "./messages";
import { OLLAMA_DEFAULTS, streamOllama } from "./ollama";
import { mergeSignals, streamOpenAiCompat } from "./openaiCompat";
import type { PersonalContextSummary } from "../context/types";

export type LlmProviderMode =
  | "openrouter"
  | "ollama"
  | "ollama-then-openrouter"
  | "openrouter-then-ollama";

export interface ProviderStreamInput {
  question: string;
  context: Array<{
    question: string;
    answer: string;
    topic?: string;
    source?: string;
    score?: number;
  }>;
  personalContext?: PersonalContextSummary | null;
  includePersonalContext?: boolean;
  signal?: AbortSignal;
  mode: LlmProviderMode;
  answerLength?: AnswerLengthMode;
  promptMode?: "answer" | "enhance";
  /** OpenRouter */
  openRouterModel?: string;
  openRouterFallbackModel?: string;
  openRouterApiKey?: string;
  /** Ollama */
  ollamaBaseUrl?: string;
  ollamaModel?: string;
  ollamaKeepAlive?: string;
}

export interface ProviderStreamMeta {
  provider: "openrouter" | "ollama";
  modelUsed: string;
  usedFallback: boolean;
  fallbackFrom?: "openrouter" | "ollama";
  timeToFirstTokenMs: number | null;
  headersMs?: number;
  firstChunkMs?: number;
  totalMs: number;
  outputChars: number;
  /** Rough token estimate (chars/4) — not billed tokens */
  approxOutputTokens: number | null;
  tokensPerSec: number | null;
}

export function openRouterDefaults() {
  const model =
    (import.meta.env.VITE_OPENROUTER_MODEL as string | undefined)?.trim() ||
    "openai/gpt-4o-mini";
  const fallback =
    (import.meta.env.VITE_OPENROUTER_FALLBACK_MODEL as string | undefined)?.trim() ||
    "openai/gpt-4o-mini";
  return { model, fallback };
}

/** Compact UI: OpenRouter | Ollama only (no cross-provider fallback). */
export type LlmProviderChoice = "openrouter" | "ollama";

export function toProviderChoice(mode: LlmProviderMode): LlmProviderChoice {
  if (mode === "ollama" || mode === "ollama-then-openrouter") return "ollama";
  return "openrouter";
}

export function describeActiveLlm(input: {
  mode: LlmProviderMode;
  primaryModel?: string;
  ollamaModel?: string;
}): { choice: LlmProviderChoice; providerLabel: string; model: string } {
  const choice = toProviderChoice(input.mode);
  if (choice === "ollama") {
    return {
      choice,
      providerLabel: "Ollama",
      model: input.ollamaModel?.trim() || OLLAMA_DEFAULTS.model,
    };
  }
  return {
    choice,
    providerLabel: "OpenRouter",
    model: input.primaryModel?.trim() || openRouterDefaults().model,
  };
}

async function* streamOpenRouterOnce(
  input: ProviderStreamInput,
  model: string,
  apiKey: string,
  signal: AbortSignal,
  onTiming?: (p: { headersMs?: number; firstChunkMs?: number; firstTokenMs?: number }) => void
): AsyncGenerator<string> {
  const answerLength = input.answerLength ?? "quick";
  const maxTokens = ANSWER_LENGTH_LIMITS[answerLength].maxTokens;
  const messages = buildMessages({
    question: input.question,
    context: input.context,
    personalContext: input.personalContext,
    includePersonalContext: input.includePersonalContext,
    answerLength,
    promptMode: input.promptMode,
  });
  yield* streamOpenAiCompat(
    {
      baseUrl: "https://openrouter.ai/api/v1",
      apiKey,
      model,
      messages,
      signal,
      maxTokens,
      providerLabel: "OpenRouter",
      headers: {
        "HTTP-Referer": "http://localhost:5173",
        "X-Title": "Interview Assistant",
      },
    },
    {
      onHeaders: (ms) => onTiming?.({ headersMs: ms }),
      onFirstChunk: (ms) => onTiming?.({ firstChunkMs: ms }),
      onFirstToken: (ms) => onTiming?.({ firstTokenMs: ms }),
    }
  );
}

function primarySecondary(
  mode: LlmProviderMode
): Array<"ollama" | "openrouter"> {
  switch (mode) {
    case "ollama":
      return ["ollama"];
    case "openrouter":
      return ["openrouter"];
    case "ollama-then-openrouter":
      return ["ollama", "openrouter"];
    case "openrouter-then-ollama":
      return ["openrouter", "ollama"];
  }
}

/**
 * Stream answer with explicit provider order. Fallback only if primary yields no tokens.
 */
export async function* streamAnswerProvider(
  input: ProviderStreamInput,
  onMeta?: (meta: Partial<ProviderStreamMeta>) => void
): AsyncGenerator<string> {
  const order = primarySecondary(input.mode);
  const orDefaults = openRouterDefaults();
  const started = performance.now();
  let ttft: number | null = null;
  let headersMs: number | undefined;
  let firstChunkMs: number | undefined;
  let providerUsed: "openrouter" | "ollama" = order[0];
  let modelUsed =
    order[0] === "ollama"
      ? input.ollamaModel || OLLAMA_DEFAULTS.model
      : input.openRouterModel || orDefaults.model;
  let usedFallback = false;
  let fallbackFrom: "openrouter" | "ollama" | undefined;
  let outputChars = 0;

  let openRouterKey: string | null = input.openRouterApiKey || null;
  if (order.includes("openrouter") && !openRouterKey) {
    openRouterKey = (await resolveOpenRouterKey()).key;
  }

  const timing = (p: {
    headersMs?: number;
    firstChunkMs?: number;
    firstTokenMs?: number;
  }) => {
    if (p.headersMs != null) headersMs = p.headersMs;
    if (p.firstChunkMs != null) firstChunkMs = p.firstChunkMs;
    if (p.firstTokenMs != null && ttft == null) {
      ttft = p.firstTokenMs;
      onMeta?.({
        timeToFirstTokenMs: ttft,
        provider: providerUsed,
        modelUsed,
        headersMs,
        firstChunkMs,
      });
    }
  };

  const runProvider = async function* (
    which: "ollama" | "openrouter"
  ): AsyncGenerator<string> {
    providerUsed = which;
    if (which === "ollama") {
      modelUsed = input.ollamaModel || OLLAMA_DEFAULTS.model;
      onMeta?.({ provider: "ollama", modelUsed });
      for await (const token of streamOllama(
        {
          question: input.question,
          context: input.context,
          personalContext: input.personalContext,
          includePersonalContext: input.includePersonalContext,
          signal: input.signal,
          model: modelUsed,
          baseUrl: input.ollamaBaseUrl || OLLAMA_DEFAULTS.baseUrl,
          keepAlive: input.ollamaKeepAlive || OLLAMA_DEFAULTS.keepAlive,
          answerLength: input.answerLength,
          promptMode: input.promptMode,
        },
        timing
      )) {
        yield token;
      }
      return;
    }

    if (!openRouterKey) {
      throw new LlmError(
        "Missing OpenRouter API key. Save via Settings (desktop keyring) or use Ollama-only mode.",
        "config"
      );
    }
    modelUsed = input.openRouterModel || orDefaults.model;
    onMeta?.({ provider: "openrouter", modelUsed });
    const timeoutMs = 45_000;
    const { signal, cleanup } = mergeSignals(input.signal, timeoutMs);
    try {
      for await (const token of streamOpenRouterOnce(
        input,
        modelUsed,
        openRouterKey,
        signal,
        timing
      )) {
        yield token;
      }
    } finally {
      cleanup();
    }
  };

  try {
    for (let i = 0; i < order.length; i += 1) {
      const which = order[i];
      let yielded = 0;
      try {
        for await (const token of runProvider(which)) {
          yielded += 1;
          outputChars += token.length;
          yield token;
        }
        break;
      } catch (err) {
        const classified = classifyCaught(err, input.signal);
        if (classified.kind === "aborted") throw classified;
        const hasNext = i < order.length - 1;
        if (!hasNext || yielded > 0) throw classified;
        usedFallback = true;
        fallbackFrom = which;
        onMeta?.({
          usedFallback: true,
          fallbackFrom: which,
          provider: order[i + 1],
        });
      }
    }
  } finally {
    const totalMs = performance.now() - started;
    const approx =
      outputChars > 0 ? Math.max(1, Math.round(outputChars / 4)) : null;
    const genMs = ttft != null ? Math.max(1, totalMs - ttft) : null;
    const tps =
      approx != null && genMs != null ? (approx / genMs) * 1000 : null;
    onMeta?.({
      provider: providerUsed,
      modelUsed,
      usedFallback,
      fallbackFrom,
      timeToFirstTokenMs: ttft,
      headersMs,
      firstChunkMs,
      totalMs,
      outputChars,
      approxOutputTokens: approx,
      tokensPerSec: tps,
    });
  }
}

export function formatProviderMeta(meta: Partial<ProviderStreamMeta>): string {
  const parts: string[] = [];
  if (meta.provider) parts.push(meta.provider);
  if (meta.modelUsed) parts.push(meta.modelUsed);
  if (meta.usedFallback && meta.fallbackFrom) {
    parts.push(`fallback←${meta.fallbackFrom}`);
  }
  if (meta.timeToFirstTokenMs != null) {
    parts.push(`ttft ${Math.round(meta.timeToFirstTokenMs)}ms`);
  }
  if (meta.totalMs != null) parts.push(`total ${Math.round(meta.totalMs)}ms`);
  if (meta.tokensPerSec != null) {
    parts.push(`~${meta.tokensPerSec.toFixed(1)} tok/s`);
  }
  return parts.join(" · ");
}
