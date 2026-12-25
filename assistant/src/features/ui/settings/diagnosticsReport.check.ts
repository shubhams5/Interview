import assert from "node:assert/strict";
import { defaults } from "../../settings/storage.ts";
import { buildRedactedDiagnosticsReport } from "./diagnosticsReport.ts";

const reportText = buildRedactedDiagnosticsReport({
  appVersion: "0.1.0",
  buildCommit: "55cd913",
  backendVersion: "0.3.0",
  runtime: "desktop",
  audioPrepState: "ready",
  sttLabel: "Local Whisper",
  sttReady: true,
  keysConfigured: { groq: true, gemini: false, openrouter: true },
  settings: {
    ...defaults,
    sttInitialPrompt: "SECRET_TRANSCRIPT_HINT",
    sttHotwords: "SECRET_HOTWORD",
    groqModel: "openai/gpt-oss-20b",
  },
  pipelineMarks: "app_start=0ms",
  sttTimings: "samples=3 p50=120ms gsk_supersecretkey12345",
  questionLatencies: "ttft_p50=410ms",
});

assert.equal(reportText.includes("SECRET_TRANSCRIPT_HINT"), false);
assert.equal(reportText.includes("SECRET_HOTWORD"), false);
assert.equal(reportText.includes("gsk_supersecretkey12345"), false);
assert.equal(reportText.includes("[redacted]"), true);

const parsed = JSON.parse(reportText);
assert.equal(parsed.versions.app, "0.1.0");
assert.equal(parsed.versions.commit, "55cd913");
assert.equal(parsed.versions.backend, "0.3.0");
assert.equal(parsed.statuses.keysConfigured.groq, true);
assert.equal(parsed.statuses.keysConfigured.gemini, false);
assert.equal(parsed.settings.groqModel, "openai/gpt-oss-20b");
assert.equal("sttInitialPrompt" in parsed.settings, false);
assert.equal("sttHotwords" in parsed.settings, false);

console.log("diagnosticsReport.check.ts OK");
