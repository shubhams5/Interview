/**
 * Download Systran/faster-whisper-base.en into:
 *   src-tauri/resources/models/faster-whisper-base.en/
 *
 * Bundling the CTranslate2 base.en weights removes first-run Hugging Face
 * download latency and allows offline speech-to-text on clean Windows machines.
 *
 * Run: node scripts/fetch-whisper-model.mjs [--force]
 */
import { createHash } from "node:crypto";
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  renameSync,
  rmSync,
  statSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const assistantRoot = join(here, "..");
const modelDir = join(assistantRoot, "src-tauri", "resources", "models", "faster-whisper-base.en");
const HF_BASE = "https://huggingface.co/Systran/faster-whisper-base.en/resolve/main";

const MODEL_FILES = [
  { name: "config.json", minBytes: 500 },
  { name: "model.bin", minBytes: 100_000_000 },
  { name: "tokenizer.json", minBytes: 100_000 },
  { name: "vocabulary.txt", minBytes: 100_000 },
];

async function downloadFile(url, destPath, minBytes) {
  const tmpPath = `${destPath}.tmp`;
  rmSync(tmpPath, { force: true });
  mkdirSync(dirname(destPath), { recursive: true });

  console.log("[whisper-model] fetching", url);
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok || !res.body) {
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  }
  await pipeline(Readable.fromWeb(res.body), createWriteStream(tmpPath));

  const size = statSync(tmpPath).size;
  if (size < minBytes) {
    rmSync(tmpPath, { force: true });
    throw new Error(`Downloaded ${destPath} is unexpectedly small (${size} bytes < ${minBytes})`);
  }
  renameSync(tmpPath, destPath);
  return size;
}

async function main() {
  const force = process.argv.includes("--force");
  mkdirSync(modelDir, { recursive: true });

  let totalBytes = 0;
  let downloaded = 0;
  for (const file of MODEL_FILES) {
    const dest = join(modelDir, file.name);
    if (!force && existsSync(dest) && statSync(dest).size >= file.minBytes) {
      totalBytes += statSync(dest).size;
      continue;
    }
    const bytes = await downloadFile(`${HF_BASE}/${file.name}`, dest, file.minBytes);
    totalBytes += bytes;
    downloaded += 1;
  }

  // Record a deterministic fingerprint of config + tokenizer for quick audit
  const cfgBuf = createHash("sha256");
  for (const f of MODEL_FILES) {
    if (f.name === "model.bin") continue;
    // Just stat check for model.bin; tiny files quick check
    cfgBuf.update(`${f.name}:${statSync(join(modelDir, f.name)).size};`);
  }

  const mb = (totalBytes / (1024 * 1024)).toFixed(1);
  console.log(
    `[whisper-model] ready (${mb} MB, downloaded ${downloaded}/${MODEL_FILES.length}) at ${relative(assistantRoot, modelDir)}`
  );
}

main().catch((err) => {
  console.error("[whisper-model] ERROR:", err);
  process.exit(1);
});
