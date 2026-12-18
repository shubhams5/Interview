import assert from "node:assert/strict";
import { defaults, loadSettings } from "./storage";

const values = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  },
});

values.set(
  "interview-assistant:overlay",
  JSON.stringify({ geminiModel: "gemini-2.0-flash" })
);
assert.equal(loadSettings().geminiModel, defaults.geminiModel);

values.set(
  "interview-assistant:overlay",
  JSON.stringify({ geminiModel: "custom-model" })
);
assert.equal(loadSettings().geminiModel, "custom-model");
assert.equal(defaults.ghostMode, true);
assert.equal(loadSettings().ghostMode, true);
console.log("settings storage migration: ok");
