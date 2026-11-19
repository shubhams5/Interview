import { invoke } from "@tauri-apps/api/core";
import { pushOpenRouterKeyToBackend } from "../rag/localSidecar";
import { isTauriRuntime } from "../setup/runtime";

const BROWSER_KEY = "interview-assistant:openrouter-key";

export interface CredentialSource {
  /** Where key came from — never log the key itself */
  source: "keyring" | "localStorage" | "vite-env" | "none";
  hasKey: boolean;
  /** True when key would be baked into a production bundle (avoid for desktop) */
  bundledRisk: boolean;
}

async function keyringGet(): Promise<string | null> {
  try {
    const key = await invoke<string | null>("secret_get", { account: "openrouter_api_key" });
    return key?.trim() || null;
  } catch {
    return null;
  }
}

async function keyringSet(value: string): Promise<void> {
  await invoke("secret_set", { account: "openrouter_api_key", secret: value });
}

async function keyringDelete(): Promise<void> {
  await invoke("secret_delete", { account: "openrouter_api_key" });
}

/** Resolve OpenRouter API key. Never logs the value. */
export async function resolveOpenRouterKey(): Promise<{ key: string | null; meta: CredentialSource }> {
  if (isTauriRuntime()) {
    const key = await keyringGet();
    if (key) {
      return { key, meta: { source: "keyring", hasKey: true, bundledRisk: false } };
    }
  }

  try {
    const stored = localStorage.getItem(BROWSER_KEY)?.trim();
    if (stored) {
      return {
        key: stored,
        meta: { source: "localStorage", hasKey: true, bundledRisk: false },
      };
    }
  } catch {
    /* private mode */
  }

  const viteKey = (import.meta.env.VITE_OPENROUTER_API_KEY as string | undefined)?.trim();
  if (viteKey) {
    return {
      key: viteKey,
      meta: { source: "vite-env", hasKey: true, bundledRisk: true },
    };
  }

  return { key: null, meta: { source: "none", hasKey: false, bundledRisk: false } };
}

export async function saveOpenRouterKey(key: string): Promise<CredentialSource> {
  const trimmed = key.trim();
  if (!trimmed) throw new Error("API key empty");

  let meta: CredentialSource;
  if (isTauriRuntime()) {
    try {
      await keyringSet(trimmed);
      meta = { source: "keyring", hasKey: true, bundledRisk: false };
    } catch {
      localStorage.setItem(BROWSER_KEY, trimmed);
      meta = { source: "localStorage", hasKey: true, bundledRisk: false };
    }
  } else {
    localStorage.setItem(BROWSER_KEY, trimmed);
    meta = { source: "localStorage", hasKey: true, bundledRisk: false };
  }
  // Phase 3: sync to Python backend (Ask orchestration). Never log key.
  try {
    await pushOpenRouterKeyToBackend(trimmed);
  } catch {
    /* backend may be down */
  }
  return meta;
}

export async function clearOpenRouterKey(): Promise<void> {
  if (isTauriRuntime()) {
    try {
      await keyringDelete();
    } catch {
      /* ignore */
    }
  }
  try {
    localStorage.removeItem(BROWSER_KEY);
  } catch {
    /* ignore */
  }
  try {
    await pushOpenRouterKeyToBackend("");
  } catch {
    /* ignore */
  }
}

export async function credentialStatus(): Promise<CredentialSource> {
  const { meta } = await resolveOpenRouterKey();
  return meta;
}

/** Push existing keyring/local key to backend when it starts. */
export async function syncOpenRouterKeyToBackend(): Promise<void> {
  const { key } = await resolveOpenRouterKey();
  if (!key) return;
  try {
    await pushOpenRouterKeyToBackend(key);
  } catch {
    /* ignore */
  }
}
