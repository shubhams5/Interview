import { useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import type { CredentialSource, ManagedProviderId } from "../../llm/credentials";
import { listOllamaModels, testOllamaConnection } from "../../llm/ollama";
import {
  FAST_MODEL_SUGGESTIONS,
  GROQ_DEFAULT_MODEL,
  isGroqGptOssModel,
  isReasoningModelName,
  isRetiredGroqModel,
} from "../../llm/provider";
import { testBackendLlmProvider } from "../../rag/localSidecar";
import type { OverlaySettings } from "../../../types";

export type BackendTimeoutsMap = Record<
  string,
  { first_token_timeout_s: number; total_timeout_s: number }
>;

export interface ProviderCardsProps {
  inTauri: boolean;
  form: OverlaySettings;
  errors: Record<string, string>;
  credMeta: CredentialSource | null;
  providerCredMeta: Record<ManagedProviderId, CredentialSource | null>;
  providerKeyDrafts: Record<ManagedProviderId | "openrouter", string>;
  backendTimeouts: BackendTimeoutsMap;
  lastTtftByProvider: Record<string, number>;
  ollamaStatus: string;
  ollamaModels: string[];
  ollamaTesting: boolean;
  patchForm: (partial: Partial<OverlaySettings>) => void;
  setProviderKeyDrafts: Dispatch<
    SetStateAction<Record<ManagedProviderId | "openrouter", string>>
  >;
  setProviderKeyMessage: (msg: string) => void;
  setBackendTimeouts: Dispatch<SetStateAction<BackendTimeoutsMap>>;
  setOllamaStatus: (msg: string) => void;
  setOllamaModels: (models: string[]) => void;
  setOllamaTesting: (testing: boolean) => void;
  onSaveKey: () => Promise<void>;
  onClearKey: () => Promise<void>;
  onSaveProviderKey: (providerId: ManagedProviderId) => Promise<void>;
  onClearProviderKey: (providerId: ManagedProviderId) => Promise<void>;
}

interface ProbeState {
  busy: boolean;
  ok?: boolean;
  detail?: string;
  latencyMs?: number;
}

function CollapsibleProviderCard({
  name,
  badgeText,
  badgeOk,
  model,
  lastTtftMs,
  probe,
  onTest,
  children,
}: {
  name: string;
  badgeText: string;
  badgeOk: boolean;
  model: string;
  lastTtftMs?: number;
  probe?: ProbeState;
  onTest: () => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="provider-card">
      <button
        type="button"
        className="provider-card-toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="provider-card-title">{name}</span>
        <span className={`status-pill${badgeOk ? " ok" : ""}`}>{badgeText}</span>
        <span className="provider-summary-model" title={model}>
          {model || "default"}
        </span>
        {lastTtftMs != null && (
          <span className="provider-summary-ttft" title="Last measured first-token time">
            {lastTtftMs}ms TTFT
          </span>
        )}
        <span className="provider-chevron" aria-hidden="true">
          {open ? "▾" : "▸"}
        </span>
      </button>
      {open && (
        <div className="provider-card-body">
          {children}
          <div className="settings-row provider-test-row">
            <button type="button" disabled={Boolean(probe?.busy)} onClick={onTest}>
              {probe?.busy ? "Testing…" : "Test"}
            </button>
            {probe && !probe.busy && probe.detail && (
              <span
                className={`hint provider-test-result${probe.ok ? " ok-msg" : " fail-msg"}`}
                role="status"
              >
                {probe.ok ? "OK" : "FAIL"}
                {probe.latencyMs != null ? ` · ${Math.round(probe.latencyMs)} ms` : ""} —{" "}
                {probe.detail}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ProviderTimeoutFields({
  providerId,
  backendTimeouts,
  errors,
  setBackendTimeouts,
}: {
  providerId: string;
  backendTimeouts: BackendTimeoutsMap;
  errors: Record<string, string>;
  setBackendTimeouts: Dispatch<SetStateAction<BackendTimeoutsMap>>;
}) {
  const timeout = backendTimeouts[providerId];
  if (!timeout) return null;
  const firstErr = errors[`to.${providerId}.first`];
  const totalErr = errors[`to.${providerId}.total`];
  return (
    <details className="kb-details-box provider-timeout-box">
      <summary>Advanced timeouts</summary>
      <div className="settings-grid-2">
        <label className="field-stack">
          First-token timeout (s)
          <input
            type="number"
            min={1}
            max={120}
            step={1}
            aria-invalid={Boolean(firstErr)}
            value={timeout.first_token_timeout_s}
            onChange={(e) =>
              setBackendTimeouts((prev) => ({
                ...prev,
                [providerId]: {
                  ...prev[providerId],
                  first_token_timeout_s: Number(e.target.value),
                },
              }))
            }
          />
          {firstErr && (
            <span className="field-error" role="alert">
              {firstErr}
            </span>
          )}
        </label>
        <label className="field-stack">
          Total timeout (s)
          <input
            type="number"
            min={2}
            max={300}
            step={1}
            aria-invalid={Boolean(totalErr)}
            value={timeout.total_timeout_s}
            onChange={(e) =>
              setBackendTimeouts((prev) => ({
                ...prev,
                [providerId]: {
                  ...prev[providerId],
                  total_timeout_s: Number(e.target.value),
                },
              }))
            }
          />
          {totalErr && (
            <span className="field-error" role="alert">
              {totalErr}
            </span>
          )}
        </label>
      </div>
    </details>
  );
}

export function ProviderCards({
  inTauri,
  form,
  errors,
  credMeta,
  providerCredMeta,
  providerKeyDrafts,
  backendTimeouts,
  lastTtftByProvider,
  ollamaStatus,
  ollamaModels,
  ollamaTesting,
  patchForm,
  setProviderKeyDrafts,
  setProviderKeyMessage,
  setBackendTimeouts,
  setOllamaStatus,
  setOllamaModels,
  setOllamaTesting,
  onSaveKey,
  onClearKey,
  onSaveProviderKey,
  onClearProviderKey,
}: ProviderCardsProps) {
  const [probes, setProbes] = useState<Record<string, ProbeState>>({});

  const runProbe = (pid: string) => {
    setProbes((prev) => ({ ...prev, [pid]: { busy: true } }));
    void (async () => {
      const res = await testBackendLlmProvider(pid);
      setProbes((prev) => ({
        ...prev,
        [pid]: {
          busy: false,
          ok: res.ok,
          detail: res.detail,
          latencyMs: res.latency_ms,
        },
      }));
    })();
  };

  return (
    <>
      <CollapsibleProviderCard
        name="Groq"
        badgeText={providerCredMeta.groq?.hasKey ? "Key saved" : "Missing key"}
        badgeOk={Boolean(providerCredMeta.groq?.hasKey)}
        model={form.groqModel}
        lastTtftMs={lastTtftByProvider.groq}
        probe={probes.groq}
        onTest={() => runProbe("groq")}
      >
        <label className="settings-row">
          <span className="field-label">Model</span>
          <input
            type="text"
            list="groq-model-suggestions"
            value={form.groqModel}
            onChange={(e) => patchForm({ groqModel: e.target.value })}
            placeholder={GROQ_DEFAULT_MODEL}
          />
          <datalist id="groq-model-suggestions">
            {FAST_MODEL_SUGGESTIONS.groq.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </label>
        {isRetiredGroqModel(form.groqModel) && (
          <div className="kb-sync-banner" role="alert" style={{ marginBottom: 8 }}>
            <p className="kb-sync-text">
              <code>{form.groqModel}</code> was retired by Groq on 16 Aug 2026. Switch to{" "}
              <code>{GROQ_DEFAULT_MODEL}</code>.
            </p>
            <button
              type="button"
              className="primary"
              onClick={() => patchForm({ groqModel: GROQ_DEFAULT_MODEL })}
            >
              Switch to {GROQ_DEFAULT_MODEL}
            </button>
          </div>
        )}
        {!isRetiredGroqModel(form.groqModel) && isGroqGptOssModel(form.groqModel) && (
          <p className="hint">
            Low reasoning effort is applied (reasoning text hidden)
            {lastTtftByProvider.groq != null
              ? ` · Last TTFT: ${lastTtftByProvider.groq} ms`
              : ""}.
          </p>
        )}
        {!isRetiredGroqModel(form.groqModel) &&
          !isGroqGptOssModel(form.groqModel) &&
          isReasoningModelName(form.groqModel) && (
            <p className="hint warn">
              Reasoning models (e.g. o1/o3, r1, qwq) usually have a slower first token for live use.
            </p>
          )}
        {inTauri && (
          <div className="settings-row">
            <span className="field-label">API key</span>
            <input
              type="password"
              autoComplete="new-password"
              aria-label="Groq API key"
              placeholder={
                providerCredMeta.groq?.hasKey
                  ? "•••••••• (saved in keyring)"
                  : "gsk_..."
              }
              value={providerKeyDrafts.groq}
              onChange={(e) => {
                setProviderKeyDrafts((c) => ({ ...c, groq: e.target.value }));
                setProviderKeyMessage("");
              }}
            />
            <button
              type="button"
              disabled={!providerKeyDrafts.groq.trim()}
              onClick={() => void onSaveProviderKey("groq")}
            >
              Save
            </button>
            <button
              type="button"
              disabled={!providerCredMeta.groq?.hasKey}
              onClick={() => void onClearProviderKey("groq")}
            >
              Clear
            </button>
          </div>
        )}
        <ProviderTimeoutFields
          providerId="groq"
          backendTimeouts={backendTimeouts}
          errors={errors}
          setBackendTimeouts={setBackendTimeouts}
        />
      </CollapsibleProviderCard>

      <CollapsibleProviderCard
        name="Gemini"
        badgeText={providerCredMeta.gemini?.hasKey ? "Key saved" : "Missing key"}
        badgeOk={Boolean(providerCredMeta.gemini?.hasKey)}
        model={form.geminiModel}
        lastTtftMs={lastTtftByProvider.gemini}
        probe={probes.gemini}
        onTest={() => runProbe("gemini")}
      >
        <label className="settings-row">
          <span className="field-label">Model</span>
          <input
            type="text"
            list="gemini-model-suggestions"
            value={form.geminiModel}
            onChange={(e) => patchForm({ geminiModel: e.target.value })}
            placeholder="gemini-4-neon"
          />
          <datalist id="gemini-model-suggestions">
            {FAST_MODEL_SUGGESTIONS.gemini.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </label>
        {isReasoningModelName(form.geminiModel) && (
          <p className="hint warn">
            Reasoning models (e.g. gpt-oss, o1/o3, r1, qwq) usually have a slower
            first token for live use.
          </p>
        )}
        {inTauri && (
          <div className="settings-row">
            <span className="field-label">API key</span>
            <input
              type="password"
              autoComplete="new-password"
              aria-label="Gemini API key"
              placeholder={
                providerCredMeta.gemini?.hasKey
                  ? "•••••••• (saved in keyring)"
                  : "AIza..."
              }
              value={providerKeyDrafts.gemini}
              onChange={(e) => {
                setProviderKeyDrafts((c) => ({ ...c, gemini: e.target.value }));
                setProviderKeyMessage("");
              }}
            />
            <button
              type="button"
              disabled={!providerKeyDrafts.gemini.trim()}
              onClick={() => void onSaveProviderKey("gemini")}
            >
              Save
            </button>
            <button
              type="button"
              disabled={!providerCredMeta.gemini?.hasKey}
              onClick={() => void onClearProviderKey("gemini")}
            >
              Clear
            </button>
          </div>
        )}
        <ProviderTimeoutFields
          providerId="gemini"
          backendTimeouts={backendTimeouts}
          errors={errors}
          setBackendTimeouts={setBackendTimeouts}
        />
      </CollapsibleProviderCard>

      <CollapsibleProviderCard
        name="OpenRouter"
        badgeText={credMeta?.hasKey ? `Key saved (${credMeta.source})` : "Missing key"}
        badgeOk={Boolean(credMeta?.hasKey)}
        model={form.primaryModel || "openai/gpt-4o-mini"}
        lastTtftMs={lastTtftByProvider.openrouter}
        probe={probes.openrouter}
        onTest={() => runProbe("openrouter")}
      >
        <div className="settings-grid-2">
          <label className="field-stack">
            Model
            <input
              type="text"
              list="openrouter-model-suggestions"
              value={form.primaryModel}
              onChange={(e) => patchForm({ primaryModel: e.target.value })}
              placeholder="openai/gpt-4o-mini"
            />
          </label>
          <label className="field-stack">
            Fallback model
            <input
              type="text"
              list="openrouter-model-suggestions"
              value={form.fallbackModel}
              onChange={(e) => patchForm({ fallbackModel: e.target.value })}
              placeholder="openai/gpt-4o-mini"
            />
          </label>
          <datalist id="openrouter-model-suggestions">
            {FAST_MODEL_SUGGESTIONS.openrouter.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </div>
        {(isReasoningModelName(form.primaryModel) ||
          isReasoningModelName(form.fallbackModel)) && (
          <p className="hint warn">
            Reasoning models (e.g. gpt-oss, o1/o3, r1, qwq) usually have a slower
            first token for live use.
          </p>
        )}
        <div className="settings-row">
          <span className="field-label">API key</span>
          <input
            type="password"
            autoComplete="new-password"
            aria-label="OpenRouter API key"
            placeholder={
              credMeta?.hasKey ? `•••••••• (${credMeta.source})` : "sk-or-..."
            }
            value={providerKeyDrafts.openrouter}
            onChange={(e) => {
              setProviderKeyDrafts((c) => ({ ...c, openrouter: e.target.value }));
              setProviderKeyMessage("");
            }}
          />
          <button
            type="button"
            disabled={!providerKeyDrafts.openrouter.trim()}
            onClick={() => void onSaveKey()}
          >
            Save
          </button>
          <button
            type="button"
            disabled={!credMeta?.hasKey}
            onClick={() => void onClearKey()}
          >
            Clear
          </button>
        </div>
        <p className="hint">
          Key storage: the browser build stores the OpenRouter key in{" "}
          <code>localStorage</code>, while the desktop app stores it in the operating system keyring.
        </p>
        <ProviderTimeoutFields
          providerId="openrouter"
          backendTimeouts={backendTimeouts}
          errors={errors}
          setBackendTimeouts={setBackendTimeouts}
        />
      </CollapsibleProviderCard>

      <CollapsibleProviderCard
        name="Ollama (Local)"
        badgeText={ollamaStatus || "Local"}
        badgeOk={ollamaStatus.toLowerCase().includes("loaded") || ollamaStatus.toLowerCase().includes("ok")}
        model={form.ollamaModel}
        lastTtftMs={lastTtftByProvider.ollama}
        probe={probes.ollama}
        onTest={() => runProbe("ollama")}
      >
        <label className="settings-row">
          <span className="field-label">Base URL</span>
          <input
            type="text"
            value={form.ollamaBaseUrl}
            onChange={(e) => patchForm({ ollamaBaseUrl: e.target.value })}
            placeholder="http://127.0.0.1:11434/v1"
          />
        </label>
        <div className="settings-grid-2">
          <label className="field-stack">
            Model
            <select
              value={form.ollamaModel}
              onChange={(e) => patchForm({ ollamaModel: e.target.value })}
            >
              {!ollamaModels.includes(form.ollamaModel) && (
                <option value={form.ollamaModel}>{form.ollamaModel}</option>
              )}
              {ollamaModels.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
              {FAST_MODEL_SUGGESTIONS.ollama
                .filter((m) => m !== form.ollamaModel && !ollamaModels.includes(m))
                .map((m) => (
                  <option key={`sug-${m}`} value={m}>
                    {m}
                  </option>
                ))}
            </select>
          </label>
          <label className="field-stack">
            Keep-alive
            <input
              type="text"
              value={form.ollamaKeepAlive}
              onChange={(e) => patchForm({ ollamaKeepAlive: e.target.value })}
              placeholder="30m"
            />
          </label>
        </div>
        {isReasoningModelName(form.ollamaModel) && (
          <p className="hint warn">
            Reasoning models usually have a slower first token for live use.
          </p>
        )}
        <div className="settings-row">
          <button
            type="button"
            disabled={ollamaTesting}
            onClick={() => {
              void (async () => {
                setOllamaTesting(true);
                setOllamaStatus("Testing…");
                const st = await testOllamaConnection(form.ollamaBaseUrl);
                setOllamaStatus(st.detail);
                setOllamaModels(st.models);
                setOllamaTesting(false);
              })();
            }}
          >
            {ollamaTesting ? "Testing…" : "Test connection"}
          </button>
          <button
            type="button"
            disabled={ollamaTesting}
            onClick={() => {
              void listOllamaModels(form.ollamaBaseUrl).then((ms) => {
                setOllamaModels(ms);
                setOllamaStatus(
                  ms.length ? `${ms.length} model(s) loaded` : "No models found"
                );
              });
            }}
          >
            Refresh models
          </button>
        </div>
        <ProviderTimeoutFields
          providerId="ollama"
          backendTimeouts={backendTimeouts}
          errors={errors}
          setBackendTimeouts={setBackendTimeouts}
        />
      </CollapsibleProviderCard>
    </>
  );
}
