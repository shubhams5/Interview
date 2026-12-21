/**
 * Shared STT HTTP flush / finalize helpers for mic + system capture paths.
 * Latest-wins partials: never queue; finals wait then run.
 */

import { recordSttTiming } from "./timings";
import { getEffectiveSttLimits } from "./sttLimits";
import { resolveSttAuthHeaders } from "./sttAuth";

export interface SttAudioResponse {
  type?: string;
  text?: string;
  infer_ms?: number;
  skipped?: boolean;
}

export interface TranscriptApplyResult {
  kind: "empty" | "partial" | "final" | "skipped";
  text: string;
  utterance?: string;
  lastCommitted: string;
  pendingPartial: string;
}

export function mergePcmChunks(chunks: Float32Array[]): Float32Array {
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const merged = new Float32Array(total);
  let off = 0;
  for (const c of chunks) {
    merged.set(c, off);
    off += c.length;
  }
  return merged;
}

export function calcRms(samples: Float32Array): number {
  if (!samples.length) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i];
  return Math.sqrt(sum / samples.length);
}

export function applyTranscriptResponse(
  data: SttAudioResponse,
  isFinal: boolean,
  lastCommitted: string,
  pendingPartial: string
): TranscriptApplyResult {
  if (data.skipped) {
    return {
      kind: "skipped",
      text: "",
      lastCommitted,
      pendingPartial,
    };
  }
  const text = (data.text || "").trim();
  if (!text) {
    return {
      kind: "empty",
      text: "",
      lastCommitted,
      pendingPartial: isFinal ? "" : pendingPartial,
    };
  }
  if (data.type === "partial" || (!isFinal && data.type !== "final")) {
    return {
      kind: "partial",
      text,
      lastCommitted,
      pendingPartial: text,
    };
  }
  let utterance = text;
  if (lastCommitted && text.startsWith(lastCommitted)) {
    utterance = text.slice(lastCommitted.length).trim();
  }
  if (!utterance) utterance = text;
  if (utterance === lastCommitted) {
    return {
      kind: "empty",
      text,
      lastCommitted,
      pendingPartial: "",
    };
  }
  return {
    kind: "final",
    text,
    utterance,
    lastCommitted: text,
    pendingPartial: "",
  };
}

export async function postSessionAudio(opts: {
  baseUrl: string;
  sessionId: string;
  pcm: Float32Array;
  isFinal: boolean;
  maxBufferSec?: number;
  extraHeaders?: Record<string, string>;
  timingLabel?: string;
}): Promise<SttAudioResponse> {
  const limits = getEffectiveSttLimits();
  const maxSec =
    opts.maxBufferSec ??
    (opts.isFinal ? limits.maxUtteranceSec : limits.maxWindowSec);
  const copy = new ArrayBuffer(opts.pcm.byteLength);
  new Uint8Array(copy).set(
    new Uint8Array(opts.pcm.buffer, opts.pcm.byteOffset, opts.pcm.byteLength)
  );
  const body = new Blob([copy], { type: "application/octet-stream" });
  const url = `${opts.baseUrl}/session/${opts.sessionId}/audio?final=${opts.isFinal ? "1" : "0"}&max_sec=${maxSec}`;
  const t0 = performance.now();
  const postOnce = async (forceRefresh: boolean) => {
    const auth = await resolveSttAuthHeaders({ forceRefresh });
    return fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "X-Sample-Rate": String(limits.sampleRate),
        ...auth,
        ...(opts.extraHeaders || {}),
      },
      body,
      signal: AbortSignal.timeout(30_000),
    });
  };

  let res = await postOnce(false);
  if (res.status === 401) {
    res = await postOnce(true);
  }
  const httpMs = performance.now() - t0;
  if (opts.timingLabel) {
    recordSttTiming(opts.timingLabel, httpMs);
  }
  if (!res.ok) {
    throw new Error(`STT ${res.status}: ${(await res.text()).slice(0, 160)}`);
  }
  return (await res.json()) as SttAudioResponse;
}

export async function endSttSession(baseUrl: string, sessionId: string): Promise<void> {
  if (!sessionId) return;
  const headers = await resolveSttAuthHeaders();
  void fetch(`${baseUrl}/session/${sessionId}/end`, {
    method: "POST",
    headers,
  }).catch(() => undefined);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => window.setTimeout(r, ms));
}
