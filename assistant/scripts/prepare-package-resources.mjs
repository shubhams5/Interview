/**
 * Copy python-rag (+ bundled KB seed) into src-tauri/resources for Tauri packaging.
 * Excludes venv, caches, local DBs, tests artifacts.
 *
 * Run: node scripts/prepare-package-resources.mjs
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { checkStale } from "./kb_sync.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const assistantRoot = join(here, "..");
const src = join(assistantRoot, "python-rag");
const dest = join(assistantRoot, "src-tauri", "resources", "python-rag");
const dataDest = join(assistantRoot, "src-tauri", "resources", "data");
const kbSrcCandidates = [
  join(assistantRoot, "..", "data", "kb", "records.jsonl"),
  join(assistantRoot, "..", "data", "questions.v2.json"),
  join(assistantRoot, "public", "kb", "records.jsonl"),
];

const SKIP_DIR = new Set([
  ".venv",
  "venv",
  "__pycache__",
  ".pytest_cache",
  ".mypy_cache",
  ".ruff_cache",
  "data",
  "dist",
  "build",
  "private-data",
  ".git",
]);

const SKIP_FILE_RE = /\.(pyc|pyo|sqlite3|db|log)$/i;

function shouldSkipDir(name) {
  return SKIP_DIR.has(name) || name.startsWith(".");
}

function copyTree(from, to) {
  mkdirSync(to, { recursive: true });
  for (const ent of readdirSync(from, { withFileTypes: true })) {
    if (ent.isDirectory()) {
      if (shouldSkipDir(ent.name)) continue;
      copyTree(join(from, ent.name), join(to, ent.name));
      continue;
    }
    if (SKIP_FILE_RE.test(ent.name)) continue;
    if (ent.name === ".env" || ent.name.endsWith(".env.local")) continue;
    cpSync(join(from, ent.name), join(to, ent.name));
  }
}

if (!existsSync(src) || !statSync(src).isDirectory()) {
  console.error("missing python-rag at", src);
  process.exit(1);
}

// Fail fast if data/kb/records.jsonl is stale vs data/questions.v2.json
const kbStatus = checkStale({ exitOnFail: true });

rmSync(dest, { recursive: true, force: true });
mkdirSync(dirname(dest), { recursive: true });
copyTree(src, dest);

mkdirSync(dataDest, { recursive: true });
let kbCopied = false;
for (const cand of kbSrcCandidates) {
  if (existsSync(cand)) {
    const name = cand.endsWith(".jsonl") ? "records.jsonl" : "questions.v2.json";
    const destFile = join(dataDest, name);
    cpSync(cand, destFile);
    const count =
      name === "records.jsonl"
        ? readFileSync(destFile, "utf8").split(/\r?\n/).filter((l) => l.trim()).length
        : JSON.parse(readFileSync(destFile, "utf8")).length;
    console.log(
      "seed:",
      relative(assistantRoot, cand),
      "→",
      join("resources/data", name),
      `(${count} records)`
    );
    kbCopied = true;
    if (name === "questions.v2.json") break;
  }
}
if (!kbCopied) {
  console.warn("warn: no KB seed file found (questions.v2.json / records.jsonl)");
} else {
  console.log(`bundled seed record count: ${kbStatus.count}`);
}

const hint = `Interview Assistant — Python runtime (self-contained Windows installer)

Packaged Windows NSIS builds bundle:
  - resources/python-runtime/python.exe   (CPython 3.12 + FastAPI + faster-whisper + ctranslate2)
  - resources/models/faster-whisper-base.en/   (Whisper base.en weights)
  - resources/python-rag/                 (FastAPI sidecar source)
  - resources/data/                       (public KB seed only — no secrets or employer data)

Supervisor interpreter resolution order:
  1. RAG_PYTHON (explicit path override)
  2. Bundled resources/python-runtime/python.exe
  3. Dev {python-rag}/.venv (Scripts/python.exe or bin/python)

For local development without a bundled runtime:
  cd python-rag
  python -m venv .venv
  .venv/Scripts/python.exe -m pip install -r requirements.txt
  .venv/Scripts/python.exe -m pip install faster-whisper

To rebuild the bundled runtime manually:
  node scripts/build-python-runtime.mjs
`;
writeFileSync(join(dest, "PYTHON_RUNTIME.txt"), hint, "utf8");

console.log("prepared", relative(assistantRoot, dest));
console.log("ok (.venv excluded — bundled runtime prepared via build-python-runtime.mjs)");
