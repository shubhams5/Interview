from __future__ import annotations

import logging
import time
from dataclasses import dataclass, field
from typing import Any, AsyncIterator, Literal, Optional, Protocol

log = logging.getLogger("rag.retrieval")

from app.config import Settings
from app.core.kb_answer_aggregator import AggregationResult, aggregate_kb_answer
from app.core.latency import RequestLatency, new_request_latency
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

_MODE_RATIO = {"quick": 0.35, "balanced": 0.65, "detailed": 1.0}
_MODE_FLOOR = {"quick": 180, "balanced": 360, "detailed": 550}


def resolve_answer_length_mode(
    answer_length: str,
    *,
    intent: str = "general",
    question: str = "",
) -> str:
    mode = (answer_length or "auto").strip().lower()
    if mode in ("quick", "balanced", "detailed"):
        return mode
    words = len((question or "").split())
    if words >= 28 or (intent in ("scenario", "troubleshooting") and words >= 18):
        return "detailed"
    if intent in ("scenario", "troubleshooting", "comparison", "definition_followup") or words >= 14:
        return "balanced"
    return "quick"


def token_budget_for(settings: Settings, answer_length: str) -> int:
    cap = max(64, int(settings.llm_max_tokens or 800))
    ratio = _MODE_RATIO.get(answer_length, 0.65)
    floor = _MODE_FLOOR.get(answer_length, 360)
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
    token_budget: int = 520
    answer_length_resolved: str = "balanced"
    aggregation: Optional[AggregationResult] = None
    latency: Optional[RequestLatency] = None


def decide_plan(
    diagnostics: RetrievalDiagnostics, evidence: list[Candidate]
) -> tuple[PlanDecision, str]:
    """
    KB-first decision via aggregator sufficiency.
    Exact match is strongest signal but not required when combined evidence answers.
    Partial coverage (comparison / troubleshooting / design) → hybrid.
    """
    agg = aggregate_kb_answer(diagnostics, evidence)
    if agg.is_sufficient and diagnostics.intent != "definition_followup":
        return "direct_kb", agg.reason or "KB evidence sufficient"
    if diagnostics.intent == "definition_followup" and agg.selected:
        return "hybrid", "KB evidence requires synthesis for follow-up"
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

    def _budget(self, req: AskRequest, *, intent: str = "general") -> int:
        resolved = resolve_answer_length_mode(
            req.answer_length, intent=intent, question=req.question
        )
        return token_budget_for(self.settings, resolved)

    def _prompt_hint(self, req: AskRequest, *, intent: str = "general") -> int:
        # Leave headroom below the HTTP max_tokens cap so answers finish cleanly mid-thought-free
        return max(110, int(self._budget(req, intent=intent) * 0.72))

    def plan(self, req: AskRequest) -> AnswerPlan:
        """
        Pipeline: retrieve → rank (engine) → aggregate/dedupe → sufficiency →
        deterministic KB answer OR LLM fallback with relevant context only.
        """
        lat = new_request_latency()
        t0 = time.perf_counter()
        diag = self.engine.search(req.question)
        question = diag.normalized_transcript or diag.original
        raw = [*diag.primary, *diag.supporting]
        agg = aggregate_kb_answer(
            diag,
            raw,
            relevance_threshold=float(
                getattr(self.settings, "kb_relevance_threshold", 0.5) or 0.5
            ),
            dense_threshold=float(getattr(self.settings, "kb_dense_threshold", 0.72) or 0.72),
        )
        agg_ms = (time.perf_counter() - t0) * 1000
        lat.mark("retrieval_done")
        lat.set_duration("retrieval_ms", float(diag.retrieval_ms or 0.0))
        lat.set_duration("rerank_ms", float(diag.rerank_ms or 0.0))
        lat.set_duration("aggregate_ms", agg_ms)
        # Stash lightweight timing in methods for diagnostics (non-breaking)
        methods = dict(diag.methods or {})
        methods["aggregate_ms"] = int(agg_ms)
        methods["kb_sufficient"] = 1 if agg.is_sufficient else 0
        methods["kb_partial"] = 1 if agg.partial_coverage else 0
        diag.methods = methods
        diag.selected_evidence_ids = [c.id for c in agg.selected]
        diag.rejection_reason = agg.rejection_reason or ""

        resolved_len = resolve_answer_length_mode(
            req.answer_length, intent=diag.intent, question=question
        )
        budget = token_budget_for(self.settings, resolved_len)
        prompt_hint = max(110, int(budget * 0.72))

        if agg.is_sufficient and diag.intent != "definition_followup":
            diag.decision = "direct_kb"
            return AnswerPlan(
                diagnostics=diag,
                evidence=agg.selected,
                answer_type="kb_grounded",
                use_llm=False,
                decision="direct_kb",
                kb_answer=agg.answer,
                reason=agg.reason or "KB evidence sufficient",
                token_budget=budget,
                answer_length_resolved=resolved_len,
                aggregation=agg,
                latency=lat,
            )

        topic_hint = (req.topic_hint or "").strip() or (
            agg.selected[0].topic
            if agg.selected and agg.selected[0].topic
            else (
                diag.candidates[0].topic
                if diag.candidates and diag.candidates[0].topic
                else None
            )
        )

        if not agg.selected:
            diag.decision = "llm_only"
            return AnswerPlan(
                diagnostics=diag,
                evidence=[],
                answer_type="llm_generated",
                use_llm=True,
                decision="llm_only",
                kb_answer="",
                messages=build_messages(
                    question,
                    diag.intent,
                    diag.concepts,
                    [],
                    personal=req.personal_context if req.include_personal_context else None,
                    max_tokens_hint=prompt_hint,
                    raw_transcript=diag.original,
                    topic_hint=topic_hint,
                    max_evidence=self.settings.context_limit,
                ),
                reason=agg.reason or "no relevant evidence",
                token_budget=budget,
                answer_length_resolved=resolved_len,
                aggregation=agg,
                latency=lat,
            )

        # Partial / incomplete — LLM with only contributing selected evidence
        diag.decision = "hybrid"
        return AnswerPlan(
            diagnostics=diag,
            evidence=agg.selected,
            answer_type="hybrid",
            use_llm=True,
            decision="hybrid",
            kb_answer=agg.answer,
            messages=build_messages(
                question,
                diag.intent,
                diag.concepts,
                agg.selected,
                personal=req.personal_context if req.include_personal_context else None,
                max_tokens_hint=budget,
                raw_transcript=diag.original,
                topic_hint=topic_hint,
                max_evidence=self.settings.context_limit,
            ),
            reason=agg.reason or "KB partial coverage — LLM synthesis",
            token_budget=budget,
            answer_length_resolved=resolved_len,
            aggregation=agg,
            latency=lat,
        )

    def plan_meta(self, plan: AnswerPlan) -> dict[str, Any]:
        agg = plan.aggregation
        lat = plan.latency
        meta: dict[str, Any] = {
            "event": "meta",
            "answer_type": plan.answer_type,
            "use_llm": plan.use_llm,
            "decision": plan.decision,
            "reason": plan.reason,
            "token_budget": plan.token_budget,
            "answer_length_resolved": plan.answer_length_resolved,
            "sources": [c.model_dump() for c in plan.evidence],
            "diagnostics": plan.diagnostics.model_dump(),
            # KB text ready immediately when sufficient (and as draft for hybrid UI)
            "answer": plan.kb_answer if not plan.use_llm else "",
        }
        if lat is not None:
            meta["request_id"] = lat.request_id
            meta["latency"] = lat.snapshot()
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

    def _finish_latency(
        self,
        plan: AnswerPlan,
        *,
        provider: str = "",
        model: str = "",
        generation_ms: Optional[float] = None,
    ) -> tuple[Optional[str], Optional[dict[str, Any]]]:
        d = plan.diagnostics
        d.llm_provider = provider
        d.llm_model = model
        if log.isEnabledFor(logging.DEBUG):
            methods = d.methods or {}
            log.debug(
                "retrieval_diag original=%r normalized=%r intent=%s concepts=%s "
                "aliases=%s fts=%s dense=%s exact_id=%s exact_kind=%s "
                "selected=%s rejection=%r decision=%s provider=%s model=%s",
                d.original,
                d.normalized_transcript or d.normalized,
                d.intent,
                d.concepts,
                d.matched_aliases,
                methods.get("fts", 0),
                methods.get("dense", 0),
                d.exact_match_id or "-",
                d.exact_match_kind or "-",
                d.selected_evidence_ids,
                d.rejection_reason or "-",
                plan.decision,
                provider or "-",
                model or "-",
            )
        lat = plan.latency
        if lat is None:
            return None, None
        if generation_ms is not None:
            lat.set_duration("generation_ms", generation_ms)
        lat.mark("answer_complete")
        lat.log_structured(
            decision=plan.decision,
            answer_type=plan.answer_type,
            use_llm=plan.use_llm,
            provider=provider,
            model=model,
        )
        return lat.request_id, lat.snapshot()

    async def ask(self, req: AskRequest) -> AskResponse:
        plan = self.plan(req)
        if not plan.use_llm:
            rid, snap = self._finish_latency(plan, generation_ms=0.0)
            return AskResponse(
                answer=plan.kb_answer,
                answer_type="kb_grounded",
                diagnostics=plan.diagnostics,
                sources=plan.evidence,
                generation_ms=0.0,
                request_id=rid,
                latency=snap,
            )

        overrides = self._overrides(req)
        preferred = self._mode(req)
        if plan.latency:
            plan.latency.mark("llm_request_sent")
        # Short-TTL LRU: same question + evidence ids
        cache_key = None
        if isinstance(self.llm, LlmOrchestrator):
            from app.llm.registry import AnswerLruCache

            cache_key = AnswerLruCache.make_key(
                plan.diagnostics.normalized_transcript or req.question,
                [c.id for c in plan.evidence],
            )
            hit = self.llm.registry.cache.get(cache_key)
            if hit is not None:
                rid, snap = self._finish_latency(
                    plan, provider=hit.provider, model=hit.model, generation_ms=0.0
                )
                return AskResponse(
                    answer=hit.answer,
                    answer_type=plan.answer_type,
                    diagnostics=plan.diagnostics,
                    sources=plan.evidence,
                    generation_ms=0.0,
                    llm_provider=hit.provider,
                    llm_model=hit.model,
                    llm_preferred_mode=preferred,
                    request_id=rid,
                    latency=snap,
                )
        t0 = time.perf_counter()
        try:
            kwargs: dict[str, Any] = {
                "max_tokens": plan.token_budget,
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
            rid, snap = self._finish_latency(plan, provider="", model="")
            if plan.decision == "hybrid" and plan.kb_answer:
                return AskResponse(
                    answer=plan.kb_answer,
                    answer_type="kb_grounded",
                    diagnostics=plan.diagnostics,
                    sources=plan.evidence,
                    error=f"LLM failed ({e}); showing best KB evidence",
                    llm_preferred_mode=preferred,
                    request_id=rid,
                    latency=snap,
                )
            return AskResponse(
                answer="",
                answer_type="error",
                diagnostics=plan.diagnostics,
                sources=plan.evidence,
                error=f"LLM failed: {e}",
                llm_preferred_mode=preferred,
                request_id=rid,
                latency=snap,
            )
        gen_ms = (time.perf_counter() - t0) * 1000
        # Non-stream complete: first token ≈ full response arrival
        if plan.latency and (text or "").strip():
            plan.latency.mark("first_token")
        meta = getattr(self.llm, "last_meta", None)
        used_fb = bool(getattr(meta, "used_fallback", False)) if meta else None
        primary_ms = getattr(meta, "primary_ms", None) if meta else None
        fallback_ms = getattr(meta, "fallback_ms", None) if meta else None
        pref_mode = getattr(meta, "preferred_mode", None) or preferred
        rid, snap = self._finish_latency(
            plan,
            provider=str(provider or ""),
            model=str(model or ""),
            generation_ms=gen_ms,
        )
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
                    request_id=rid,
                    latency=snap,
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
                request_id=rid,
                latency=snap,
            )
        if (
            cache_key
            and isinstance(self.llm, LlmOrchestrator)
            and (text or "").strip()
        ):
            self.llm.registry.cache.put(
                cache_key,
                text,
                provider=str(provider or ""),
                model=str(model or ""),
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
            request_id=rid,
            latency=snap,
        )

    async def stream_events(self, req: AskRequest) -> AsyncIterator[dict[str, Any]]:
        plan = self.plan(req)
        yield self.plan_meta(plan)
        if not plan.use_llm:
            rid, snap = self._finish_latency(plan, generation_ms=0.0)
            yield {
                "event": "done",
                "answer_type": plan.answer_type,
                "request_id": rid,
                "latency": snap,
            }
            return

        overrides = self._overrides(req)
        yielded = 0
        t0 = time.perf_counter()
        if plan.latency:
            plan.latency.mark("llm_request_sent")
        try:
            kwargs: dict[str, Any] = {
                "max_tokens": plan.token_budget,
                "temperature": self.settings.llm_temperature,
                "mode": self._mode(req),
            }
            if isinstance(self.llm, LlmOrchestrator):
                kwargs["overrides"] = overrides
            async for tok in self.llm.stream(plan.messages, **kwargs):
                yielded += 1
                if yielded == 1 and plan.latency:
                    plan.latency.mark("first_token")
                yield {"event": "token", "token": tok}
            gen_ms = (time.perf_counter() - t0) * 1000
            meta = getattr(self.llm, "last_meta", None)
            rid, snap = self._finish_latency(
                plan,
                provider=str(getattr(meta, "provider", "") or ""),
                model=str(getattr(meta, "model", "") or ""),
                generation_ms=gen_ms,
            )
            done: dict[str, Any] = {
                "event": "done",
                "answer_type": plan.answer_type,
                "request_id": rid,
                "latency": snap,
            }
            if meta is not None:
                done["llm_provider"] = meta.provider
                done["llm_model"] = meta.model
                done["used_fallback"] = meta.used_fallback
                done["llm_preferred_mode"] = meta.preferred_mode
                done["llm_primary_ms"] = meta.primary_ms
                done["llm_fallback_ms"] = meta.fallback_ms
            yield done
        except Exception as e:  # noqa: BLE001
            gen_ms = (time.perf_counter() - t0) * 1000
            rid, snap = self._finish_latency(plan, generation_ms=gen_ms)
            err_ev: dict[str, Any] = {
                "event": "error",
                "error": str(e),
                "partial": yielded > 0,
                "request_id": rid,
                "latency": snap,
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
