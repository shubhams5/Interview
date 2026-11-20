/**
 * Live backend smoke (Phase 9 E2E).
 * Requires python-rag on :8787 (or E2E_BASE_URL).
 *
 * Run: node scripts/e2e_smoke.mjs
 */
const base = (process.env.E2E_BASE_URL || "http://127.0.0.1:8787").replace(/\/$/, "");
const token = process.env.E2E_TOKEN || process.env.RAG_TOKEN || "ia-000000000000498c18e988a9a8325618";

function fail(msg) {
  console.error("FAIL:", msg);
  process.exit(1);
}

async function get(path) {
  const r = await fetch(`${base}${path}`, { signal: AbortSignal.timeout(8000) });
  const text = await r.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* plain */
  }
  return { status: r.status, text, json };
}

async function authed(method, path, body) {
  const r = await fetch(`${base}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(60000),
  });
  const text = await r.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* plain */
  }
  return { status: r.status, text, json };
}

console.log("E2E smoke →", base);

const health = await get("/api/v1/health");
if (health.status !== 200 || !health.json?.ok) {
  fail(`/api/v1/health → ${health.status} ${health.text.slice(0, 200)}`);
}
console.log("OK health alive");

const ready = await get("/api/v1/ready");
if (ready.status !== 200 || ready.json?.ready !== true) {
  fail(`/api/v1/ready → ${ready.status} ${ready.text.slice(0, 200)}`);
}
console.log("OK ready records=", ready.json?.records);

const stats = await authed("GET", "/api/v1/knowledge/stats");
if (stats.status !== 200) {
  fail(`knowledge/stats → ${stats.status} (check RAG_TOKEN / E2E_TOKEN)`);
}
console.log("OK stats total=", stats.json?.total);

const ask = await authed("POST", "/api/v1/assistant/ask", {
  question: "What is a closure?",
  answer_length: "quick",
  stream: false,
});
if (ask.status !== 200) {
  fail(`assistant/ask → ${ask.status} ${ask.text.slice(0, 300)}`);
}
if (!ask.json?.answer && !ask.json?.error) {
  fail("assistant/ask returned empty body");
}
console.log(
  "OK ask",
  ask.json?.answer_type || ask.json?.llm_provider || "ok",
  "chars=",
  String(ask.json?.answer || ask.json?.error || "").length
);

const unauth = await fetch(`${base}/api/v1/assistant/ask`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ question: "x" }),
  signal: AbortSignal.timeout(5000),
});
if (unauth.status !== 401) {
  fail(`expected 401 without token, got ${unauth.status}`);
}
console.log("OK auth rejects missing token");

console.log("e2e_smoke: PASS");
