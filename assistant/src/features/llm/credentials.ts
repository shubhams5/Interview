import { invoke } from "@tauri-apps/api/core";
import { pushOpenRouterKeyToBackend, pushProviderKeyToBackend } from "../rag/localSidecar";
import { isTauriRuntime } from "../setup/runtime";

const BROWSER_KEY = "interview-assistant:openrouter-key";

const PROVIDER_KEYRING: { account: string; providerId: string }[] = [
  { account: "openrouter_api_key", providerId: "openrouter" },
  { account: "groq_api_key", providerId: "groq" },
  { account: "gemini_api_key", providerId: "gemini" },
];

export interface CredentialSource {
  /** Where key came from — never log the key itself */
  source: "keyring" | "localStorage" | "vite-env" | "none";
  hasKey: boolean;
  /** True when key would be baked into a production bundle (avoid for desktop) */
  bundledRisk: boolean;
}

export type ManagedProviderId = "groq" | "gemini";

async function keyringGetAccount(account: string): Promise<string | null> {
  try {
    const key = await invoke<string | null>("secret_get", { account });
    return key?.trim() || null;
  } catch {
    return null;
  }
}

function keyringAccountFor(providerId: ManagedProviderId): string {
  const entry = PROVIDER_KEYRING.find((provider) => provider.providerId === providerId);
  if (!entry) throw new Error(`Unsupported provider: ${providerId}`);
  return entry.account;
}

async function keyringGet(): Promise<string | null> {
  return keyringGetAccount("openrouter_api_key");
}

async function keyringSet(value: string): Promise<void> {
  await invoke("secret_set", { account: "openrouter_api_key", secret: value });
}

async function keyringDelete(): Promise<void> {
  await invoke("secret_delete", { account: "openrouter_api_key" });
}

export async function providerCredentialStatus(
  providerId: ManagedProviderId
): Promise<CredentialSource> {
  if (!isTauriRuntime()) {
    return { source: "none", hasKey: false, bundledRisk: false };
  }
  const key = await keyringGetAccount(keyringAccountFor(providerId));
  return {
    source: key ? "keyring" : "none",
    hasKey: Boolean(key),
    bundledRisk: false,
  };
}

export async function saveProviderKey(
  providerId: ManagedProviderId,
  key: string
): Promise<CredentialSource> {
  const trimmed = key.trim();
  if (!trimmed) throw new Error("API key empty");
  if (!isTauriRuntime()) {
    throw new Error("Groq and Gemini keys can only be saved from the Tauri app.");
  }

  await invoke("secret_set", {
    account: keyringAccountFor(providerId),
    secret: trimmed,
  });
  try {
    await pushProviderKeyToBackend(providerId, trimmed);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Key saved to OS keyring, but backend sync failed: ${detail}`);
  }
  return { source: "keyring", hasKey: true, bundledRisk: false };
}

export async function clearProviderKey(providerId: ManagedProviderId): Promise<void> {
  if (!isTauriRuntime()) {
    throw new Error("Groq and Gemini keys can only be managed from the Tauri app.");
  }

  await invoke("secret_delete", { account: keyringAccountFor(providerId) });
  try {
    await pushProviderKeyToBackend(providerId, "");
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Key removed from OS keyring, but backend sync failed: ${detail}`);
  }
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

/** Push keyring/local keys to backend when it starts. Never log values. */
export async function syncOpenRouterKeyToBackend(): Promise<void> {
  if (isTauriRuntime()) {
    for (const { account, providerId } of PROVIDER_KEYRING) {
      const key = await keyringGetAccount(account);
      if (!key) continue;
      try {
        await pushProviderKeyToBackend(providerId, key);
      } catch {
        /* backend may be down */
      }
    }
    return;
  }
  const { key } = await resolveOpenRouterKey();
  if (!key) return;
  try {
    await pushOpenRouterKeyToBackend(key);
  } catch {
    /* ignore */
  }
}
