/** Same token key as localSidecar — STT routes require Bearer auth. */

import { isTauriRuntime } from "../setup/runtime";

const LS_BASE = "ia.ragSidecarBase";
const LS_TOKEN = "ia.ragSidecarToken";

let inflightToken: Promise<string> | null = null;

export function syncSidecarStorage(token?: string | null, baseUrl?: string | null): void {
  try {
    if (baseUrl) localStorage.setItem(LS_BASE, baseUrl);
    if (token) localStorage.setItem(LS_TOKEN, token);
  } catch {
    /* ignore */
  }
}

export function resolveSttToken(): string {
  try {
    return localStorage.getItem(LS_TOKEN) || "";
  } catch {
    return "";
  }
}

export function sttAuthHeaders(): Record<string, string> {
  const token = resolveSttToken();
  if (!token) {
    return {};
  }
  return { Authorization: `Bearer ${token}` };
}

/**
 * Resolve STT Bearer token, syncing from Tauri `rag_sidecar_status` when
 * localStorage is empty or stale (e.g. sidecar auto-started by Rust on launch).
 */
export async function resolveSttAuthHeaders(
  opts: { forceRefresh?: boolean } = {}
): Promise<Record<string, string>> {
  const cached = opts.forceRefresh ? "" : resolveSttToken();
  if (cached) {
    return { Authorization: `Bearer ${cached}` };
  }
  if (!isTauriRuntime()) {
    const fallback = resolveSttToken();
    return fallback ? { Authorization: `Bearer ${fallback}` } : {};
  }
  if (!inflightToken) {
    inflightToken = (async () => {
      try {
        const { invoke } = await import("@tauri-apps/api/core");
        const st = await invoke<{ token?: string | null; baseUrl?: string | null }>(
          "rag_sidecar_status"
        );
        syncSidecarStorage(st?.token, st?.baseUrl);
        return (st?.token || "").trim();
      } catch {
        return resolveSttToken();
      } finally {
        inflightToken = null;
      }
    })();
  }
  const fresh = await inflightToken;
  return fresh ? { Authorization: `Bearer ${fresh}` } : {};
}
