import assert from "node:assert/strict";
import { defaults } from "../../settings/storage.ts";
import {
  getDirtySettingsTabs,
  matchWindowPreset,
  validateSettings,
} from "./settingsValidation.ts";

// Presets
assert.equal(matchWindowPreset({ windowWidth: 640, windowHeight: 240, topOffset: 40 }), "compact");
assert.equal(matchWindowPreset({ windowWidth: 960, windowHeight: 320, topOffset: 48 }), "wide");
assert.equal(matchWindowPreset({ windowWidth: 680, windowHeight: 520, topOffset: 36 }), "tall");
assert.equal(matchWindowPreset({ windowWidth: 777, windowHeight: 333, topOffset: 10 }), null);

// Validation
assert.deepEqual(validateSettings(defaults, null, null, {}), {});
const bad = { ...defaults, fontSizePx: 99, lineHeight: 0.5, windowWidth: 100 };
const errs = validateSettings(bad, null, null, {
  groq: { first_token_timeout_s: 20, total_timeout_s: 10 },
});
assert.ok(errs.fontSizePx);
assert.ok(errs.lineHeight);
assert.ok(errs.windowWidth);
assert.ok(errs["to.groq.total"]);

// Dirty tab tracking
const baseArgs = {
  live: defaults,
  draft: defaults,
  backendSttLive: null,
  backendSttDraft: null,
  backendRetLive: null,
  backendRetDraft: null,
  backendToLive: {},
  backendToDraft: {},
};
assert.equal(getDirtySettingsTabs(baseArgs).size, 0);
assert.deepEqual(
  Array.from(getDirtySettingsTabs({ ...baseArgs, draft: { ...defaults, answerFont: "monospace" } })),
  ["general"]
);
assert.deepEqual(
  Array.from(getDirtySettingsTabs({ ...baseArgs, draft: { ...defaults, pauseMs: 900 } })),
  ["audio"]
);
assert.deepEqual(
  Array.from(getDirtySettingsTabs({ ...baseArgs, draft: { ...defaults, groqModel: "other" } })),
  ["ai"]
);
assert.deepEqual(
  Array.from(getDirtySettingsTabs({ ...baseArgs, draft: { ...defaults, showLatencySummary: true } })),
  ["diagnostics"]
);

console.log("settingsValidation.check.ts OK");
