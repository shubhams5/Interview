from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Any, AsyncIterator, Literal, Optional, Protocol

from app.config import Settings
from app.core.kb_answer_aggregator import AggregationResult, aggregate_kb_answer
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
    aggregation: Optional[AggregationResult] = None


def decide_plan(
    diagnostics: RetrievalDiagnostics, evidence: list[Candidate]
) -> tuple[PlanDecision, str]:
    """
    KB-first decision via aggregator sufficiency.
    Exact match is strongest signal but not required when combined evidence answers.
    Partial coverage (comparison / troubleshooting / design) → hybrid.
    """
    agg = aggregate_kb_answer(diagnostics, evidence)
    if agg.is_sufficient:
        return "direct_kb", agg.reason or "KB evidence sufficient"
    if agg.partial_coverage and agg.selected:
        return "hybrid", agg.reason or "KB partial coverage — LLM synthesis"
    if agg.selected:
        return "hybrid", agg.reason or "KB evidence incomplete — LLM synthesis"
    return "llm_only", agg.reason or "no relevant evidence"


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
        """
        Pipeline: retrieve → rank (engine) → aggregate/dedupe → sufficiency →
        deterministic KB answer OR LLM fallback with relevant context only.
        """
        t0 = time.perf_counter()
        diag = self.engine.search(req.question)
        raw = [*diag.primary, *diag.supporting]
        agg = aggregate_kb_answer(diag, raw)
        agg_ms = (time.perf_counter() - t0) * 1000
        # Stash lightweight timing in methods for diagnostics (non-breaking)
        methods = dict(diag.methods or {})
        methods["aggregate_ms"] = int(agg_ms)
        methods["kb_sufficient"] = 1 if agg.is_sufficient else 0
        methods["kb_partial"] = 1 if agg.partial_coverage else 0
        diag.methods = methods

        if agg.is_sufficient:
            return AnswerPlan(
                diagnostics=diag,
                evidence=agg.selected,
                answer_type="kb_grounded",
                use_llm=False,
                decision="direct_kb",
                kb_answer=agg.answer,
                reason=agg.reason or "KB evidence sufficient",
                aggregation=agg,
            )

        if not agg.selected:
            return AnswerPlan(
                diagnostics=diag,
                evidence=[],
                answer_type="llm_generated",
                use_llm=True,
                decision="llm_only",
                kb_answer="",
                messages=build_messages(
                    req.question,
                    diag.intent,
                    diag.concepts,
                    [],
                    personal=req.personal_context if req.include_personal_context else None,
                    max_tokens_hint=self._budget(req),
                ),
                reason=agg.reason or "no relevant evidence",
                aggregation=agg,
            )

        # Partial / incomplete — LLM with only contributing selected evidence
        return AnswerPlan(
            diagnostics=diag,
            evidence=agg.selected,
            answer_type="hybrid",
            use_llm=True,
            decision="hybrid",
            kb_answer=agg.answer,
            messages=build_messages(
                req.question,
                diag.intent,
                diag.concepts,
                agg.selected,
                personal=req.personal_context if req.include_personal_context else None,
                max_tokens_hint=self._budget(req),
            ),
            reason=agg.reason or "KB partial coverage — LLM synthesis",
            aggregation=agg,
        )

    def plan_meta(self, plan: AnswerPlan) -> dict[str, Any]:
        agg = plan.aggregation
        meta: dict[str, Any] = {
            "event": "meta",
            "answer_type": plan.answer_type,
            "use_llm": plan.use_llm,
            "decision": plan.decision,
            "reason": plan.reason,
            "sources": [c.model_dump() for c in plan.evidence],
            "diagnostics": plan.diagnostics.model_dump(),
            # KB text ready immediately when sufficient (and as draft for hybrid UI)
            "answer": plan.kb_answer if not plan.use_llm else "",
        }
        if agg is not None:
            meta["aggregation"] = {
                "primary_source_id": agg.primary_source_id,
                "supporting_source_ids": agg.supporting_source_ids,
                "source_ids": agg.source_ids,
                "source_questions": agg.source_questions,
                "coverage": agg.coverage,
                "is_sufficient": agg.is_sufficient,
                "partial_coverage": agg.partial_coverage,
                "reason": agg.reason,
                "rejection_reason": agg.rejection_reason,
            }
        return meta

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
            # Answer already in meta — no provider init / no tokens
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
                    return
                fb = (ev.get("fallback_answer") or "").strip()
                if fb:
                    yield fb
                else:
                    raise RuntimeError(ev.get("error") or "LLM stream failed")
