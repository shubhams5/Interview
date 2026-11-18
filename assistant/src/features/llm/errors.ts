export type LlmErrorKind =
  | "auth"
  | "forbidden"
  | "rate_limit"
  | "server"
  | "network"
  | "timeout"
  | "aborted"
  | "config"
  | "unknown";

export class LlmError extends Error {
  readonly kind: LlmErrorKind;
  readonly status?: number;
  readonly retryable: boolean;

  constructor(message: string, kind: LlmErrorKind, status?: number) {
    super(message);
    this.name = "LlmError";
    this.kind = kind;
    this.status = status;
    this.retryable = kind === "server" || kind === "network" || kind === "rate_limit" || kind === "timeout";
  }
}

export function classifyHttpError(status: number, body: string): LlmError {
  const snippet = body.slice(0, 200);
  if (status === 401) {
    return new LlmError(`OpenRouter auth failed (401). Check API key. ${snippet}`, "auth", 401);
  }
  if (status === 403) {
    return new LlmError(`OpenRouter forbidden (403). ${snippet}`, "forbidden", 403);
  }
  if (status === 429) {
    return new LlmError(`OpenRouter rate limited (429). ${snippet}`, "rate_limit", 429);
  }
  if (status >= 500) {
    return new LlmError(`OpenRouter server error (${status}). ${snippet}`, "server", status);
  }
  return new LlmError(`OpenRouter ${status}: ${snippet}`, "unknown", status);
}

export function classifyCaught(err: unknown, signal?: AbortSignal): LlmError {
  if (err instanceof LlmError) return err;
  if (signal?.aborted || (err instanceof DOMException && err.name === "AbortError")) {
    return new LlmError("Request aborted", "aborted");
  }
  if (err instanceof DOMException && err.name === "TimeoutError") {
    return new LlmError("Request timed out", "timeout");
  }
  if (err instanceof TypeError) {
    return new LlmError(`Network failure: ${err.message}`, "network");
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (/abort/i.test(msg)) return new LlmError(msg, "aborted");
  return new LlmError(msg, "unknown");
}
