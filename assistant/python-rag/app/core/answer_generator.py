from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Any, AsyncIterator, Literal, Optional, Protocol

from app.config import Settings
from app.core.retrieval_engine import RetrievalEngine
from app.llm.prompts import build_messages
from app.llm.providers.orchestrator import LlmOrchestrator, ProviderMode
from app.schemas.retrieval import AskRequest, AskResponse, Candidate, RetrievalDiagnostics


TOKEN_BUDGET = {"quick": 80, "balanced": 140, "detailed": 250}

AnswerType = Literal["kb_grounded", "hybrid", "llm_generated", "error"]


class LlmBackend(Protocol):
    async def complete(
        self, messages: list[dict[str, str]], *, max_tokens: int = 250, temperature: float = 0.2, mode: Any = None
    ) -> Any: ...

    def stream(
        self, messages: list[dict[str, str]], *, max_tokens: int = 250, temperature: float = 0.2, mode: Any = None
    ) -> AsyncIterator[str]: ...


@dataclass
class AnswerPlan:
    """Shared decision for sync ask and streaming — one retrieval, one policy."""

    diagnostics: RetrievalDiagnostics
    evidence: list[Candidate]
    answer_type: AnswerType
    use_llm: bool
    kb_answer: str = ""
    messages: list[dict[str, str]] = field(default_factory=list)
    reason: str = ""


def should_use_kb_fast_path(
    diagnostics: RetrievalDiagnostics, evidence: list[Candidate]
) -> tuple[bool, str]:
    if not evidence:
        return False, "no evidence"
    top = evidence[0]
    if not (top.answer or "").strip():
        return False, "empty evidence answer"
    if (
        diagnostics.intent == "definition"
        and len(evidence) == 1
        and float(top.score) > 0.8
    ):
        return True, "definition + single high-score evidence"
    if diagnostics.intent in ("definition", "general"):
        rrf = float(top.scores.get("rrf", 0.0))
        fts = float(top.scores.get("fts", 0.0))
        if float(top.score) >= 0.9 and fts >= 0.45 and rrf > 0:
            return True, "high FTS/RRF definition-like match"
    return False, "needs LLM synthesis or weak match"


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

    def plan(self, req: AskRequest) -> AnswerPlan:
        diag = self.engine.search(req.question)
        evidence = [*diag.primary, *diag.supporting]
        fast, reason = should_use_kb_fast_path(diag, evidence)
        if fast:
            return AnswerPlan(
                diagnostics=diag,
                evidence=evidence,
                answer_type="kb_grounded",
                use_llm=False,
                kb_answer=evidence[0].answer,
                reason=reason,
            )
        answer_type: AnswerType = "hybrid" if evidence else "llm_generated"
        messages = build_messages(
            req.question,
            diag.intent,
            diag.concepts,
            evidence,
            personal=req.personal_context if req.include_personal_context else None,
            max_tokens_hint=TOKEN_BUDGET.get(req.answer_length, 140),
        )
        return AnswerPlan(
            diagnostics=diag,
            evidence=evidence,
            answer_type=answer_type,
            use_llm=True,
            kb_answer=evidence[0].answer if evidence else "",
            messages=messages,
            reason="llm with evidence" if evidence else "llm without evidence",
        )

    def plan_meta(self, plan: AnswerPlan) -> dict[str, Any]:
        return {
            "event": "meta",
            "answer_type": plan.answer_type,
            "use_llm": plan.use_llm,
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

        # Apply per-request model overrides on orchestrator when available
        if isinstance(self.llm, LlmOrchestrator):
            self.llm.configure(
                openrouter_model=req.openrouter_model,
                ollama_model=req.ollama_model,
                ollama_base_url=req.ollama_base_url,
            )

        t0 = time.perf_counter()
        try:
            result = await self.llm.complete(
                plan.messages,
                max_tokens=TOKEN_BUDGET.get(req.answer_length, 140),
                temperature=self.settings.llm_temperature,
                mode=self._mode(req),
            )
            # Support both ProviderResult and plain str (tests)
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
            if plan.evidence:
                return AskResponse(
                    answer=plan.kb_answer,
                    answer_type="kb_grounded",
                    diagnostics=plan.diagnostics,
                    sources=plan.evidence,
                    error=f"LLM failed ({e}); showing best KB evidence",
                )
            return AskResponse(
                answer="",
                answer_type="error",
                diagnostics=plan.diagnostics,
                sources=[],
                error=f"LLM failed: {e}",
            )
        gen_ms = (time.perf_counter() - t0) * 1000
        if err and not text.strip():
            if plan.evidence:
                return AskResponse(
                    answer=plan.kb_answer,
                    answer_type="kb_grounded",
                    diagnostics=plan.diagnostics,
                    sources=plan.evidence,
                    generation_ms=gen_ms,
                    error=f"LLM failed ({err}); showing best KB evidence",
                    llm_provider=provider,
                    llm_model=model,
                )
            return AskResponse(
                answer="",
                answer_type="error",
                diagnostics=plan.diagnostics,
                sources=[],
                generation_ms=gen_ms,
                error=f"LLM failed: {err}",
                llm_provider=provider,
                llm_model=model,
            )
        if not text.strip():
            if plan.evidence:
                return AskResponse(
                    answer=plan.kb_answer,
                    answer_type="kb_grounded",
                    diagnostics=plan.diagnostics,
                    sources=plan.evidence,
                    generation_ms=gen_ms,
                    error="Empty LLM response — kept KB evidence",
                    llm_provider=provider,
                    llm_model=model,
                )
            return AskResponse(
                answer="",
                answer_type="error",
                diagnostics=plan.diagnostics,
                sources=[],
                generation_ms=gen_ms,
                error="Empty LLM response",
                llm_provider=provider,
                llm_model=model,
            )
        return AskResponse(
            answer=text,
            answer_type=plan.answer_type,
            diagnostics=plan.diagnostics,
            sources=plan.evidence,
            generation_ms=gen_ms,
            llm_provider=provider,
            llm_model=model,
        )

    async def stream_events(self, req: AskRequest) -> AsyncIterator[dict[str, Any]]:
        plan = self.plan(req)
        yield self.plan_meta(plan)
        if not plan.use_llm:
            yield {"event": "done", "answer_type": plan.answer_type}
            return
        if isinstance(self.llm, LlmOrchestrator):
            self.llm.configure(
                openrouter_model=req.openrouter_model,
                ollama_model=req.ollama_model,
                ollama_base_url=req.ollama_base_url,
            )
        try:
            async for tok in self.llm.stream(
                plan.messages,
                max_tokens=TOKEN_BUDGET.get(req.answer_length, 140),
                temperature=self.settings.llm_temperature,
                mode=self._mode(req),
            ):
                yield {"event": "token", "token": tok}
            meta = getattr(self.llm, "last_meta", None)
            done: dict[str, Any] = {"event": "done", "answer_type": plan.answer_type}
            if meta is not None:
                done["llm_provider"] = meta.provider
                done["llm_model"] = meta.model
                done["used_fallback"] = meta.used_fallback
            yield done
        except Exception as e:  # noqa: BLE001
            yield {
                "event": "error",
                "error": str(e),
                "fallback_answer": plan.kb_answer or "",
            }

    async def stream_ask(self, req: AskRequest) -> AsyncIterator[str]:
        async for ev in self.stream_events(req):
            if ev.get("event") == "meta" and not ev.get("use_llm"):
                ans = (ev.get("answer") or "").strip()
                if ans:
                    yield ans
            elif ev.get("event") == "token":
                yield str(ev.get("token") or "")
            elif ev.get("event") == "error":
                fb = (ev.get("fallback_answer") or "").strip()
                if fb:
                    yield fb
                else:
                    raise RuntimeError(ev.get("error") or "LLM stream failed")
