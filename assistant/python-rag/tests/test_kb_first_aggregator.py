"""KB-first aggregator + planner regressions. No live LLM / models."""

from __future__ import annotations

import asyncio
import json
from pathlib import Path

from app.config import Settings
from app.core.answer_generator import AnswerGenerator
from app.core.kb_answer_aggregator import aggregate_kb_answer
from app.core.reranker import CrossEncoderReranker
from app.core.retrieval_engine import RetrievalEngine
from app.embeddings.embedding_service import EmbeddingService
from app.llm.providers.base import ProviderResult
from app.schemas.knowledge import KnowledgeRecordIn
from app.schemas.retrieval import AskRequest
from app.storage.database import connect, init_db
from app.storage.repository import KnowledgeRepository


EVENT_LOOP_ID = "javascript-javascript-execution-1d1i8pa"


class TrackingLlm:
    def __init__(self):
        self.complete_calls = 0
        self.stream_calls = 0

    async def complete(self, messages, *, max_tokens=200, temperature=0.2, mode=None, overrides=None):
        self.complete_calls += 1
        return ProviderResult(text="LLM SHOULD NOT RUN", provider="fake", model="fake")

    async def stream(self, messages, *, max_tokens=200, temperature=0.2, mode=None, overrides=None):
        self.stream_calls += 1
        yield "NO"


def _engine(repo, settings):
    return RetrievalEngine(
        repo,
        settings,
        EmbeddingService("x", enabled=False),
        CrossEncoderReranker("y", enabled=False),
    )


def _load_v2_subset(repo: KnowledgeRepository, predicates) -> None:
    path = Path(__file__).resolve().parents[3] / "data" / "questions.v2.json"
    rows = json.loads(path.read_text(encoding="utf-8"))
    ins = []
    for r in rows:
        q = r.get("question") or ""
        a = r.get("answer") or ""
        if not q or not a:
            continue
        if any(p(r) for p in predicates):
            ins.append(
                KnowledgeRecordIn(
                    id=r.get("id"),
                    question=q,
                    answer=a,
                    topic=r.get("topic") or "Imported",
                    aliases=list(r.get("aliases") or []),
                    tags=list(r.get("tags") or []),
                    origin="bundled",
                )
            )
    repo.upsert_many(ins)
    repo.rebuild_fts()


def _seed_event_loop_family(repo: KnowledgeRepository) -> None:
    def want(r):
        blob = f"{r.get('question','')} {r.get('answer','')}".lower()
        return (
            "event loop" in blob
            or "call stack" in blob
            or "libuv" in blob
            or "nexttick" in blob.lower()
            or "setimmediate" in blob.lower()
        )

    _load_v2_subset(repo, [want])


def test_exact_event_loop_zero_llm(repo, settings):
    _seed_event_loop_family(repo)
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    resp = asyncio.run(gen.ask(AskRequest(question="What is event loop?")))
    assert resp.answer_type == "kb_grounded"
    assert llm.complete_calls == 0
    assert "event loop" in resp.answer.lower()


def test_js_paraphrase_kb_zero_llm(repo, settings):
    _seed_event_loop_family(repo)
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    resp = asyncio.run(
        gen.ask(AskRequest(question="Explain event loop in JavaScript"))
    )
    assert resp.answer_type == "kb_grounded"
    assert llm.complete_calls == 0


def test_node_event_loop_aggregates_kb_when_node_records_present(repo, settings):
    _seed_event_loop_family(repo)
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    plan = gen.plan(AskRequest(question="How does Node.js event loop work?"))
    # libuv / nextTick provide Node-specific evidence → KB-first
    assert plan.decision == "direct_kb"
    assert plan.use_llm is False
    assert any("libuv" in (c.question + c.answer).lower() or "nexttick" in (c.question + c.answer).lower() or "node" in (c.topic or "").lower() for c in plan.evidence)
    resp = asyncio.run(gen.ask(AskRequest(question="How does Node.js event loop work?")))
    assert resp.answer_type == "kb_grounded"
    assert llm.complete_calls == 0
    assert len(resp.sources) >= 1


def test_comparison_aggregates_without_llm(repo, settings):
    _seed_event_loop_family(repo)
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    resp = asyncio.run(
        gen.ask(
            AskRequest(
                question="What is the difference between event loop and call stack?"
            )
        )
    )
    assert resp.answer_type == "kb_grounded"
    assert llm.complete_calls == 0
    assert "call stack" in resp.answer.lower()


def test_dedupe_overlapping_answers(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="a1",
                question="Explain Event Loop.",
                answer="The event loop drains the call stack queues.",
                topic="JavaScript",
                aliases=["What is event loop?"],
            ),
            KnowledgeRecordIn(
                id="a2",
                question="What is the event loop?",
                answer="The event loop drains the call stack queues.",
                topic="JavaScript",
            ),
        ]
    )
    repo.rebuild_fts()
    gen = AnswerGenerator(_engine(repo, settings), TrackingLlm(), settings)
    plan = gen.plan(AskRequest(question="What is event loop?"))
    assert plan.use_llm is False
    # Deduped — not both identical answers pasted twice
    assert plan.kb_answer.count("drains the call stack queues") == 1


def test_react_hooks_kb(repo, settings):
    def want(r):
        return "hook" in (r.get("question") or "").lower() and (r.get("topic") or "") == "React"

    _load_v2_subset(repo, [want])
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    plan = gen.plan(AskRequest(question="What are React Hooks?"))
    assert plan.decision == "direct_kb"
    assert llm.complete_calls == 0


def test_nestjs_di_kb(repo, settings):
    def want(r):
        q = (r.get("question") or "").lower()
        return "dependency injection" in q or (r.get("topic") == "NestJS" and "injection" in q)

    _load_v2_subset(repo, [want])
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    plan = gen.plan(AskRequest(question="What is dependency injection in NestJS?"))
    assert plan.use_llm is False or plan.evidence  # prefer KB
    if plan.use_llm is False:
        body = plan.kb_answer.lower()
        # Actual KB wording uses "DI container" / coupling — not the substring "inject"
        assert (
            "di" in body
            or "coupling" in body
            or "dependenc" in body
            or "container" in body
        )
        assert plan.evidence  # attributed sources retained


def test_jwt_kb(repo, settings):
    def want(r):
        return "jwt" in (r.get("question") or "").lower()

    _load_v2_subset(repo, [want])
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    plan = gen.plan(AskRequest(question="Explain JWT flow."))
    assert plan.decision == "direct_kb"
    assert plan.use_llm is False


def test_sql_vs_mongo_kb(repo, settings):
    def want(r):
        q = (r.get("question") or "").lower()
        return "mongodb" in q or "postgresql" in q

    _load_v2_subset(repo, [want])
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    plan = gen.plan(AskRequest(question="PostgreSQL vs MongoDB?"))
    # Should retrieve comparison record; KB preferred when covered
    assert plan.evidence or plan.decision == "direct_kb"


def test_k8s_no_event_loop_pollution(repo, settings):
    _seed_event_loop_family(repo)

    def want(r):
        return (r.get("topic") or "") == "DevOps" or "kubernetes" in (
            r.get("question") or ""
        ).lower()

    _load_v2_subset(repo, [want])
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    plan = gen.plan(AskRequest(question="Explain Kubernetes pod scheduling"))
    assert EVENT_LOOP_ID not in {c.id for c in plan.evidence}
    # Incomplete pod-scheduling coverage → hybrid/llm, never event-loop KB dump
    if plan.decision == "direct_kb":
        assert "event loop" not in plan.kb_answer.lower()
        assert "pod" in plan.kb_answer.lower() or "kubernetes" in plan.kb_answer.lower()
    else:
        assert plan.decision in ("hybrid", "llm_only")


def test_insufficient_triggers_llm(repo, settings):
    # Empty KB
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    plan = gen.plan(AskRequest(question="Totally unknown xyzzy quantum foam?"))
    assert plan.use_llm is True
    assert plan.decision == "llm_only"
    assert plan.evidence == []


def test_stream_parity_sufficient_kb(repo, settings):
    _seed_event_loop_family(repo)
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    req = AskRequest(question="What is event loop?")

    async def run():
        plan = gen.plan(req)
        resp = await gen.ask(req)
        events = [ev async for ev in gen.stream_events(req)]
        return plan, resp, events

    plan, resp, events = asyncio.run(run())
    assert plan.use_llm is False
    assert events[0]["use_llm"] is False
    assert events[0]["answer"]
    assert resp.answer_type == "kb_grounded"
    assert llm.complete_calls == 0
    assert llm.stream_calls == 0


def test_aggregator_diagnostics_fields(repo, settings):
    _seed_event_loop_family(repo)
    eng = _engine(repo, settings)
    diag = eng.search("What is the difference between event loop and call stack?")
    agg = aggregate_kb_answer(diag, [*diag.primary, *diag.supporting])
    assert agg.is_sufficient is True
    assert agg.primary_source_id
    assert agg.source_ids
    assert "covered" in agg.coverage


def test_subtopic_comparison_does_not_hijack_react_vs_nextjs(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="subtopic-router-cmp",
                question="What are the differences between page router and app router in nextjs?",
                answer="Next.js provides Page Router and App Router.",
                topic="Next.js",
                tags=["nextjs", "react"],
            ),
            KnowledgeRecordIn(
                id="nextjs-def",
                question="What is Next.js?",
                answer="Next.js is a full-stack React framework.",
                topic="Next js",
                tags=["Next.js", "React"],
            ),
            KnowledgeRecordIn(
                id="react-def",
                question="What is React?",
                answer="React is a declarative JavaScript library for UIs.",
                topic="React",
                tags=["React"],
            ),
        ]
    )
    repo.rebuild_fts()
    eng = _engine(repo, settings)
    diag = eng.search("What is the difference between the React and Next.js React?")
    agg = aggregate_kb_answer(diag, [*diag.primary, *diag.supporting, *diag.rejected])
    selected_ids = {c.id for c in agg.selected}
    assert "subtopic-router-cmp" not in selected_ids
    assert {"nextjs-def", "react-def"}.issubset(selected_ids)
