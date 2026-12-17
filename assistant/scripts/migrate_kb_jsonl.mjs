#!/usr/bin/env node
/**
 * Deprecated alias — use kb_sync.mjs / `npm run kb:sync`.
 * Kept so old docs/scripts that call migrate_kb_jsonl.mjs still work.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const r = spawnSync(process.execPath, [path.join(here, "kb_sync.mjs"), ...process.argv.slice(2)], {
  stdio: "inherit",
});
process.exit(r.status ?? 1);
