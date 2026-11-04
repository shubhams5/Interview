export interface StreamInput {
  question: string;
  context: Array<{ question: string; answer: string }>;
  signal?: AbortSignal;
}

function getConfig() {
  const apiKey = import.meta.env.VITE_OPENROUTER_API_KEY as string | undefined;
  const model = (import.meta.env.VITE_OPENROUTER_MODEL as string) || "openai/gpt-4o-mini";
  const fallback =
    (import.meta.env.VITE_OPENROUTER_FALLBACK_MODEL as string) || "google/gemini-2.0-flash-exp:free";
  return { apiKey, model, fallback };
}

function buildMessages(input: StreamInput) {
  const contextBlock = input.context
    .slice(0, 3)
    .map((c, i) => `[${i + 1}] Q: ${c.question}\nA: ${c.answer}`)
    .join("\n\n");

  return [
    {
      role: "system",
      content:
        "You are an interview coach. Answer briefly for spoken interview use: 1) direct answer 2) short explanation 3) example only if useful. First sentence must be useful immediately. No fluff.",
    },
    {
      role: "user",
      content: contextBlock
        ? `Context from knowledge base:\n${contextBlock}\n\nQuestion: ${input.question}`
        : `Question: ${input.question}`,
    },
  ];
}

async function* streamModel(
  model: string,
  apiKey: string,
  input: StreamInput
): AsyncGenerator<string> {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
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
    signal: input.signal,
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`OpenRouter ${res.status}: ${body.slice(0, 200)}`);
  }
  if (!res.body) throw new Error("OpenRouter returned empty body");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const json = JSON.parse(data) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const token = json.choices?.[0]?.delta?.content;
        if (token) yield token;
      } catch {
        /* skip partial JSON */
      }
    }
  }
}

export async function* streamAnswer(input: StreamInput): AsyncGenerator<string> {
  const { apiKey, model, fallback } = getConfig();
  if (!apiKey) {
    throw new Error("Missing VITE_OPENROUTER_API_KEY — copy assistant/.env.example to .env");
  }

  try {
    yield* streamModel(model, apiKey, input);
  } catch (err) {
    if (input.signal?.aborted) throw err;
    yield* streamModel(fallback, apiKey, input);
  }
}
