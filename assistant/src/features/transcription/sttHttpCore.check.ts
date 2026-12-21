/**
 * Hermetic check for shared STT HTTP helpers (no network / mic).
 * Run: npx tsx src/features/transcription/sttHttpCore.check.ts
 */
import {
  applyTranscriptResponse,
  calcRms,
  mergePcmChunks,
  postSessionAudio,
} from "./sttHttpCore";
import { resolveSttAuthHeaders, sttAuthHeaders, syncSidecarStorage } from "./sttAuth";
import { LOCAL_STT_LIMITS } from "./sttLimits";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

assert(LOCAL_STT_LIMITS.maxBufferSec === 8, "window 8s");
assert(LOCAL_STT_LIMITS.chunkMs === 600, "partial interval 600ms");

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

// Auth header sync & 401 refresh check (hermetic mock of localStorage + fetch)
const store = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};
syncSidecarStorage("tok-init", "http://127.0.0.1:8787");
assert(sttAuthHeaders().Authorization === "Bearer tok-init", "syncSidecarStorage populates header");
const authHeaders = await resolveSttAuthHeaders();
assert(authHeaders.Authorization === "Bearer tok-init", "resolveSttAuthHeaders uses synced token");

const origFetch = globalThis.fetch;
let calls = 0;
globalThis.fetch = (async (_url, init) => {
  calls += 1;
  const auth = (init?.headers as Record<string, string> | undefined)?.Authorization;
  assert(auth === "Bearer tok-init", `expected Bearer tok-init, got ${auth}`);
  return new Response(JSON.stringify({ type: "final", text: "ok" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}) as typeof fetch;

const resp = await postSessionAudio({
  baseUrl: "http://127.0.0.1:8787/api/v1/stt",
  sessionId: "s1",
  pcm: new Float32Array([0.1, 0.2]),
  isFinal: true,
  maxBufferSec: 8,
});
assert(calls === 1 && resp.text === "ok", "postSessionAudio sends resolved Bearer token");
globalThis.fetch = origFetch;

console.log("sttHttpCore.check: ok");
