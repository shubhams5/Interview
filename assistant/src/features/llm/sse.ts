import { LlmError } from "./errors";

/** Parse one SSE `data:` line into a content token (OpenAI-compatible). */
export function* parseSseDataLine(line: string): Generator<string> {
  const trimmed = line.trim();
  if (!trimmed.startsWith("data:")) return;
  const data = trimmed.slice(5).trim();
  if (!data || data === "[DONE]") return;
  try {
    const json = JSON.parse(data) as {
      choices?: Array<{ delta?: { content?: string } }>;
      error?: { message?: string };
    };
    if (json.error?.message) {
      throw new LlmError(json.error.message, "server");
    }
    if (!Array.isArray(json.choices) && !json.error) {
      // Malformed chunk without choices — skip (partial SSE)
      return;
    }
    const choice = json.choices?.[0] as
      | { delta?: { content?: string }; message?: { content?: string } }
      | undefined;
    const token = choice?.delta?.content ?? choice?.message?.content;
    if (token) yield token;
  } catch (err) {
    if (err instanceof LlmError) throw err;
    /* skip partial JSON */
  }
}

/** Read SSE body; flushes trailing buffer after stream ends. */
export async function* readSseTokens(
  body: ReadableStream<Uint8Array>,
  signal?: AbortSignal
): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    if (signal?.aborted) {
      try {
        await reader.cancel();
      } catch {
        /* ignore */
      }
      throw new LlmError("Request aborted", "aborted");
    }
    let done: boolean;
    let value: Uint8Array | undefined;
    try {
      ({ done, value } = await reader.read());
    } catch (err) {
      if (signal?.aborted) throw new LlmError("Request aborted", "aborted");
      throw err;
    }
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      yield* parseSseDataLine(line);
    }
  }

  buffer += decoder.decode();
  if (buffer.trim()) {
    for (const line of buffer.split("\n")) {
      yield* parseSseDataLine(line);
    }
  }
}
