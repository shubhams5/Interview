#!/usr/bin/env node
/**
 * Repeatable LLM latency probe (Ollama OpenAI-compatible).
 * Does not claim OpenRouter is slower/faster — measure both separately.
 *
 * Usage:
 *   node scripts/llm_benchmark.mjs
 *   node scripts/llm_benchmark.mjs --model qwen2.5:3b --rounds 3
 *
 * Requires: jobcopilot_ollama on http://127.0.0.1:11434
 */

const BASE = process.env.OLLAMA_HOST || "http://127.0.0.1:11434";
const MODEL = arg("--model", "qwen2.5:3b");
const ROUNDS = Number(arg("--rounds", "3"));
const MAX_TOKENS = Number(arg("--max-tokens", "80"));

const PROMPTS = [
  {
    id: "short",
    messages: [
      { role: "system", content: "Answer in one short sentence for an interview." },
      { role: "user", content: "What is a closure in JavaScript?" },
    ],
  },
  {
    id: "medium",
    messages: [
      { role: "system", content: "Answer briefly: direct answer then one line of explanation." },
      {
        role: "user",
        content: "Explain the React reconciliation process and when keys matter.",
      },
    ],
  },
  {
    id: "long",
    messages: [
      { role: "system", content: "Answer clearly but keep under 120 tokens." },
      {
        role: "user",
        content:
          "Compare TCP and UDP for a backend interview: reliability, ordering, use cases, and one example each.",
      },
    ],
  },
];

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  if (i >= 0 && process.argv[i + 1]) return process.argv[i + 1];
  return fallback;
}

function pct(sorted, p) {
  if (!sorted.length) return null;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[i];
}

async function streamOnce(messages) {
  const t0 = performance.now();
  let headersMs = null;
  let firstTokenMs = null;
  let chars = 0;

  const res = await fetch(`${BASE}/v1/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: "Bearer ollama",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      stream: true,
      messages,
      max_tokens: MAX_TOKENS,
      keep_alive: "30m",
      options: { num_predict: MAX_TOKENS },
    }),
  });
  headersMs = performance.now() - t0;
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 160)}`);
  if (!res.body) throw new Error("empty body");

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
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const data = t.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const json = JSON.parse(data);
        const tok = json.choices?.[0]?.delta?.content;
        if (tok) {
          if (firstTokenMs == null && tok.trim()) firstTokenMs = performance.now() - t0;
          chars += tok.length;
        }
      } catch {
        /* skip */
      }
    }
  }
  const totalMs = performance.now() - t0;
  const approxTok = Math.max(1, Math.round(chars / 4));
  const genMs = firstTokenMs != null ? Math.max(1, totalMs - firstTokenMs) : totalMs;
  return {
    headersMs,
    ttftMs: firstTokenMs,
    totalMs,
    chars,
    approxTok,
    tokPerSec: (approxTok / genMs) * 1000,
  };
}

async function main() {
  console.log(`Ollama benchmark · ${BASE} · model=${MODEL} · max_tokens=${MAX_TOKENS}`);
  try {
    const tags = await fetch(`${BASE}/api/tags`, { signal: AbortSignal.timeout(3000) });
    if (!tags.ok) throw new Error(`tags ${tags.status}`);
    const body = await tags.json();
    const names = (body.models || []).map((m) => m.name).join(", ");
    console.log(`Models: ${names || "(none)"}`);
  } catch (err) {
    console.error("Ollama unreachable:", err.message || err);
    console.error("Start Docker container jobcopilot_ollama first.");
    process.exit(1);
  }

  const allTtft = [];
  const allTotal = [];
  for (const prompt of PROMPTS) {
    console.log(`\n=== ${prompt.id} ===`);
    const rows = [];
    for (let r = 0; r < ROUNDS; r += 1) {
      try {
        const row = await streamOnce(prompt.messages);
        rows.push(row);
        if (row.ttftMs != null) allTtft.push(row.ttftMs);
        allTotal.push(row.totalMs);
        console.log(
          `  r${r + 1}: ttft=${row.ttftMs != null ? Math.round(row.ttftMs) + "ms" : "n/a"} ` +
            `total=${Math.round(row.totalMs)}ms ~${row.tokPerSec.toFixed(1)} tok/s chars=${row.chars}`
        );
      } catch (err) {
        console.log(`  r${r + 1}: ERROR ${err.message || err}`);
      }
    }
    if (rows.length) {
      const totals = rows.map((r) => r.totalMs).sort((a, b) => a - b);
      const avg = totals.reduce((a, b) => a + b, 0) / totals.length;
      console.log(
        `  avg total ${Math.round(avg)}ms · p95 ${Math.round(pct(totals, 95))}ms`
      );
    }
  }

  if (allTtft.length) {
    const s = [...allTtft].sort((a, b) => a - b);
    console.log(
      `\nOverall TTFT n=${s.length} avg ${Math.round(s.reduce((a, b) => a + b, 0) / s.length)}ms · p95 ${Math.round(pct(s, 95))}ms`
    );
  } else {
    console.log("\nOverall TTFT: no successful first tokens (not reported as 0)");
  }
  if (allTotal.length) {
    const s = [...allTotal].sort((a, b) => a - b);
    console.log(
      `Overall total n=${s.length} avg ${Math.round(s.reduce((a, b) => a + b, 0) / s.length)}ms · p95 ${Math.round(pct(s, 95))}ms`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
