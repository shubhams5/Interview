/**
 * Hermetic E2E smoke (Step 10).
 *
 * Default: spawn python-rag fake server on a free port + temp data dir.
 * Live mode: set E2E_BASE_URL (+ E2E_TOKEN or RAG_TOKEN) to hit an existing backend.
 *
 * Run: npm run e2e:smoke
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PYTHON_RAG = path.resolve(__dirname, "../python-rag");

function fail(msg) {
  console.error("FAIL:", msg);
  process.exit(1);
}

function resolvePython() {
  const fromEnv = (process.env.RAG_PYTHON || "").trim();
  if (fromEnv) return fromEnv;
  const win = process.platform === "win32";
  const venv = win
    ? path.join(PYTHON_RAG, ".venv", "Scripts", "python.exe")
    : path.join(PYTHON_RAG, ".venv", "bin", "python");
  if (fs.existsSync(venv)) return venv;
  return win ? "python" : "python3";
}

async function get(base, pathName) {
  const r = await fetch(`${base}${pathName}`, { signal: AbortSignal.timeout(8000) });
  const text = await r.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* plain */
  }
  return { status: r.status, text, json };
}

async function authed(base, token, method, pathName, body) {
  const r = await fetch(`${base}${pathName}`, {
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

async function waitReady(base, timeoutMs = 45000) {
  const start = Date.now();
  let last = "";
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await get(base, "/api/v1/ready");
      last = `${r.status} ${r.text.slice(0, 120)}`;
      if (r.status === 200 && r.json?.ready === true) return;
    } catch (e) {
      last = e instanceof Error ? e.message : String(e);
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  fail(`backend ready timeout (${last})`);
}

function startHermetic() {
  const py = resolvePython();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "rag-e2e-"));
  const token = `e2e-smoke-${Date.now().toString(36)}`;
  const child = spawn(py, ["-m", "app.e2e_server"], {
    cwd: PYTHON_RAG,
    env: {
      ...process.env,
      RAG_TOKEN: token,
      RAG_DATA_DIR: dataDir,
      RAG_E2E_FAKE: "1",
      RAG_STT_PRELOAD: "0",
      RAG_EMBED_ENABLED: "0",
      RAG_RERANK_ENABLED: "0",
      RAG_ALLOW_REMOTE: "0",
      PYTHONUNBUFFERED: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let stderrBuf = "";
  child.stderr.on("data", (chunk) => {
    stderrBuf += chunk.toString();
    if (stderrBuf.length > 4000) stderrBuf = stderrBuf.slice(-2000);
  });

  const ready = new Promise((resolve, reject) => {
    let buf = "";
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error(`e2e_server READY timeout\n${stderrBuf.slice(0, 800)}`));
      }
    }, 30000);
    child.stdout.on("data", (chunk) => {
      buf += chunk.toString();
      const m = buf.match(/E2E_READY base_url=(\S+) token=(\S+)/);
      if (m && !settled) {
        settled = true;
        clearTimeout(timer);
        resolve({ base: m[1].replace(/\/$/, ""), token: m[2] });
      }
    });
    child.on("error", (e) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(e);
      }
    });
    child.on("exit", (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(
          new Error(`e2e_server exited early code=${code}\n${stderrBuf.slice(0, 800)}`),
        );
      }
    });
  });

  return { child, dataDir, ready, token };
}

async function runChecks(base, token) {
  console.log("E2E smoke →", base);

  const health = await get(base, "/api/v1/health");
  if (health.status !== 200 || !health.json?.ok) {
    fail(`/api/v1/health → ${health.status} ${health.text.slice(0, 200)}`);
  }
  console.log("OK health alive");

  const ready = await get(base, "/api/v1/ready");
  if (ready.status !== 200 || ready.json?.ready !== true) {
    fail(`/api/v1/ready → ${ready.status} ${ready.text.slice(0, 200)}`);
  }
  if (ready.json?.app_id && ready.json.app_id !== "interview-assistant") {
    fail(`unexpected app_id=${ready.json.app_id}`);
  }
  console.log("OK ready records=", ready.json?.records, "app_id=", ready.json?.app_id);

  const ident = await authed(base, token, "GET", "/api/v1/identity");
  if (ident.status !== 200 || ident.json?.app_id !== "interview-assistant") {
    fail(`identity → ${ident.status} ${ident.text.slice(0, 200)}`);
  }
  console.log("OK identity");

  const stats = await authed(base, token, "GET", "/api/v1/knowledge/stats");
  if (stats.status !== 200) {
    fail(`knowledge/stats → ${stats.status}`);
  }
  console.log("OK stats total=", stats.json?.total);

  const ask = await authed(base, token, "POST", "/api/v1/assistant/ask", {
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
    String(ask.json?.answer || ask.json?.error || "").length,
  );

  const stream = await fetch(`${base}/api/v1/assistant/stream`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ question: "What is a closure?", answer_length: "quick" }),
    signal: AbortSignal.timeout(60000),
  });
  if (stream.status !== 200) {
    fail(`assistant/stream → ${stream.status}`);
  }
  const streamText = await stream.text();
  if (!streamText.includes("data:") || !streamText.includes("[DONE]")) {
    fail("assistant/stream missing SSE payload");
  }
  if (!streamText.includes("done")) {
    fail("assistant/stream missing done event");
  }
  console.log("OK stream SSE");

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
}

async function main() {
  const liveBase = (process.env.E2E_BASE_URL || "").trim().replace(/\/$/, "");
  let child = null;
  let dataDir = null;

  try {
    let base;
    let token;
    if (liveBase) {
      token = (process.env.E2E_TOKEN || process.env.RAG_TOKEN || "").trim();
      if (!token) fail("Live mode: set E2E_TOKEN or RAG_TOKEN");
      base = liveBase;
      console.log("E2E mode=live");
    } else {
      console.log("E2E mode=hermetic (fake STT/LLM)");
      const h = startHermetic();
      child = h.child;
      dataDir = h.dataDir;
      const readyInfo = await h.ready;
      base = readyInfo.base;
      token = readyInfo.token;
      await waitReady(base);
    }

    await runChecks(base, token);
    console.log("e2e_smoke: PASS");
  } finally {
    if (child && !child.killed) {
      child.kill("SIGTERM");
      try {
        child.kill("SIGKILL");
      } catch {
        /* ignore */
      }
    }
    if (dataDir) {
      try {
        fs.rmSync(dataDir, { recursive: true, force: true });
      } catch {
        /* ignore */
      }
    }
  }
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
