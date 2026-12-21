/**
 * Build a self-contained Windows CPython 3.12 runtime under:
 *   src-tauri/resources/python-runtime/
 *
 * Downloads a pinned python-build-standalone archive, verifies SHA256, extracts
 * into resources/python-runtime, installs python-rag/requirements.txt +
 * faster-whisper, prunes test directories and __pycache__, and verifies imports.
 *
 * Run: node scripts/build-python-runtime.mjs [--force]
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const assistantRoot = join(here, "..");
const pythonRagDir = join(assistantRoot, "python-rag");
const requirementsPath = join(pythonRagDir, "requirements.txt");
const runtimeDir = join(assistantRoot, "src-tauri", "resources", "python-runtime");
const cacheDir = join(assistantRoot, ".cache", "python-build-standalone");
const stampPath = join(runtimeDir, ".runtime-stamp.json");

// Pinned CPython 3.12.16+20261215 x86_64-pc-windows-msvc build
const PYTHON_RELEASE = {
  version: "3.12.16+20261215",
  triple: "x86_64-pc-windows-msvc",
  filename: "cpython-3.12.16+20261215-x86_64-pc-windows-msvc-install_only_stripped.tar.gz",
  url: "https://github.com/astral-sh/python-build-standalone/releases/download/20261215/cpython-3.12.16%2B20261215-x86_64-pc-windows-msvc-install_only_stripped.tar.gz",
  sha256: "51ce1061f62891598a63d3adefd55d4e6381ac82f2d2dbc7fe352511789831da",
};

const FASTER_WHISPER_PKG = "faster-whisper==1.2.1";
const PRUNE_DIRS = new Set(["__pycache__", "tests", "test", "idle_test", ".pytest_cache"]);

function sha256File(filePath) {
  const hash = createHash("sha256");
  hash.update(readFileSync(filePath));
  return hash.digest("hex");
}

function sha256Text(text) {
  return createHash("sha256").update(text).digest("hex");
}

async function downloadWithSha256(url, destPath, expectedSha256) {
  if (existsSync(destPath)) {
    const existing = sha256File(destPath);
    if (existing === expectedSha256) {
      console.log("[python-runtime] using cached archive (SHA256 verified)");
      return;
    }
    rmSync(destPath, { force: true });
  }

  mkdirSync(dirname(destPath), { recursive: true });
  const tmpPath = `${destPath}.tmp`;
  rmSync(tmpPath, { force: true });

  console.log("[python-runtime] downloading", url);
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok || !res.body) {
    throw new Error(`Download failed (${res.status} ${res.statusText}) for ${url}`);
  }
  await pipeline(Readable.fromWeb(res.body), createWriteStream(tmpPath));

  const actual = sha256File(tmpPath);
  if (actual !== expectedSha256) {
    rmSync(tmpPath, { force: true });
    throw new Error(
      `SHA256 mismatch for ${PYTHON_RELEASE.filename}: expected ${expectedSha256}, got ${actual}`
    );
  }
  renameSync(tmpPath, destPath);
  console.log("[python-runtime] SHA256 verified:", actual);
}

function runPy(pythonExe, args, opts = {}) {
  return execFileSync(pythonExe, args, {
    stdio: opts.capture ? ["ignore", "pipe", "pipe"] : "inherit",
    encoding: "utf8",
  });
}

function pruneTree(dir) {
  let removedDirs = 0;
  let removedFiles = 0;
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, ent.name);
    if (ent.isDirectory()) {
      if (PRUNE_DIRS.has(ent.name)) {
        rmSync(full, { recursive: true, force: true });
        removedDirs += 1;
        continue;
      }
      const sub = pruneTree(full);
      removedDirs += sub.removedDirs;
      removedFiles += sub.removedFiles;
    } else if (/\.py[co]$/i.test(ent.name)) {
      rmSync(full, { force: true });
      removedFiles += 1;
    }
  }
  return { removedDirs, removedFiles };
}

function dirSizeBytes(dir) {
  let total = 0;
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, ent.name);
    if (ent.isDirectory()) total += dirSizeBytes(full);
    else total += statSync(full).size;
  }
  return total;
}

function verifyImports(pythonExe) {
  const out = runPy(
    pythonExe,
    [
      "-c",
      [
        "import fastapi, uvicorn, pydantic, httpx, numpy, faster_whisper, ctranslate2",
        "print('OK', fastapi.__version__, faster_whisper.__version__, ctranslate2.__version__)",
      ].join("; "),
    ],
    { capture: true }
  );
  return (out || "").trim();
}

async function main() {
  if (process.platform !== "win32") {
    console.warn("[python-runtime] skipping: Windows standalone runtime only applies on win32");
    return;
  }

  const force = process.argv.includes("--force");
  if (!existsSync(requirementsPath)) {
    throw new Error(`Missing requirements.txt at ${requirementsPath}`);
  }

  const reqSha = sha256Text(readFileSync(requirementsPath, "utf8"));
  const expectedStamp = JSON.stringify({
    version: PYTHON_RELEASE.version,
    archiveSha256: PYTHON_RELEASE.sha256,
    requirementsSha256: reqSha,
    fasterWhisper: FASTER_WHISPER_PKG,
  });

  const targetPython = join(runtimeDir, "python.exe");
  if (!force && existsSync(targetPython) && existsSync(stampPath)) {
    if (readFileSync(stampPath, "utf8") === expectedStamp) {
      try {
        const verified = verifyImports(targetPython);
        console.log("[python-runtime] up to date:", verified);
        return;
      } catch {
        console.log("[python-runtime] existing runtime failed verify, rebuilding...");
      }
    }
  }

  const archivePath = join(cacheDir, PYTHON_RELEASE.filename);
  await downloadWithSha256(PYTHON_RELEASE.url, archivePath, PYTHON_RELEASE.sha256);

  rmSync(runtimeDir, { recursive: true, force: true });
  mkdirSync(runtimeDir, { recursive: true });

  console.log("[python-runtime] extracting archive...");
  execFileSync("tar", ["-xzf", archivePath, "--strip-components=1", "-C", runtimeDir], {
    stdio: "inherit",
  });

  if (!existsSync(targetPython)) {
    throw new Error(`Unexpected archive layout in ${runtimeDir}: missing python.exe`);
  }

  try {
    runPy(targetPython, ["-m", "pip", "--version"], { capture: true });
  } catch {
    console.log("[python-runtime] bootstrapping pip via ensurepip...");
    runPy(targetPython, ["-m", "ensurepip", "--upgrade"]);
  }

  console.log("[python-runtime] installing requirements.txt +", FASTER_WHISPER_PKG);
  runPy(targetPython, [
    "-m",
    "pip",
    "install",
    "--no-cache-dir",
    "--no-compile",
    "-r",
    requirementsPath,
  ]);
  runPy(targetPython, [
    "-m",
    "pip",
    "install",
    "--no-cache-dir",
    "--no-compile",
    FASTER_WHISPER_PKG,
  ]);

  const pruned = pruneTree(runtimeDir);
  console.log(
    `[python-runtime] pruned ${pruned.removedDirs} dirs (tests/__pycache__), ${pruned.removedFiles} .pyc/.pyo files`
  );

  const verified = verifyImports(targetPython);
  writeFileSync(stampPath, expectedStamp, "utf8");

  const mb = (dirSizeBytes(runtimeDir) / (1024 * 1024)).toFixed(1);
  console.log(`[python-runtime] ready (${mb} MB) at ${relative(assistantRoot, runtimeDir)}: ${verified}`);
}

main().catch((err) => {
  console.error("[python-runtime] ERROR:", err);
  process.exit(1);
});
