import test from "node:test";
import assert from "node:assert/strict";
import { getScopedQuestionPool } from "../js/filtering.js";
import { buildSearchIndex, searchRecords } from "../js/search.js";
import { toQuestionAnswer } from "../js/utils.js";

const DATA = [
  { id: "1", topic: "A", category: "a1", question: "What is closure", answer: "scope" },
  { id: "2", topic: "A", category: "a1", question: "What is hoisting", answer: "scope" },
  { id: "3", topic: "A", category: "a2", question: "What is event loop", answer: "queue" },
  { id: "4", topic: "B", category: "b1", question: "What is index", answer: "db scope" },
];
const ids = (records) => records.map((r) => r.id);

test("topic only", () => assert.deepEqual(ids(getScopedQuestionPool(DATA, "A", "")), ["1", "2", "3"]));
test("topic + category", () => assert.deepEqual(ids(getScopedQuestionPool(DATA, "A", "a2")), ["3"]));
test("category from another topic -> empty", () => assert.deepEqual(getScopedQuestionPool(DATA, "B", "a1"), []));
test("no topic or bad data -> empty", () => {
  assert.deepEqual(getScopedQuestionPool(DATA, "", ""), []);
  assert.deepEqual(getScopedQuestionPool(null, "A", ""), []);
});

test("search is global (ignores topic/category)", () => {
  const index = buildSearchIndex(DATA, toQuestionAnswer);
  assert.deepEqual(ids(searchRecords(index, "scope").records).sort(), ["1", "2", "4"]);
});
