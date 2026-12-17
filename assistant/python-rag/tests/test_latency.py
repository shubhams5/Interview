"""Latency helper + AskResponse metadata keys (no live LLM)."""

from __future__ import annotations

import asyncio
import time

from app.core.answer_generator import AnswerGenerator
from app.core.latency import RequestLatency, assert_latency_keys, new_request_latency
from app.core.reranker import CrossEncoderReranker
from app.embeddings.embedding_service import EmbeddingService
from app.llm.providers.base import ProviderResult
from app.schemas.knowledge import KnowledgeRecordIn
from app.schemas.retrieval import AskRequest
from tests.test_kb_first_aggregator import TrackingLlm


def test_request_latency_marks_once():
    lat = new_request_latency()
    lat.mark("retrieval_done")
    first = lat.snapshot()["stages_ms"]["retrieval_done"]
    time.sleep(0.01)
    lat.mark("retrieval_done")
    second = lat.snapshot()["stages_ms"]["retrieval_done"]
    assert first == second
    lat.mark("answer_complete")
    snap = lat.snapshot()
    assert assert_latency_keys(snap) == []
    assert "answer_complete" in snap["stages_ms"]
    assert snap["request_id"]


def test_latency_log_has_no_transcript(caplog):
    import logging

    lat = RequestLatency(request_id="abc123")
    lat.mark("retrieval_done")
    lat.set_duration("retrieval_ms", 12.5)
    with caplog.at_level(logging.INFO, logger="rag.latency"):
        lat.log_structured(decision="direct_kb", answer_type="kb_grounded")
    assert caplog.records
    msg = caplog.records[-1].getMessage()
    assert "request_id=abc123" in msg
    assert "What is" not in msg
    assert "answer=" not in msg.lower() or "answer_type=" in msg


def test_ask_response_includes_latency_keys(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="lat-1",
                question="What is latency test topic?",
                answer="Latency test answer body.",
                topic="Test",
                aliases=["latency test topic"],
            )
        ]
    )
    repo.rebuild_fts()
    eng = __import__("app.core.retrieval_engine", fromlist=["RetrievalEngine"]).RetrievalEngine(
        repo,
        settings,
        EmbeddingService("x", enabled=False),
        CrossEncoderReranker("y", enabled=False),
    )
    gen = AnswerGenerator(eng, TrackingLlm(), settings)
    resp = asyncio.run(gen.ask(AskRequest(question="What is latency test topic?")))
    assert resp.request_id
    assert resp.latency
    missing = assert_latency_keys(resp.latency)
    assert missing == [], missing
    assert "retrieval_done" in resp.latency["stages_ms"]
    assert "answer_complete" in resp.latency["stages_ms"]
    assert "retrieval_ms" in resp.latency["durations_ms"]


def test_ask_llm_path_marks_llm_stages(repo, settings):
    class OkLlm(TrackingLlm):
        async def complete(self, messages, *, max_tokens=200, temperature=0.2, mode=None, overrides=None):
            self.complete_calls += 1
            return ProviderResult(text="Tokyo.", provider="fake", model="fake")

    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="lat-weak",
                question="Unrelated alpha beta",
                answer="No useful content here for quantum photosynthesis japan.",
                topic="Noise",
            )
        ]
    )
    repo.rebuild_fts()
    eng = __import__("app.core.retrieval_engine", fromlist=["RetrievalEngine"]).RetrievalEngine(
        repo,
        settings,
        EmbeddingService("x", enabled=False),
        CrossEncoderReranker("y", enabled=False),
    )
    gen = AnswerGenerator(eng, OkLlm(), settings)
    resp = asyncio.run(
        gen.ask(AskRequest(question="What is the capital of Japan?"))
    )
    assert resp.latency
    stages = resp.latency["stages_ms"]
    assert "retrieval_done" in stages
    assert "llm_request_sent" in stages
    assert "first_token" in stages
    assert "answer_complete" in stages
    assert resp.answer_type in ("llm_generated", "hybrid", "error")


def test_stream_done_includes_latency_keys(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="lat-stream",
                question="What is stream latency topic?",
                answer="Stream latency answer body.",
                topic="Test",
                aliases=["stream latency topic"],
            )
        ]
    )
    repo.rebuild_fts()
    eng = __import__("app.core.retrieval_engine", fromlist=["RetrievalEngine"]).RetrievalEngine(
        repo,
        settings,
        EmbeddingService("x", enabled=False),
        CrossEncoderReranker("y", enabled=False),
    )
    gen = AnswerGenerator(eng, TrackingLlm(), settings)

    async def _run():
        events = []
        async for ev in gen.stream_events(
            AskRequest(question="What is stream latency topic?")
        ):
            events.append(ev)
        return events

    events = asyncio.run(_run())
    assert events[0]["event"] == "meta"
    assert "request_id" in events[0]
    assert events[0]["latency"]
    done = next(e for e in events if e.get("event") == "done")
    assert done["request_id"]
    assert assert_latency_keys(done["latency"]) == []
    assert "answer_complete" in done["latency"]["stages_ms"]
