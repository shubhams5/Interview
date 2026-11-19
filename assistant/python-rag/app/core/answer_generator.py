from __future__ import annotations

import time
from typing import AsyncIterator

from app.config import Settings
from app.core.retrieval_engine import RetrievalEngine
from app.llm.llama_cpp_client import LocalLlmClient
from app.llm.prompts import build_messages
from app.schemas.retrieval import AskRequest, AskResponse, Candidate


TOKEN_BUDGET = {"quick": 80, "balanced": 140, "detailed": 250}


class AnswerGenerator:
    def __init__(self, engine: RetrievalEngine, llm: LocalLlmClient, settings: Settings):
        self.engine = engine
        self.llm = llm
        self.settings = settings

    def retrieve_only(self, question: str):
        return self.engine.search(question)

    async def ask(self, req: AskRequest) -> AskResponse:
        diag = self.engine.search(req.question)
        evidence = [*diag.primary, *diag.supporting]
        answer_type = "hybrid" if evidence else "llm_generated"
        if evidence and diag.intent in ("definition",) and len(evidence) == 1 and evidence[0].score > 0.8:
            # Strong single hit — can return KB text directly
            return AskResponse(
                answer=evidence[0].answer,
                answer_type="kb_grounded",
                diagnostics=diag,
                sources=evidence,
                generation_ms=0.0,
            )

        messages = build_messages(
            req.question,
            diag.intent,
            diag.concepts,
            evidence,
            personal=req.personal_context if req.include_personal_context else None,
            max_tokens_hint=TOKEN_BUDGET.get(req.answer_length, 140),
        )
        t0 = time.perf_counter()
        try:
            text = await self.llm.complete(
                messages,
                max_tokens=TOKEN_BUDGET.get(req.answer_length, 140),
                temperature=self.settings.llm_temperature,
            )
        except Exception as e:  # noqa: BLE001
            if evidence:
                return AskResponse(
                    answer=evidence[0].answer,
                    answer_type="kb_grounded",
                    diagnostics=diag,
                    sources=evidence,
                    error=f"LLM failed ({e}); showing best KB evidence",
                )
            return AskResponse(
                answer="",
                answer_type="error",
                diagnostics=diag,
                sources=[],
                error=f"LLM failed: {e}",
            )
        gen_ms = (time.perf_counter() - t0) * 1000
        if not text.strip():
            if evidence:
                return AskResponse(
                    answer=evidence[0].answer,
                    answer_type="kb_grounded",
                    diagnostics=diag,
                    sources=evidence,
                    generation_ms=gen_ms,
                    error="Empty LLM response — kept KB evidence",
                )
            return AskResponse(
                answer="",
                answer_type="error",
                diagnostics=diag,
                sources=[],
                generation_ms=gen_ms,
                error="Empty LLM response",
            )
        return AskResponse(
            answer=text,
            answer_type=answer_type,
            diagnostics=diag,
            sources=evidence,
            generation_ms=gen_ms,
        )

    async def stream_ask(self, req: AskRequest) -> AsyncIterator[str]:
        diag = self.engine.search(req.question)
        evidence = [*diag.primary, *diag.supporting]
        messages = build_messages(
            req.question,
            diag.intent,
            diag.concepts,
            evidence,
            personal=req.personal_context if req.include_personal_context else None,
            max_tokens_hint=TOKEN_BUDGET.get(req.answer_length, 140),
        )
        async for tok in self.llm.stream_chat(
            messages,
            max_tokens=TOKEN_BUDGET.get(req.answer_length, 140),
            temperature=self.settings.llm_temperature,
        ):
            yield tok
