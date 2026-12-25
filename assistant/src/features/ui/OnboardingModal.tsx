import { useEffect, useState } from "react";
import type { LevelReading } from "../audio/levels";
import type { CredentialSource, ManagedProviderId } from "../llm/credentials";
import type { LlmProviderChoice } from "../llm/provider";
import { MicTestControl, type MicTestStatus } from "./settings/MicTestControl";

export interface OnboardingModalProps {
  open: boolean;
  inTauri: boolean;
  listening: boolean;
  testingMic: boolean;
  testingSys: boolean;
  micReading: LevelReading;
  micTestStatus: MicTestStatus;
  credMeta: CredentialSource | null;
  providerCredMeta: Record<ManagedProviderId, CredentialSource | null>;
  providerKeyDrafts: Record<ManagedProviderId | "openrouter", string>;
  providerKeyMessage: string;
  onToggleMicTest: () => void;
  onChangeKeyDraft: (id: ManagedProviderId | "openrouter", value: string) => void;
  onSaveProviderKey: (id: ManagedProviderId) => Promise<void>;
  onSaveOpenRouterKey: () => Promise<void>;
  onSelectLocalOllama: () => void;
  onAskSample: (question: string) => void;
  onComplete: () => void;
}

const SAMPLE_QUESTIONS = [
  "What is the JavaScript event loop?",
  "Explain Props vs State in React.",
  "How does JWT authentication work?",
];

export function OnboardingModal({
  open,
  inTauri,
  listening,
  testingMic,
  testingSys,
  micReading,
  micTestStatus,
  credMeta,
  providerCredMeta,
  providerKeyDrafts,
  providerKeyMessage,
  onToggleMicTest,
  onChangeKeyDraft,
  onSaveProviderKey,
  onSaveOpenRouterKey,
  onSelectLocalOllama,
  onAskSample,
  onComplete,
}: OnboardingModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const finish = () => {
    setStep(1);
    onComplete();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setStep(1);
        onComplete();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onComplete]);

  if (!open) return null;

  const hasCloudKey = Boolean(
    providerCredMeta.groq?.hasKey ||
      providerCredMeta.gemini?.hasKey ||
      credMeta?.hasKey
  );

  return (
    <div
      className="onboarding-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="First-run setup"
    >
      <div className="onboarding-card">
        <div className="onboarding-head">
          <p className="panel-head-title">Welcome — Step {step} of 3</p>
          <button type="button" onClick={finish}>
            Skip
          </button>
        </div>

        <div className="onboarding-body">
          {step === 1 && (
            <>
              <p className="hint">
                First, verify that your microphone is working so voice questions are captured cleanly.
              </p>
              <MicTestControl
                listening={listening}
                testingMic={testingMic}
                testingSys={testingSys}
                micReading={micReading}
                micTestStatus={micTestStatus}
                onToggleMicTest={onToggleMicTest}
              />
            </>
          )}

          {step === 2 && (
            <>
              <p className="hint">
                Add one cloud API key (Groq recommended for speed) or choose the local Ollama model. You can change this anytime in Settings.
              </p>
              {inTauri && (
                <div className="settings-row">
                  <span className="field-label">Groq API key</span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    aria-label="Groq API key"
                    placeholder={
                      providerCredMeta.groq?.hasKey ? "Saved in keyring" : "gsk_..."
                    }
                    value={providerKeyDrafts.groq}
                    onChange={(e) => onChangeKeyDraft("groq", e.target.value)}
                  />
                  <button
                    type="button"
                    disabled={!providerKeyDrafts.groq.trim()}
                    onClick={() => void onSaveProviderKey("groq")}
                  >
                    Save
                  </button>
                </div>
              )}
              <div className="settings-row">
                <span className="field-label">OpenRouter key</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  aria-label="OpenRouter API key"
                  placeholder={credMeta?.hasKey ? "Saved" : "sk-or-..."}
                  value={providerKeyDrafts.openrouter}
                  onChange={(e) => onChangeKeyDraft("openrouter", e.target.value)}
                />
                <button
                  type="button"
                  disabled={!providerKeyDrafts.openrouter.trim()}
                  onClick={() => void onSaveOpenRouterKey()}
                >
                  Save
                </button>
              </div>
              {providerKeyMessage && (
                <p className="hint ok-msg" role="status">
                  {providerKeyMessage}
                </p>
              )}
              <div className="settings-row">
                <button type="button" onClick={onSelectLocalOllama}>
                  Use local Ollama model instead
                </button>
                {hasCloudKey && (
                  <span className="status-pill ok">Cloud key configured</span>
                )}
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <p className="hint">
                Try a sample question to see an answer right away, or finish setup.
              </p>
              <div className="onboarding-samples">
                {SAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="onboarding-sample-btn"
                    onClick={() => {
                      finish();
                      onAskSample(q);
                    }}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="onboarding-foot">
          {step > 1 ? (
            <button type="button" onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}>
              Back
            </button>
          ) : (
            <span />
          )}
          {step < 3 ? (
            <button
              type="button"
              className="primary"
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}
            >
              Next
            </button>
          ) : (
            <button type="button" className="primary" onClick={finish}>
              Finish
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export type { LlmProviderChoice };
