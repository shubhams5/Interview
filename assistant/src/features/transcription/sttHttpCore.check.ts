/**
 * Hermetic check for shared STT HTTP helpers (no network / mic).
 * Run: npx tsx src/features/transcription/sttHttpCore.check.ts
 */
import {
  applyTranscriptResponse,
  calcRms,
  mergePcmChunks,
} from "./sttHttpCore";
import { LOCAL_STT_LIMITS } from "./sttLimits";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

assert(LOCAL_STT_LIMITS.maxBufferSec === 8, "window 8s");
assert(LOCAL_STT_LIMITS.chunkMs === 1000, "partial interval 1000ms");

const a = new Float32Array([1, 2]);
const b = new Float32Array([3]);
const m = mergePcmChunks([a, b]);
assert(m.length === 3 && m[0] === 1 && m[2] === 3, "merge");

assert(calcRms(new Float32Array([0, 0, 0])) === 0, "rms silence");

const skip = applyTranscriptResponse(
  { skipped: true, text: "", type: "partial" },
  false,
  "prev",
  "live"
);
assert(skip.kind === "skipped", "skip");
assert(skip.pendingPartial === "live", "skip keeps pending");

const partial = applyTranscriptResponse(
  { type: "partial", text: " what is x " },
  false,
  "",
  ""
);
assert(partial.kind === "partial" && partial.pendingPartial === "what is x", "partial");

const fin = applyTranscriptResponse(
  { type: "final", text: "what is x" },
  true,
  "",
  "what is x"
);
assert(fin.kind === "final" && fin.utterance === "what is x", "final");

const emptyFinal = applyTranscriptResponse({ type: "final", text: "" }, true, "x", "y");
assert(emptyFinal.pendingPartial === "", "final clears pending");

console.log("sttHttpCore.check: ok");
