import type { Dispatch, SetStateAction } from "react";
import { ANSWER_LENGTH_LIMITS, type AnswerLengthMode } from "../../llm/messages";
import { toProviderChoice, type LlmProviderChoice } from "../../llm/provider";
import type { BackendRetrievalSettings } from "../../rag/localSidecar";
import type { OverlaySettings } from "../../../types";
import { ProviderCards, type ProviderCardsProps } from "./ProviderCards";

export interface AiRetrievalTabProps extends ProviderCardsProps {
  providerKeyMessage: string;
  backendRetrieval: BackendRetrievalSettings | null;
  effectiveBackendRetrieval: BackendRetrievalSettings | null;
  setBackendRetrieval: Dispatch<SetStateAction<BackendRetrievalSettings | null>>;
  onSwitchLlmProvider: (choice: LlmProviderChoice) => void;
}

export function AiRetrievalTab({
  inTauri,
  form,
  errors,
  providerKeyMessage,
  backendRetrieval,
  effectiveBackendRetrieval,
  patchForm,
  setBackendRetrieval,
  onSwitchLlmProvider,
  ...cardProps
}: AiRetrievalTabProps) {
  return (
    <>
      <div className="settings-section">
        <p className="label">AI Provider</p>
        <div className="settings-grid-2">
          <label className="field-stack">
            Provider mode
            <select
              value={toProviderChoice(form.llmProviderMode)}
              onChange={(e) =>
                onSwitchLlmProvider(e.target.value as LlmProviderChoice)
              }
            >
              <option value="chain">
                Auto chain (Groq → Gemini → OpenRouter → Ollama)
              </option>
              <option value="openrouter">OpenRouter only</option>
              <option value="ollama">Ollama only</option>
            </select>
          </label>
          <label className="field-stack">
            Answer length
            <select
              value={form.answerLengthMode}
              onChange={(e) =>
                patchForm({
                  answerLengthMode: e.target.value as AnswerLengthMode,
                })
              }
            >
              {(Object.keys(ANSWER_LENGTH_LIMITS) as AnswerLengthMode[]).map(
                (k) => (
                  <option key={k} value={k}>
                    {ANSWER_LENGTH_LIMITS[k].label} (
                    {ANSWER_LENGTH_LIMITS[k].hint})
                  </option>
                )
              )}
            </select>
          </label>
        </div>
        <p className="hint">
          Auto chain tries configured providers in order (Groq → Gemini →
          OpenRouter → Ollama) before tokens start. OpenRouter only and
          Ollama only stay on that single provider without crossing over.
        </p>
        <label className="settings-check">
          <input
            type="checkbox"
            checked={form.sendPersonalContextToLlm}
            onChange={(e) =>
              patchForm({ sendPersonalContextToLlm: e.target.checked })
            }
          />
          Send personal resume context to LLM (manage under Knowledge Base → Personal)
        </label>
        {providerKeyMessage && (
          <p className="hint ok-msg" role="status">
            {providerKeyMessage}
          </p>
        )}
        {!inTauri && (
          <p className="hint">
            Browser mode uses backend env vars for Groq/Gemini
            (RAG_GROQ_API_KEY, RAG_GEMINI_API_KEY).
          </p>
        )}
      </div>

      <ProviderCards
        inTauri={inTauri}
        form={form}
        errors={errors}
        patchForm={patchForm}
        {...cardProps}
      />

      <div className="settings-section">
        <p className="label">Retrieval and answers</p>
        <div className="settings-grid-2">
          <label className="field-stack">
            Embeddings
            <select
              value={
                form.embeddingProvider === "bge-small"
                  ? "bge-small"
                  : "ngram-hash"
              }
              onChange={(e) =>
                patchForm({
                  embeddingProvider: e.target
                    .value as OverlaySettings["embeddingProvider"],
                })
              }
            >
              <option value="ngram-hash">Off — lexical FTS only</option>
              <option value="bge-small">On — BGE-small semantic (~130MB)</option>
            </select>
          </label>
          <label className="field-stack">
            KB relevance threshold (0–1)
            <input
              type="number"
              min={0}
              max={1}
              step={0.05}
              aria-invalid={Boolean(errors.kbRelevanceThreshold)}
              value={form.kbRelevanceThreshold}
              onChange={(e) =>
                patchForm({
                  kbRelevanceThreshold: Number(e.target.value),
                })
              }
            />
            {errors.kbRelevanceThreshold && (
              <span className="field-error" role="alert">
                {errors.kbRelevanceThreshold}
              </span>
            )}
          </label>
        </div>
        <label className="settings-check">
          <input
            type="checkbox"
            checked={form.rerankEnabled}
            onChange={(e) =>
              patchForm({ rerankEnabled: e.target.checked })
            }
          />
          Cross-encoder rerank (~80MB download; reorders top candidates)
        </label>
        {!backendRetrieval ? (
          <p className="hint">
            Backend offline — start the local sidecar to view and edit retrieval, context, and provider timeout limits.
          </p>
        ) : (
          <details className="kb-details-box">
            <summary>Advanced retrieval limits</summary>
            <div className="settings-grid-3">
              <label className="field-stack">
                <span>
                  Retrieval limit (1–100){" "}
                  {effectiveBackendRetrieval && (
                    <span className="effective-val">
                      (effective: {effectiveBackendRetrieval.retrieval_limit})
                    </span>
                  )}
                </span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  aria-invalid={Boolean(errors["ret.retrieval_limit"])}
                  value={backendRetrieval.retrieval_limit}
                  onChange={(e) =>
                    setBackendRetrieval((r) =>
                      r
                        ? { ...r, retrieval_limit: Number(e.target.value) }
                        : r
                    )
                  }
                />
                {errors["ret.retrieval_limit"] && (
                  <span className="field-error" role="alert">
                    {errors["ret.retrieval_limit"]}
                  </span>
                )}
              </label>
              <label className="field-stack">
                <span>
                  Context limit (1–20){" "}
                  {effectiveBackendRetrieval && (
                    <span className="effective-val">
                      (effective: {effectiveBackendRetrieval.context_limit})
                    </span>
                  )}
                </span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  aria-invalid={Boolean(errors["ret.context_limit"])}
                  value={backendRetrieval.context_limit}
                  onChange={(e) =>
                    setBackendRetrieval((r) =>
                      r ? { ...r, context_limit: Number(e.target.value) } : r
                    )
                  }
                />
                {errors["ret.context_limit"] && (
                  <span className="field-error" role="alert">
                    {errors["ret.context_limit"]}
                  </span>
                )}
              </label>
              <label className="field-stack">
                <span>
                  Rerank candidates (1–40){" "}
                  {effectiveBackendRetrieval && (
                    <span className="effective-val">
                      (effective: {effectiveBackendRetrieval.rerank_candidates})
                    </span>
                  )}
                </span>
                <input
                  type="number"
                  min={1}
                  max={40}
                  aria-invalid={Boolean(errors["ret.rerank_candidates"])}
                  value={backendRetrieval.rerank_candidates}
                  onChange={(e) =>
                    setBackendRetrieval((r) =>
                      r
                        ? { ...r, rerank_candidates: Number(e.target.value) }
                        : r
                    )
                  }
                />
                {errors["ret.rerank_candidates"] && (
                  <span className="field-error" role="alert">
                    {errors["ret.rerank_candidates"]}
                  </span>
                )}
              </label>
            </div>
            <div className="settings-grid-2">
              <label className="field-stack">
                <span>
                  Dense similarity floor (0–1){" "}
                  {effectiveBackendRetrieval && (
                    <span className="effective-val">
                      (effective: {effectiveBackendRetrieval.kb_dense_threshold})
                    </span>
                  )}
                </span>
                <input
                  type="number"
                  min={0}
                  max={1}
                  step={0.02}
                  aria-invalid={Boolean(errors["ret.kb_dense_threshold"])}
                  value={backendRetrieval.kb_dense_threshold}
                  onChange={(e) =>
                    setBackendRetrieval((r) =>
                      r
                        ? {
                            ...r,
                            kb_dense_threshold: Number(e.target.value),
                          }
                        : r
                    )
                  }
                />
                {errors["ret.kb_dense_threshold"] && (
                  <span className="field-error" role="alert">
                    {errors["ret.kb_dense_threshold"]}
                  </span>
                )}
              </label>
              <p className="hint">
                Active: retrieve top {effectiveBackendRetrieval?.retrieval_limit ?? backendRetrieval.retrieval_limit}, rerank{" "}
                {effectiveBackendRetrieval?.rerank_candidates ?? backendRetrieval.rerank_candidates}, pass up to{" "}
                {effectiveBackendRetrieval?.context_limit ?? backendRetrieval.context_limit} KB sources to the LLM.
              </p>
            </div>
          </details>
        )}
      </div>
    </>
  );
}
