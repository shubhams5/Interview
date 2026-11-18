/**
 * OpenRouter streaming — thin wrapper over shared OpenAI-compatible transport.
 * Prefer `streamAnswerProvider` from `./provider` for multi-provider flows.
 */

import { resolveOpenRouterKey } from "./credentials";
import { classifyCaught, LlmError } from "./errors";
import { ANSWER_LENGTH_LIMITS, buildMessages, type AnswerLengthMode } from "./messages";
import { mergeSignals, streamOpenAiCompat } from "./openaiCompat";
import type { PersonalContextSummary } from "../context/types";

export interface StreamInput {
  question: string;
  context: Array<{ question: string; answer: string }>;
  personalContext?: PersonalContextSummary | null;
  includePersonalContext?: boolean;
  signal?: AbortSignal;
  model?: string;
  fallbackModel?: string;
  timeoutMs?: number;
  apiKey?: string;
  answerLength?: AnswerLengthMode;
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

async function* streamModel(
  model: string,
  apiKey: string,
  input: StreamInput,
  signal: AbortSignal
): AsyncGenerator<string> {
  const answerLength = input.answerLength ?? "quick";
  yield* streamOpenAiCompat({
    baseUrl: "https://openrouter.ai/api/v1",
    apiKey,
    model,
    messages: buildMessages({
      question: input.question,
      context: input.context,
      personalContext: input.personalContext,
      includePersonalContext: input.includePersonalContext,
      answerLength,
    }),
    signal,
    maxTokens: ANSWER_LENGTH_LIMITS[answerLength].maxTokens,
    providerLabel: "OpenRouter",
    headers: {
      "HTTP-Referer": "http://localhost:5173",
      "X-Title": "Interview Assistant",
    },
  });
}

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
      if (
        classified.kind === "aborted" ||
        classified.kind === "auth" ||
        classified.kind === "forbidden"
      ) {
        throw classified;
      }
      if (yielded > 0) throw classified;
      for await (const token of streamModel(fallback, apiKey, input, signal)) {
        yield token;
      }
    }
  } finally {
    cleanup();
  }
}

/** @deprecated Prefer streamAnswerProvider for Ollama + OpenRouter. */
export async function* streamAnswerTimed(
  input: StreamInput,
  onMeta?: (meta: Partial<StreamMeta>) => void
): AsyncGenerator<string> {
  const defaults = defaultModels();
  const started = performance.now();
  let ttft: number | null = null;
  let modelUsed = input.model || defaults.model;
  let usedFallback = false;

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
      const firstError = classifyCaught(err, signal);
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
