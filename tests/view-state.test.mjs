import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const { loadViewState, saveViewState, clearViewState } = await import("../js/storage.js");
const { resolveViewState } = await import("../js/filtering.js");
const { STORAGE_KEY } = await import("../js/constants.js");

const DATA = [
  { topic: "A", category: "a1" },
  { topic: "A", category: "a2" },
  { topic: "B", category: "b1" },
];
const DEFAULTS = {
  selectedStack: "A",
  selectedCategory: "",
  searchQuery: "",
  categoriesExpanded: true,
};

beforeEach(() => store.clear());

test("save then load round-trips all fields", () => {
  const s = { selectedStack: "B", selectedCategory: "b1", searchQuery: "x", categoriesExpanded: false };
  saveViewState(s);
  assert.deepEqual(loadViewState(), s);
});

test("load: missing -> null", () => assert.equal(loadViewState(), null));

test("load: corrupted JSON / wrong shapes -> null", () => {
  for (const raw of ["{nope", "null", "[]", '"str"', "42", '{"selectedStack":5}', "{}"]) {
    store.set(STORAGE_KEY, raw);
    assert.equal(loadViewState(), null, raw);
  }
});

test("load: old saved object gets defaults, wrong types defaulted, removed fields dropped", () => {
  store.set(STORAGE_KEY, JSON.stringify({ selectedStack: "B", selectedCategory: "b1", searchQuery: "q" }));
  assert.deepEqual(loadViewState(), { selectedStack: "B", selectedCategory: "b1", searchQuery: "q", categoriesExpanded: true });
  store.set(STORAGE_KEY, JSON.stringify({ selectedStack: "B", selectedCategory: 1, searchQuery: null, categoriesExpanded: 0, favoritesOnly: true, revisionStatus: "learning", difficulty: "Hard", sortMode: "difficulty" }));
  assert.deepEqual(loadViewState(), { selectedStack: "B", selectedCategory: "", searchQuery: "", categoriesExpanded: true });
});

test("clearViewState removes saved state", () => {
  saveViewState(DEFAULTS);
  clearViewState();
  assert.equal(loadViewState(), null);
});

test("resolve: null saved -> defaults", () => assert.deepEqual(resolveViewState(null, DATA, "A"), DEFAULTS));

test("resolve: valid state applied", () => {
  const s = { selectedStack: "A", selectedCategory: "a2", searchQuery: "hook", categoriesExpanded: false };
  assert.deepEqual(resolveViewState(s, DATA, "Z"), s);
});

test("resolve: stale category -> topic, no category, rest kept", () => {
  const s = { selectedStack: "B", selectedCategory: "gone", searchQuery: "q", categoriesExpanded: false };
  assert.deepEqual(resolveViewState(s, DATA, "A"), { ...s, selectedCategory: "" });
});

test("resolve: category from another topic is stale", () => {
  const s = { ...DEFAULTS, selectedStack: "B", selectedCategory: "a1" };
  assert.equal(resolveViewState(s, DATA, "A").selectedCategory, "");
});

test("resolve: stale topic -> default stack, no category", () => {
  const s = { selectedStack: "gone", selectedCategory: "a1", searchQuery: "q", categoriesExpanded: true };
  const r = resolveViewState(s, DATA, "A");
  assert.equal(r.selectedStack, "A");
  assert.equal(r.selectedCategory, "");
  assert.equal(r.searchQuery, "q");
});
