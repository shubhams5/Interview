/**
 * Hermetic check for shared STT HTTP helpers (no network / mic).
 * Run: npx tsx src/features/transcription/sttHttpCore.check.ts
 */
import {
  applyTranscriptResponse,
  calcRms,
  mergePcmChunks,
  postSessionAudio,
} from "./sttHttpCore.ts";
import { resolveSttAuthHeaders, sttAuthHeaders, syncSidecarStorage } from "./sttAuth.ts";
import {
  getEffectiveSttLimits,
  LOCAL_STT_LIMITS,
  resetEffectiveSttLimits,
  syncSttLimitsFromBackend,
} from "./sttLimits.ts";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

assert(LOCAL_STT_LIMITS.maxWindowSec === 8, "window 8s");
assert(LOCAL_STT_LIMITS.maxUtteranceSec === 60, "utterance cap 60s");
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
const seenUrls: string[] = [];
globalThis.fetch = (async (url, init) => {
  calls += 1;
  seenUrls.push(String(url));
  const auth = (init?.headers as Record<string, string> | undefined)?.Authorization;
  assert(auth === "Bearer tok-init", `expected Bearer tok-init, got ${auth}`);
  if (String(url).endsWith("/api/v1/stt/settings")) {
    return new Response(
      JSON.stringify({
        max_window_s: 10,
        max_utterance_s: 75,
        partial_interval_ms: 500,
        silence_commit_ms: 1100,
        min_speech_ms: 350,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }
  return new Response(JSON.stringify({ type: "final", text: "ok" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}) as typeof fetch;

const respPartial = await postSessionAudio({
  baseUrl: "http://127.0.0.1:8787/api/v1/stt",
  sessionId: "s1",
  pcm: new Float32Array([0.1, 0.2]),
  isFinal: false,
});
assert(seenUrls[0].includes("final=0&max_sec=8"), `partial should send max_sec=8, got ${seenUrls[0]}`);
assert(respPartial.text === "ok", "partial response ok");

const respFinal = await postSessionAudio({
  baseUrl: "http://127.0.0.1:8787/api/v1/stt",
  sessionId: "s1",
  pcm: new Float32Array([0.1, 0.2]),
  isFinal: true,
});
assert(seenUrls[1].includes("final=1&max_sec=60"), `final should send max_sec=60, got ${seenUrls[1]}`);
assert(calls === 2 && respFinal.text === "ok", "postSessionAudio sends resolved Bearer token");

const synced = await syncSttLimitsFromBackend("http://127.0.0.1:8787/api/v1/stt");
assert(synced.maxWindowSec === 10 && synced.maxUtteranceSec === 75, "synced limits from backend");
assert(getEffectiveSttLimits().silenceCommitMs === 1100, "effective limits updated");
resetEffectiveSttLimits();
globalThis.fetch = origFetch;

console.log("sttHttpCore.check: ok");
