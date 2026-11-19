/**
 * Ollama via OpenAI-compatible /v1 (existing Docker: jobcopilot_ollama @ 11434).
 * Does not start containers or download models.
 */

import { classifyCaught, LlmError } from "./errors";
import { ANSWER_LENGTH_LIMITS, buildMessages, type AnswerLengthMode } from "./messages";
import { mergeSignals, streamOpenAiCompat } from "./openaiCompat";
import type { PersonalContextSummary } from "../context/types";

export const OLLAMA_DEFAULTS = {
  /** Root or /v1 both OK — openaiBase() normalizes to …/v1 for streaming. */
  baseUrl: "http://127.0.0.1:11434/v1",
  openaiPath: "/v1",
  model: "qwen2.5:3b",
  apiKey: "ollama",
  keepAlive: "30m",
  timeoutMs: 120_000,
} as const;

export interface OllamaStreamInput {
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
  model?: string;
  baseUrl?: string;
  keepAlive?: string;
  answerLength?: AnswerLengthMode;
  promptMode?: "answer" | "enhance";
  timeoutMs?: number;
}

export interface OllamaStatus {
  ok: boolean;
  detail: string;
  models: string[];
  version?: string;
}

function openaiBase(baseUrl: string): string {
  const root = baseUrl.replace(/\/$/, "").replace(/\/v1$/, "");
  return `${root}/v1`;
}

export async function testOllamaConnection(
  baseUrl: string = OLLAMA_DEFAULTS.baseUrl
): Promise<OllamaStatus> {
  const root = baseUrl.replace(/\/$/, "").replace(/\/v1$/, "");
  try {
    const res = await fetch(`${root}/api/tags`, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) {
      return {
        ok: false,
        detail: `Ollama HTTP ${res.status} at ${root}. Is jobcopilot_ollama running?`,
        models: [],
      };
    }
    const data = (await res.json()) as {
      models?: Array<{ name?: string; model?: string }>;
    };
    const models = (data.models || [])
      .map((m) => m.name || m.model || "")
      .filter(Boolean)
      .sort();
    return {
      ok: true,
      detail: models.length
        ? `OK · ${models.length} model(s)`
        : "OK · no models installed (pull qwen2.5:3b in Ollama)",
      models,
    };
  } catch (err) {
    return {
      ok: false,
      detail: `Ollama unreachable at ${root}. Start Docker container jobcopilot_ollama. ${
        err instanceof Error ? err.message : String(err)
      }`,
      models: [],
    };
  }
}

export async function listOllamaModels(baseUrl: string = OLLAMA_DEFAULTS.baseUrl): Promise<string[]> {
  const status = await testOllamaConnection(baseUrl);
  return status.models;
}

export async function* streamOllama(
  input: OllamaStreamInput,
  onTiming?: (partial: {
    headersMs?: number;
    firstChunkMs?: number;
    firstTokenMs?: number;
  }) => void
): AsyncGenerator<string> {
  const root = (input.baseUrl || OLLAMA_DEFAULTS.baseUrl).replace(/\/$/, "");
  const model = input.model || OLLAMA_DEFAULTS.model;
  const keepAlive = input.keepAlive || OLLAMA_DEFAULTS.keepAlive;
  const answerLength = input.answerLength ?? "quick";
  const maxTokens = ANSWER_LENGTH_LIMITS[answerLength].maxTokens;
  const timeoutMs = input.timeoutMs ?? OLLAMA_DEFAULTS.timeoutMs;
  const { signal, cleanup } = mergeSignals(input.signal, timeoutMs);

  const messages = buildMessages({
    question: input.question,
    context: input.context,
    personalContext: input.personalContext,
    includePersonalContext: input.includePersonalContext,
    answerLength,
    promptMode: input.promptMode,
  });

  try {
    yield* streamOpenAiCompat(
      {
        baseUrl: openaiBase(root),
        apiKey: OLLAMA_DEFAULTS.apiKey,
        model,
        messages,
        signal,
        maxTokens,
        providerLabel: "Ollama",
        extra: {
          keep_alive: keepAlive,
          options: { num_predict: maxTokens },
        },
      },
      {
        onHeaders: (ms) => onTiming?.({ headersMs: ms }),
        onFirstChunk: (ms) => onTiming?.({ firstChunkMs: ms }),
        onFirstToken: (ms) => onTiming?.({ firstTokenMs: ms }),
      }
    );
  } catch (err) {
    throw classifyCaught(err, signal);
  } finally {
    cleanup();
  }
}

/** Warm keep-alive without generating a long answer. */
export async function pingOllamaModel(
  baseUrl: string,
  model: string,
  keepAlive = OLLAMA_DEFAULTS.keepAlive
): Promise<void> {
  const root = baseUrl.replace(/\/$/, "").replace(/\/v1$/, "");
  const res = await fetch(`${root}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: false,
      keep_alive: keepAlive,
      messages: [{ role: "user", content: "ping" }],
      options: { num_predict: 1 },
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) {
    throw new LlmError(`Ollama model warm failed: HTTP ${res.status}`, "server", res.status);
  }
}
