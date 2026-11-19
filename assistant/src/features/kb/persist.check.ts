/**
 * Persist facade self-check (Node — memory backend).
 * Run: npx tsx src/features/kb/persist.check.ts
 */
import { preferredBackend, saveDurableKb, loadDurableKb } from "./persist";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

assert(preferredBackend() === "memory" || preferredBackend() === "indexeddb", "backend known");

// Node has no IDB / Tauri → memory path via saveDurableKb
{
  const meta = await saveDurableKb(
    [
      {
        id: "t1",
        question: "Q?",
        answer: "A",
        topic: "Test",
        version: 3,
        status: "active",
      },
    ],
    { bundledSeeded: true, importHistory: [] },
    { allowShrink: true }
  );
  assert(meta.recordCount === 1, "saved count");
  assert(meta.storageBackend === "memory" || meta.storageBackend === "indexeddb", "backend set");
}

{
  const loaded = await loadDurableKb();
  // In Node: empty durable
  assert(loaded.backend === "memory" || loaded.backend === "indexeddb", "load backend");
}

console.log("persist.check: ok");
