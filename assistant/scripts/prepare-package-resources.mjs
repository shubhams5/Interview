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
  rmSync,
  statSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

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

rmSync(dest, { recursive: true, force: true });
mkdirSync(dirname(dest), { recursive: true });
copyTree(src, dest);

mkdirSync(dataDest, { recursive: true });
let kbCopied = false;
for (const cand of kbSrcCandidates) {
  if (existsSync(cand)) {
    const name = cand.endsWith(".jsonl") ? "records.jsonl" : "questions.v2.json";
    cpSync(cand, join(dataDest, name));
    console.log("seed:", relative(assistantRoot, cand), "→", join("resources/data", name));
    kbCopied = true;
    if (name === "questions.v2.json") break;
  }
}
if (!kbCopied) {
  console.warn("warn: no KB seed file found (questions.v2.json / records.jsonl)");
}

// Runtime hint (do not copy .venv — create on target machine)
const hint = `Interview Assistant — Python runtime (not bundled)

This folder is FastAPI *source* only. .venv is intentionally excluded.

On the install / test machine (Git Bash):

  cd "$(dirname "$0")"
  python -m venv .venv
  .venv/Scripts/python.exe -m pip install -r requirements.txt
  .venv/Scripts/python.exe -m pip install faster-whisper

Or set RAG_PYTHON to an absolute path of a Python that already has fastapi.

Supervisor will refuse bare system Python without fastapi.
`;
writeFileSync(join(dest, "PYTHON_RUNTIME.txt"), hint, "utf8");

console.log("prepared", relative(assistantRoot, dest));
console.log("ok (.venv not copied — see PYTHON_RUNTIME.txt)");
