/**
 * Ollama connectivity helpers for Settings UI (Phase 8).
 * Generation is Python-side — no TS streaming here.
 */

export const OLLAMA_DEFAULTS = {
  baseUrl: "http://127.0.0.1:11434/v1",
  openaiPath: "/v1",
  model: "qwen2.5:3b",
  apiKey: "ollama",
  keepAlive: "30m",
  timeoutMs: 120_000,
} as const;

export interface OllamaStatus {
  ok: boolean;
  detail: string;
  models: string[];
  version?: string;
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
