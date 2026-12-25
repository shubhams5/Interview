import assert from "node:assert/strict";
import {
  computeOverviewCounts,
  detectKbSyncMismatch,
  type BackendKbSummary,
  type BrowserKbSummary,
} from "./overviewStats.ts";

const browser: BrowserKbSummary = {
  total: 1355,
  active: 1355,
  disabled: 0,
  bundled: 1355,
  imported: 0,
  topicsCount: 18,
};

const backend: BackendKbSummary = {
  total: 1750,
  active: 1750,
  disabled: 0,
  bundled: 1500,
  imported: 250,
  topics: 20,
  fts_docs: 1750,
  embedding_docs: 0,
};

// 1. Single source of truth prefers backend when available
const withBackend = computeOverviewCounts(browser, backend);
assert.equal(withBackend.source, "backend");
assert.equal(withBackend.active, 1750);
assert.equal(withBackend.topics, 20);
assert.equal(withBackend.ftsDocs, 1750);
assert.equal(withBackend.embeddingDocs, 0);
assert.equal(withBackend.embeddingsOff, true);
assert.equal(withBackend.headerSummary, "1,750 active · 1,750 total · 20 topics");

// 2. Falls back cleanly to browser store when backend is offline
const offline = computeOverviewCounts(browser, null);
assert.equal(offline.source, "browser");
assert.equal(offline.active, 1355);
assert.equal(offline.topics, 18);
assert.equal(offline.embeddingsOff, false);
assert.equal(offline.headerSummary, "1,355 active · 1,355 total · 18 topics");

// 3. Detects out-of-sync counts with clear message
const mismatch = detectKbSyncMismatch(browser, backend);
assert.ok(mismatch);
assert.match(mismatch.message, /1,355/);
assert.match(mismatch.message, /1,750/);
assert.match(mismatch.message, /backend database for answers/i);

// 4. Returns null when counts match or backend is offline
assert.equal(detectKbSyncMismatch(browser, null), null);
assert.equal(
  detectKbSyncMismatch(
    { ...browser, total: 1750, active: 1750 },
    backend
  ),
  null
);

console.log("overviewStats.check.ts OK");
