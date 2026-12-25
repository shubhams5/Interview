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
assert.equal(defaults.incompletePauseMs, 2500);
assert.equal(loadSettings().incompletePauseMs, 2500);
assert.equal(defaults.answerLengthMode, "auto");
assert.equal(loadSettings().answerLengthMode, "auto");
assert.equal(defaults.answerFont, "proportional");
values.set(
  "interview-assistant:overlay",
  JSON.stringify({ answerFont: "monospace" })
);
assert.equal(loadSettings().answerFont, "monospace");
values.set(
  "interview-assistant:overlay",
  JSON.stringify({ answerFont: "comic-sans" })
);
assert.equal(loadSettings().answerFont, "proportional");
assert.equal(defaults.showShortcutBar, true);
assert.equal(loadSettings().showShortcutBar, true);
values.set(
  "interview-assistant:overlay",
  JSON.stringify({ showShortcutBar: false })
);
assert.equal(loadSettings().showShortcutBar, false);
values.set(
  "interview-assistant:overlay",
  JSON.stringify({ showShortcutBar: "yes" })
);
assert.equal(loadSettings().showShortcutBar, true);
assert.equal(defaults.persistHistory, false);
assert.equal(loadSettings().persistHistory, false);
values.set(
  "interview-assistant:overlay",
  JSON.stringify({ persistHistory: true })
);
assert.equal(loadSettings().persistHistory, true);
values.set(
  "interview-assistant:overlay",
  JSON.stringify({ persistHistory: "yes" })
);
assert.equal(loadSettings().persistHistory, false);
assert.equal(defaults.groqModel, "openai/gpt-oss-20b");
assert.equal(defaults.onboardingCompleted, false);
values.set(
  "interview-assistant:overlay",
  JSON.stringify({ onboardingCompleted: true })
);
assert.equal(loadSettings().onboardingCompleted, true);
values.set(
  "interview-assistant:overlay",
  JSON.stringify({
    answerMaxHeightPx: 220,
    fastPathThreshold: 99,
    hybridCacheThreshold: 0.9,
  })
);
const cleaned = loadSettings() as unknown as Record<string, unknown>;
assert.equal("answerMaxHeightPx" in cleaned, false);
assert.equal("fastPathThreshold" in cleaned, false);
assert.equal("hybridCacheThreshold" in cleaned, false);
console.log("settings storage migration: ok");
