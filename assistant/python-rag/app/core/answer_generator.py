from __future__ import annotations

import re
import time
from dataclasses import dataclass, field
from typing import Any, AsyncIterator, Literal, Optional, Protocol

from app.config import Settings
from app.core.retrieval_engine import RetrievalEngine
from app.llm.prompts import build_messages
from app.llm.providers.orchestrator import (
    LlmOrchestrator,
    ProviderMode,
    RequestLlmOverrides,
)
from app.schemas.retrieval import AskRequest, AskResponse, Candidate, RetrievalDiagnostics


AnswerType = Literal["kb_grounded", "hybrid", "llm_generated", "error"]
PlanDecision = Literal["direct_kb", "hybrid", "llm_only"]

# Mode fractions of Settings.llm_max_tokens (ceiling)
_MODE_RATIO = {"quick": 0.4, "balanced": 0.7, "detailed": 1.0}
_MODE_FLOOR = {"quick": 120, "balanced": 200, "detailed": 250}


def token_budget_for(settings: Settings, answer_length: str) -> int:
    cap = max(64, int(settings.llm_max_tokens or 250))
    ratio = _MODE_RATIO.get(answer_length, 0.7)
    floor = _MODE_FLOOR.get(answer_length, 200)
    return max(64, min(cap, max(floor, int(cap * ratio))))


class LlmBackend(Protocol):
    async def complete(
        self,
        messages: list[dict[str, str]],
        *,
        max_tokens: int = 250,
        temperature: float = 0.2,
        mode: Any = None,
        overrides: Any = None,
    ) -> Any: ...

    def stream(
        self,
        messages: list[dict[str, str]],
        *,
        max_tokens: int = 250,
        temperature: float = 0.2,
        mode: Any = None,
        overrides: Any = None,
    ) -> AsyncIterator[str]: ...


@dataclass
class AnswerPlan:
    """Shared decision for sync ask and streaming — one retrieval, one policy."""

    diagnostics: RetrievalDiagnostics
    evidence: list[Candidate]
    answer_type: AnswerType
    use_llm: bool
    decision: PlanDecision
    kb_answer: str = ""
    messages: list[dict[str, str]] = field(default_factory=list)
    reason: str = ""


def _has_node_qualifier(diag: RetrievalDiagnostics) -> bool:
    for q in diag.qualifiers or []:
        low = (q or "").lower().replace(" ", "")
        if low in ("node.js", "nodejs") or low == "node":
            return True
    # Belt: original text (qualifiers empty on older diagnostics)
    blob = f"{diag.original} {' '.join(diag.concepts or [])}".lower()
    return bool(re.search(r"\bnode\.?js\b", blob))


def _strong_direct_kb(diag: RetrievalDiagnostics, evidence: list[Candidate]) -> bool:
    """
    Direct KB without exact match: single relevant record with coverage signals.
    Never treat CrossEncoder score as calibrated probability.
    """
    if not evidence or len(evidence) != 1:
        return False
    if diag.needs_synthesis or diag.intent in ("comparison", "scenario"):
        return False
    # Generic KB must not auto-complete Node.js-specific questions
    if _has_node_qualifier(diag):
        return False
    top = evidence[0]
    if not (top.answer or "").strip():
        return False
    scores = top.scores or {}
    if scores.get("exact", 0) > 0 or top.method == "exact":
        return True
    # Strong lexical rank (rank 0) + concept coverage for definition/general
    if diag.intent in ("definition", "general"):
        fts = float(scores.get("fts", 0.0))
        covered = bool(top.concepts_covered) or (
            diag.concepts
            and any(
                c.lower() in (top.question or "").lower() for c in diag.concepts
            )
        )
        if fts >= 1.0 and covered:  # rank 0 only
            return True
        # Alias-list hit via retrieval methods
        if diag.methods.get("alias", 0) > 0 and top.id in {
            c.id for c in diag.primary
        }:
            if fts >= 0.5 and covered:
                return True
    return False


def decide_plan(
    diagnostics: RetrievalDiagnostics, evidence: list[Candidate]
) -> tuple[PlanDecision, str]:
    """Central answer decision — used by ask + stream."""
    relevant = [c for c in evidence if (c.answer or "").strip()]

    if diagnostics.exact_match_id and relevant:
        kind = diagnostics.exact_match_kind or "canonical"
        # Verified alias/canonical is direct — except Node.js-qualified vs generic KB
        if _has_node_qualifier(diagnostics):
            return (
                "hybrid",
                f"exact {kind} match but Node.js-qualified — synthesize with KB",
            )
        return "direct_kb", f"exact {kind} match"

    if not relevant:
        return "llm_only", "no relevant evidence"

    if diagnostics.needs_synthesis or diagnostics.intent in ("comparison", "scenario"):
        return "hybrid", "needs synthesis with KB evidence"

    if _has_node_qualifier(diagnostics):
        return "hybrid", "Node.js-qualified query with generic/related KB evidence"

    if _strong_direct_kb(diagnostics, relevant):
        return "direct_kb", "strong single-record coverage"

    if len(relevant) > 1:
        return "hybrid", "multiple relevant KB records"

    # Single weak/related-ish hit — prefer LLM without forcing unrelated KB dump
    top = relevant[0]
    scores = top.scores or {}
    weak = (
        float(scores.get("fts", 0.0)) < 0.5
        and float(scores.get("dense", 0.0)) < 0.72
        and not top.concepts_covered
        and top.method != "exact"
    )
    if weak:
        return "llm_only", "weak / insufficient evidence"
    return "hybrid", "single record needs LLM phrasing"


# Back-compat alias for older tests
def should_use_kb_fast_path(
    diagnostics: RetrievalDiagnostics, evidence: list[Candidate]
) -> tuple[bool, str]:
    decision, reason = decide_plan(diagnostics, evidence)
    return decision == "direct_kb", reason


class AnswerGenerator:
    def __init__(
        self,
        engine: RetrievalEngine,
        llm: LlmOrchestrator | LlmBackend,
        settings: Settings,
    ):
        self.engine = engine
        self.llm = llm
        self.settings = settings

    def retrieve_only(self, question: str) -> RetrievalDiagnostics:
        return self.engine.search(question)

    def _mode(self, req: AskRequest) -> Optional[ProviderMode]:
        if req.provider_mode:
            return req.provider_mode  # type: ignore[return-value]
        return None

    def _overrides(self, req: AskRequest) -> RequestLlmOverrides:
        return RequestLlmOverrides(
            openrouter_model=req.openrouter_model,
            ollama_model=req.ollama_model,
            ollama_base_url=req.ollama_base_url,
        )

    def _budget(self, req: AskRequest) -> int:
        return token_budget_for(self.settings, req.answer_length)

    def plan(self, req: AskRequest) -> AnswerPlan:
        diag = self.engine.search(req.question)
        raw_evidence = [*diag.primary, *diag.supporting]
        decision, reason = decide_plan(diag, raw_evidence)

        if decision == "direct_kb":
            return AnswerPlan(
                diagnostics=diag,
                evidence=raw_evidence[:1] if raw_evidence else [],
                answer_type="kb_grounded",
                use_llm=False,
                decision=decision,
                kb_answer=raw_evidence[0].answer if raw_evidence else "",
                reason=reason,
            )

        if decision == "llm_only":
            return AnswerPlan(
                diagnostics=diag,
                evidence=[],  # do not send irrelevant KB to LLM
                answer_type="llm_generated",
                use_llm=True,
                decision=decision,
                kb_answer="",
                messages=build_messages(
                    req.question,
                    diag.intent,
                    diag.concepts,
                    [],
                    personal=req.personal_context if req.include_personal_context else None,
                    max_tokens_hint=self._budget(req),
                ),
                reason=reason,
            )

        # hybrid
        return AnswerPlan(
            diagnostics=diag,
            evidence=raw_evidence,
            answer_type="hybrid",
            use_llm=True,
            decision=decision,
            kb_answer=raw_evidence[0].answer if raw_evidence else "",
            messages=build_messages(
                req.question,
                diag.intent,
                diag.concepts,
                raw_evidence,
                personal=req.personal_context if req.include_personal_context else None,
                max_tokens_hint=self._budget(req),
            ),
            reason=reason,
        )

    def plan_meta(self, plan: AnswerPlan) -> dict[str, Any]:
        return {
            "event": "meta",
            "answer_type": plan.answer_type,
            "use_llm": plan.use_llm,
            "decision": plan.decision,
            "reason": plan.reason,
            "sources": [c.model_dump() for c in plan.evidence],
            "diagnostics": plan.diagnostics.model_dump(),
            "answer": plan.kb_answer if not plan.use_llm else "",
        }

    async def ask(self, req: AskRequest) -> AskResponse:
        plan = self.plan(req)
        if not plan.use_llm:
            return AskResponse(
                answer=plan.kb_answer,
                answer_type="kb_grounded",
                diagnostics=plan.diagnostics,
                sources=plan.evidence,
                generation_ms=0.0,
            )

        overrides = self._overrides(req)
        preferred = self._mode(req)
        t0 = time.perf_counter()
        try:
            kwargs: dict[str, Any] = {
                "max_tokens": self._budget(req),
                "temperature": self.settings.llm_temperature,
                "mode": preferred,
            }
            if isinstance(self.llm, LlmOrchestrator):
                kwargs["overrides"] = overrides
            result = await self.llm.complete(plan.messages, **kwargs)
            if hasattr(result, "text"):
                text = result.text or ""
                err = getattr(result, "error", None)
                provider = getattr(result, "provider", None)
                model = getattr(result, "model", None)
            else:
                text = str(result or "")
                err = None
                provider = None
                model = None
        except Exception as e:  # noqa: BLE001
            if plan.decision == "hybrid" and plan.kb_answer:
                return AskResponse(
                    answer=plan.kb_answer,
                    answer_type="kb_grounded",
                    diagnostics=plan.diagnostics,
                    sources=plan.evidence,
                    error=f"LLM failed ({e}); showing best KB evidence",
                    llm_preferred_mode=preferred,
                )
            return AskResponse(
                answer="",
                answer_type="error",
                diagnostics=plan.diagnostics,
                sources=plan.evidence,
                error=f"LLM failed: {e}",
                llm_preferred_mode=preferred,
            )
        gen_ms = (time.perf_counter() - t0) * 1000
        meta = getattr(self.llm, "last_meta", None)
        used_fb = bool(getattr(meta, "used_fallback", False)) if meta else None
        primary_ms = getattr(meta, "primary_ms", None) if meta else None
        fallback_ms = getattr(meta, "fallback_ms", None) if meta else None
        pref_mode = getattr(meta, "preferred_mode", None) or preferred
        if (err and not text.strip()) or not text.strip():
            detail = err or "Empty LLM response"
            if plan.decision == "hybrid" and plan.kb_answer:
                return AskResponse(
                    answer=plan.kb_answer,
                    answer_type="kb_grounded",
                    diagnostics=plan.diagnostics,
                    sources=plan.evidence,
                    generation_ms=gen_ms,
                    error=f"LLM failed ({detail}); showing best KB evidence",
                    llm_provider=provider,
                    llm_model=model,
                    llm_used_fallback=used_fb,
                    llm_preferred_mode=pref_mode,
                    llm_primary_ms=primary_ms,
                    llm_fallback_ms=fallback_ms,
                )
            return AskResponse(
                answer="",
                answer_type="error",
                diagnostics=plan.diagnostics,
                sources=plan.evidence,
                generation_ms=gen_ms,
                error=f"LLM failed: {detail}",
                llm_provider=provider,
                llm_model=model,
                llm_used_fallback=used_fb,
                llm_preferred_mode=pref_mode,
                llm_primary_ms=primary_ms,
                llm_fallback_ms=fallback_ms,
            )
        return AskResponse(
            answer=text,
            answer_type=plan.answer_type,
            diagnostics=plan.diagnostics,
            sources=plan.evidence,
            generation_ms=gen_ms,
            llm_provider=provider,
            llm_model=model,
            llm_used_fallback=used_fb,
            llm_preferred_mode=pref_mode,
            llm_primary_ms=primary_ms,
            llm_fallback_ms=fallback_ms,
        )

    async def stream_events(self, req: AskRequest) -> AsyncIterator[dict[str, Any]]:
        plan = self.plan(req)
        yield self.plan_meta(plan)
        if not plan.use_llm:
            yield {"event": "done", "answer_type": plan.answer_type}
            return

        overrides = self._overrides(req)
        yielded = 0
        try:
            kwargs: dict[str, Any] = {
                "max_tokens": self._budget(req),
                "temperature": self.settings.llm_temperature,
                "mode": self._mode(req),
            }
            if isinstance(self.llm, LlmOrchestrator):
                kwargs["overrides"] = overrides
            async for tok in self.llm.stream(plan.messages, **kwargs):
                yielded += 1
                yield {"event": "token", "token": tok}
            meta = getattr(self.llm, "last_meta", None)
            done: dict[str, Any] = {"event": "done", "answer_type": plan.answer_type}
            if meta is not None:
                done["llm_provider"] = meta.provider
                done["llm_model"] = meta.model
                done["used_fallback"] = meta.used_fallback
                done["llm_preferred_mode"] = meta.preferred_mode
                done["llm_primary_ms"] = meta.primary_ms
                done["llm_fallback_ms"] = meta.fallback_ms
            yield done
        except Exception as e:  # noqa: BLE001
            err_ev: dict[str, Any] = {
                "event": "error",
                "error": str(e),
                "partial": yielded > 0,
            }
            meta = getattr(self.llm, "last_meta", None)
            if meta is not None:
                err_ev["llm_provider"] = meta.provider
                err_ev["llm_model"] = meta.model
                err_ev["used_fallback"] = meta.used_fallback
                err_ev["llm_primary_ms"] = meta.primary_ms
                err_ev["llm_fallback_ms"] = meta.fallback_ms
            # Fallback only before first token, and only when KB evidence was planned
            if yielded == 0 and plan.decision == "hybrid" and plan.kb_answer:
                err_ev["fallback_answer"] = plan.kb_answer
            yield err_ev

    async def stream_ask(self, req: AskRequest) -> AsyncIterator[str]:
        async for ev in self.stream_events(req):
            if ev.get("event") == "meta" and not ev.get("use_llm"):
                ans = (ev.get("answer") or "").strip()
                if ans:
                    yield ans
            elif ev.get("event") == "token":
                yield str(ev.get("token") or "")
            elif ev.get("event") == "error":
                if ev.get("partial"):
                    # Partial already streamed — do not append full KB answer
                    return
                fb = (ev.get("fallback_answer") or "").strip()
                if fb:
                    yield fb
                else:
                    raise RuntimeError(ev.get("error") or "LLM stream failed")
