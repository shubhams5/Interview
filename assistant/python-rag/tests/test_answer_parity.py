from __future__ import annotations

import asyncio
from typing import Any, AsyncIterator, Optional

from app.core.answer_generator import AnswerGenerator, should_use_kb_fast_path
from app.core.reranker import CrossEncoderReranker
from app.core.retrieval_engine import RetrievalEngine
from app.embeddings.embedding_service import EmbeddingService
from app.llm.providers.base import ProviderResult
from app.schemas.knowledge import KnowledgeRecordIn
from app.schemas.retrieval import AskRequest, Candidate, RetrievalDiagnostics


class FakeLlm:
    def __init__(self):
        self.complete_calls = 0
        self.stream_calls = 0
        self.last_meta = None

    async def complete(
        self,
        messages,
        *,
        max_tokens: int = 200,
        temperature: float = 0.2,
        mode: Any = None,
        overrides: Any = None,
    ) -> ProviderResult:
        self.complete_calls += 1
        return ProviderResult(text="LLM ANSWER", provider="fake", model="fake")

    async def stream(
        self,
        messages,
        *,
        max_tokens: int = 200,
        temperature: float = 0.2,
        mode: Any = None,
        overrides: Any = None,
    ) -> AsyncIterator[str]:
        self.stream_calls += 1
        yield "LLM "
        yield "STREAM"


def _engine(repo, settings):
    return RetrievalEngine(
        repo,
        settings,
        EmbeddingService("x", enabled=False),
        CrossEncoderReranker("y", enabled=False),
    )


def test_plan_shared_between_ask_and_stream(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="What is a closure?",
                answer="A function that captures lexical scope.",
                topic="JavaScript",
            )
        ]
    )
    repo.rebuild_fts()
    llm = FakeLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    req = AskRequest(question="What is a closure?", answer_length="quick")

    plan = gen.plan(req)

    async def run():
        resp = await gen.ask(req)
        events = [ev async for ev in gen.stream_events(req)]
        return resp, events

    resp, events = asyncio.run(run())
    assert events[0]["event"] == "meta"
    assert events[0]["use_llm"] is plan.use_llm
    assert events[0]["answer_type"] == plan.answer_type
    assert resp.answer_type == plan.answer_type or resp.answer_type == "error"
    assert events[0]["diagnostics"]["intent"] == plan.diagnostics.intent
    assert events[0]["diagnostics"]["intent"] == resp.diagnostics.intent
    if plan.use_llm is False:
        assert llm.complete_calls == 0
        assert resp.answer_type == "kb_grounded"
        assert "lexical" in resp.answer.lower() or "function" in resp.answer.lower()
        assert any(ev.get("event") == "done" for ev in events)


def test_empty_kb_both_paths_plan_llm(repo, settings):
    llm = FakeLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    req = AskRequest(question="Totally unknown xyzzy question?", answer_length="quick")

    async def run():
        plan = gen.plan(req)
        resp = await gen.ask(req)
        events = [ev async for ev in gen.stream_events(req)]
        return plan, resp, events

    plan, resp, events = asyncio.run(run())
    assert plan.use_llm is True
    assert events[0]["use_llm"] is True
    assert events[0]["answer_type"] == plan.answer_type


def test_should_use_kb_fast_path_rules():
    diag = RetrievalDiagnostics(
        original="What is X?",
        normalized="what is x?",
        intent="definition",
        concepts=["x"],
        candidates=[],
        primary=[],
        supporting=[],
        rejected=[],
        retrieval_ms=1,
        exact_match_id="1",
        exact_match_kind="canonical",
    )
    strong = Candidate(
        id="1",
        question="What is X?",
        answer="X is Y.",
        topic="T",
        score=0.95,
        method="exact",
        scores={"exact": 1.0, "fts": 1.0, "rrf": 0.02},
    )
    ok, _ = should_use_kb_fast_path(diag, [strong])
    assert ok is True
    ok2, _ = should_use_kb_fast_path(diag, [])
    assert ok2 is False


def test_auto_answer_length_and_200_word_question_not_truncated(repo, settings):
    seen: list[tuple[list[dict[str, str]], int]] = []

    class CaptureLlm(FakeLlm):
        async def complete(self, messages, *, max_tokens=200, temperature=0.2, mode=None, overrides=None):
            seen.append((messages, max_tokens))
            return await super().complete(messages, max_tokens=max_tokens, temperature=temperature, mode=mode, overrides=overrides)

        async def stream(self, messages, *, max_tokens=200, temperature=0.2, mode=None, overrides=None):
            seen.append((messages, max_tokens))
            async for tok in super().stream(messages, max_tokens=max_tokens, temperature=temperature, mode=mode, overrides=overrides):
                yield tok

    gen = AnswerGenerator(_engine(repo, settings), CaptureLlm(), settings)
    words = [f"segmentword{i}" for i in range(1, 201)]
    q200 = f"Suppose you are designing a platform where {' '.join(words)} how would you scale it?"
    assert len(q200.split()) >= 200

    async def run():
        req = AskRequest(question=q200, answer_length="auto")
        resp = await gen.ask(req)
        events = [ev async for ev in gen.stream_events(req)]
        return resp, events

    resp, events = asyncio.run(run())
    assert resp.answer == "LLM ANSWER"
    assert len(seen) == 2
    for msgs, max_tok in seen:
        user_msg = msgs[-1]["content"]
        assert "segmentword1 " in user_msg
        assert "segmentword100 " in user_msg
        assert "segmentword200" in user_msg
        assert "how would you scale it?" in user_msg
        assert max_tok == 800
    assert events[0]["token_budget"] == 800
    assert events[0]["answer_length_resolved"] == "detailed"
