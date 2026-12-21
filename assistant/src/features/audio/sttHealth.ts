/** Cached STT health / model readiness — avoid repeated /health on every Start Mic. */

import { mark } from "../metrics/pipelineMarks";
import { applyBackendSttLimits, type BackendSttLimitsPayload } from "../transcription/sttLimits";
import { recordSttTiming } from "../transcription/timings";

export interface SttHealthInfo {
  ok: boolean;
  modelLoaded: boolean;
  model?: string;
  device?: string;
  checkedAt: number;
  detail: string;
}

const CACHE_MS = 30_000;
let cache: SttHealthInfo | null = null;
let inflight: Promise<SttHealthInfo> | null = null;

export function getCachedSttHealth(): SttHealthInfo | null {
  if (!cache) return null;
  if (performance.now() - cache.checkedAt > CACHE_MS) return null;
  return cache;
}

export function invalidateSttHealth(): void {
  cache = null;
}

export async function checkSttHealth(
  baseUrl: string,
  opts: { force?: boolean; warmup?: boolean } = {}
): Promise<SttHealthInfo> {
  const url = baseUrl.replace(/\/$/, "");
  if (!opts.force) {
    const hit = getCachedSttHealth();
    if (hit) return hit;
  }
  if (inflight) return inflight;

  inflight = (async () => {
    mark("stt_health_check_started");
    const t0 = performance.now();
    try {
      const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(1500) });
      const ms = performance.now() - t0;
      if (!res.ok) {
        recordSttTiming("health", ms, `status ${res.status}`);
        cache = {
          ok: false,
          modelLoaded: false,
          checkedAt: performance.now(),
          detail: `HTTP ${res.status}`,
        };
        mark("stt_health_check_completed", cache.detail);
        return cache;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        loaded?: boolean;
        model?: string;
        device?: string;
      } & BackendSttLimitsPayload;
      applyBackendSttLimits(data);
      let loaded = Boolean(data.loaded);
      if (opts.warmup && !loaded) {
        try {
          const { resolveSttAuthHeaders } = await import("../transcription/sttAuth");
          const headers = await resolveSttAuthHeaders();
          const w = await fetch(`${url}/warmup`, {
            method: "POST",
            headers,
            signal: AbortSignal.timeout(120_000),
          });
          if (w.ok) {
            const wj = (await w.json()) as { loaded?: boolean; load_ms?: number };
            loaded = Boolean(wj.loaded ?? true);
            if (typeof wj.load_ms === "number") {
              recordSttTiming("model-warmup", wj.load_ms);
            }
          }
        } catch (err) {
          recordSttTiming("model-warmup", performance.now() - t0, String(err));
        }
      }
      // Prefer /ready when present
      try {
        const readyRes = await fetch(`${url}/ready`, { signal: AbortSignal.timeout(1500) });
        if (readyRes.ok) {
          const rj = (await readyRes.json()) as { ready?: boolean; loaded?: boolean };
          loaded = Boolean(rj.ready ?? rj.loaded ?? loaded);
        }
      } catch {
        /* /ready optional */
      }

      recordSttTiming("health", ms, loaded ? "ok+model" : "ok");
      cache = {
        ok: true,
        modelLoaded: loaded,
        model: data.model,
        device: data.device,
        checkedAt: performance.now(),
        detail: loaded
          ? `OK model=${data.model ?? "?"} loaded`
          : `OK server up, model not loaded yet`,
      };
      mark("stt_health_check_completed", cache.detail);
      if (loaded) mark("stt_model_ready", data.model);
      return cache;
    } catch (err) {
      recordSttTiming("health", performance.now() - t0, "fail");
      cache = {
        ok: false,
        modelLoaded: false,
        checkedAt: performance.now(),
        detail: err instanceof Error ? err.message : String(err),
      };
      mark("stt_health_check_completed", cache.detail);
      return cache;
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}
