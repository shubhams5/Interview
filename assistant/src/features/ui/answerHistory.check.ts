import assert from "node:assert/strict";
import {
  appendHistory,
  clearHistoryStorage,
  HISTORY_LIMIT,
  HISTORY_STORAGE_KEY,
  loadHistory,
  syncHistoryPersistence,
  type AnswerHistoryEntry,
  type StorageLike,
} from "./answerHistory.ts";
import { markdownToPlainText } from "./markdownBlocks.ts";

function makeStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
    removeItem: (k) => {
      data.delete(k);
    },
  };
}

// 1. Size limit (keeps 20 newest, evicts oldest)
let items: AnswerHistoryEntry[] = [];
for (let i = 1; i <= 25; i += 1) {
  items = appendHistory(items, {
    id: `h-${i}`,
    question: `Question ${i}?`,
    answer: `Answer ${i}.`,
    createdAt: 1000 + i,
  });
}
assert.equal(items.length, HISTORY_LIMIT);
assert.equal(items[0].id, "h-25");
assert.equal(items[HISTORY_LIMIT - 1].id, "h-6");

// Consecutive duplicate is ignored
const deduped = appendHistory(items, {
  id: "h-dup",
  question: "Question 25?",
  answer: "Answer 25.",
  createdAt: 2000,
});
assert.equal(deduped.length, HISTORY_LIMIT);
assert.equal(deduped[0].id, "h-25");

// 2. Persistence OFF: never writes, never loads, removes prior data
const store = makeStorage();
syncHistoryPersistence(items, false, store);
assert.equal(store.data.has(HISTORY_STORAGE_KEY), false);

store.setItem(HISTORY_STORAGE_KEY, JSON.stringify([{ id: "old", question: "Q?", answer: "A.", createdAt: 1 }]));
assert.deepEqual(loadHistory(false, store), []);
syncHistoryPersistence(items, false, store);
assert.equal(store.data.has(HISTORY_STORAGE_KEY), false);

// 3. Persistence ON: round-trips and strips unexpected secret-like fields
const polluted = {
  id: "s-1",
  question: "What is CORS?",
  answer: "Cross-origin resource sharing.",
  apiKey: "sk-should-never-be-saved",
  token: "tok-should-never-be-saved",
  createdAt: 5000,
} as unknown as AnswerHistoryEntry;
syncHistoryPersistence([polluted], true, store);
const rawSaved = store.getItem(HISTORY_STORAGE_KEY) || "";
assert.equal(rawSaved.includes("sk-should-never-be-saved"), false);
assert.equal(rawSaved.includes("tok-should-never-be-saved"), false);
const reloaded = loadHistory(true, store);
assert.equal(reloaded.length, 1);
assert.equal(reloaded[0].question, "What is CORS?");
assert.equal("apiKey" in (reloaded[0] as unknown as Record<string, unknown>), false);

// 4. Clear behavior removes persisted storage
clearHistoryStorage(store);
assert.equal(store.data.has(HISTORY_STORAGE_KEY), false);
assert.deepEqual(loadHistory(true, store), []);

// 5. Plain-text conversion for Copy answer
const plain = markdownToPlainText("## Title\n\nUse **bold** and `code`.\n\n- One\n- Two\n\n```js\nconst x = 1;\n```");
assert.equal(plain, "Title\n\nUse bold and code.\n\n- One\n- Two\n\nconst x = 1;");

console.log("answerHistory.check.ts OK");
