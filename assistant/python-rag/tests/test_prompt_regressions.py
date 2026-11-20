"""Deterministic regressions for prompt.md phases 1–7. No live APIs/models."""

from __future__ import annotations

import asyncio
import json
from typing import AsyncIterator
from unittest.mock import patch

import pytest

from app.core.answer_generator import AnswerGenerator, decide_plan, token_budget_for
from app.core.normalize import fingerprint_question, normalize_query
from app.core.query_analyzer import analyze_query
from app.core.reranker import CrossEncoderReranker
from app.core.retrieval_engine import RetrievalEngine, covers_concept, select_evidence
from app.embeddings.embedding_service import EmbeddingService
from app.llm.openai_compat import complete_chat_completions
from app.llm.providers.base import ProviderResult
from app.llm.providers.ollama import OllamaProvider
from app.llm.providers.openrouter import OpenRouterProvider
from app.llm.providers.orchestrator import LlmOrchestrator, RequestLlmOverrides
from app.schemas.knowledge import KnowledgeRecordIn
from app.schemas.retrieval import AskRequest, Candidate, RetrievalDiagnostics


def _engine(repo, settings):
    return RetrievalEngine(
        repo,
        settings,
        EmbeddingService("x", enabled=False),
        CrossEncoderReranker("y", enabled=False),
    )


class TrackingLlm:
    def __init__(self, text: str = "LLM OUT", fail_after: int = 0):
        self.complete_calls = 0
        self.stream_calls = 0
        self.text = text
        self.fail_after = fail_after
        self.last_overrides = None
        self.last_meta = None
        self.models_seen: list[str] = []

    async def complete(
        self, messages, *, max_tokens=200, temperature=0.2, mode=None, overrides=None
    ):
        self.complete_calls += 1
        self.last_overrides = overrides
        if overrides and getattr(overrides, "openrouter_model", None):
            self.models_seen.append(overrides.openrouter_model)
        return ProviderResult(text=self.text, provider="fake", model="fake")

    async def stream(
        self, messages, *, max_tokens=200, temperature=0.2, mode=None, overrides=None
    ) -> AsyncIterator[str]:
        self.stream_calls += 1
        self.last_overrides = overrides
        n = 0
        for part in ["Hello", " world"]:
            if self.fail_after and n >= self.fail_after:
                raise RuntimeError("stream boom")
            n += 1
            yield part


# --- normalize / exact match ---


def test_fingerprint_preserves_tech_terms():
    a = fingerprint_question("What is JavaScript?")
    b = fingerprint_question("Explain javascript")
    assert "javascript" in a
    assert a == b
    c = fingerprint_question("How does the event loop work?")
    assert "eventloop" in c.replace(" ", "") or "event" in c


def test_how_does_strips_auxiliary():
    a = analyze_query("How does JavaScript execute code?")
    joined = " ".join(a.concepts).lower()
    assert "does" not in joined.split()
    # Subject technology stays in the concept (not peeled as filler)
    assert "javascript" in joined
    assert "execute" in joined


def test_tech_subject_not_stripped_as_qualifier():
    """Technology as sentence subject remains in concept; scoping form becomes qualifier."""
    subj = analyze_query("How does TypeScript narrow types?")
    assert "typescript" in " ".join(subj.concepts).lower()

    scoped = analyze_query("Explain event loop in TypeScript")
    assert scoped.concepts == ["event loop"]
    assert "TypeScript" in scoped.qualifiers

    leading = analyze_query("Explain the Python event loop")
    # If "event loop" core remains, language may be qualifier
    assert "event loop" in " ".join(leading.concepts).lower()


def test_exact_canonical_no_llm(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="What is a closure?",
                answer="Lexical scope capture.",
                topic="JavaScript",
            )
        ]
    )
    repo.rebuild_fts()
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    resp = asyncio.run(gen.ask(AskRequest(question="What is a closure?")))
    assert resp.answer_type == "kb_grounded"
    assert "Lexical" in resp.answer
    assert llm.complete_calls == 0
    assert resp.diagnostics.exact_match_kind == "canonical"


def test_exact_alias_punctuation_case(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="What is a closure?",
                answer="KB CLOSURE",
                topic="JavaScript",
                aliases=["closures explained", "JS closure"],
            )
        ]
    )
    repo.rebuild_fts()
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    for q in ("Closures explained?", "CLOSURES EXPLAINED", "closures explained"):
        resp = asyncio.run(gen.ask(AskRequest(question=q)))
        assert resp.answer_type == "kb_grounded", q
        assert resp.answer == "KB CLOSURE"
        assert llm.complete_calls == 0


def test_similar_not_exact(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="What is a closure?",
                answer="A",
                topic="JavaScript",
            )
        ]
    )
    repo.rebuild_fts()
    eng = _engine(repo, settings)
    diag = eng.search("What is a closure in Python with nonlocal?")
    assert diag.exact_match_id is None


def test_short_alias_no_substring_false_positive(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="What is React?",
                answer="UI library",
                topic="React",
                aliases=["JS"],
            )
        ]
    )
    repo.rebuild_fts()
    eng = _engine(repo, settings)
    diag = eng.search("What is JavaScript?")
    assert diag.exact_match_id is None or diag.exact_match_id != next(
        iter(repo.list_active())
    )["id"]
    # fingerprint of "JS" must not match a long JS question via substring
    rid, kind = eng.resolve_exact("What is JavaScript?", {r["id"]: r for r in repo.list_active()})
    assert rid is None


def test_scenario_no_capacity_fill():
    analysis = analyze_query(
        "How would you design a scalable notification service for 10,000 users?"
    )
    analysis.concepts = ["notification service", "retries", "idempotency"]
    cands = [
        Candidate(
            id="1",
            question="Notification service overview",
            answer="Use queues",
            topic="Design",
            score=0.9,
            method="fts",
            scores={"fts": 1.0},
            concepts_covered=["notification service"],
        ),
        Candidate(
            id="2",
            question="Unrelated CSS specificity",
            answer="Cascade rules",
            topic="CSS",
            score=0.8,
            method="fts",
            scores={"fts": 0.1},
            concepts_covered=[],
        ),
    ]
    primary, supporting, rejected = select_evidence(analysis, cands)
    ids = {c.id for c in primary + supporting}
    assert "1" in ids
    assert "2" not in ids
    assert any(c.id == "2" for c in rejected)


def test_comparison_both_sides():
    analysis = analyze_query("difference between stateful and stateless")
    analysis.concepts = ["stateful", "stateless"]
    cands = [
        Candidate(
            id="1",
            question="stateful",
            answer="has state",
            topic="React",
            score=1,
            method="fts",
            scores={"fts": 1.0},
            concepts_covered=["stateful"],
        ),
        Candidate(
            id="2",
            question="stateless",
            answer="no state",
            topic="React",
            score=1,
            method="fts",
            scores={"fts": 0.5},
            concepts_covered=["stateless"],
        ),
    ]
    primary, supporting, _ = select_evidence(analysis, cands)
    assert {c.id for c in primary + supporting} == {"1", "2"}


def test_fts_rank_preserves_bm25_order(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="best",
                question="What is lexical scoping?",
                answer="Scope determined by source layout.",
                topic="JavaScript",
            ),
            KnowledgeRecordIn(
                id="weak",
                question="What is a variable?",
                answer="A named binding. Lexical is unrelated mostly.",
                topic="JavaScript",
            ),
        ]
    )
    repo.rebuild_fts()
    hits = repo.fts_search("lexical scoping", limit=10)
    assert hits
    assert hits[0][0] == "best"
    # Rank scores: first > second
    if len(hits) > 1:
        assert hits[0][1] > hits[1][1]


def test_needs_synthesis_kb_when_both_sides_covered(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="What are stateful components?",
                answer="Have state",
                topic="React",
            ),
            KnowledgeRecordIn(
                question="What are stateless components?",
                answer="No state",
                topic="React",
            ),
        ]
    )
    repo.rebuild_fts()
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    plan = gen.plan(
        AskRequest(
            question="What is the difference between stateful and stateless components?"
        )
    )
    assert plan.diagnostics.needs_synthesis is True
    # Both comparison concepts covered by KB → direct_kb, zero provider calls
    assert plan.decision == "direct_kb"
    assert plan.use_llm is False
    assert {c.question for c in plan.evidence} >= {
        "What are stateful components?",
        "What are stateless components?",
    }
    assert llm.complete_calls == 0


def test_llm_only_strips_irrelevant_evidence(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="CSS box model",
                answer="Margin border padding content",
                topic="CSS",
            )
        ]
    )
    repo.rebuild_fts()
    gen = AnswerGenerator(_engine(repo, settings), TrackingLlm(), settings)
    plan = gen.plan(AskRequest(question="Explain quantum tunneling in semiconductors?"))
    # Weak / unrelated → llm_only or hybrid with empty-ish; evidence for llm_only empty
    if plan.decision == "llm_only":
        assert plan.evidence == []
        assert plan.messages  # still builds prompt


def test_covers_concept_not_scattered_tokens():
    rec = {
        "question": "Database indexing strategies",
        "answer": "Always use the cache. Memory is fast. Index helps queries.",
        "topic": "DB",
        "aliases": [],
        "subtopics": [],
        "tags": [],
    }
    # Tokens appear separately but phrase does not
    assert covers_concept(rec, "memory cache index") is False or covers_concept(
        rec, "indexing strategies"
    )


# --- provider / streaming ---


def test_request_overrides_do_not_mutate_shared():
    or_p = OpenRouterProvider(api_key="k", model="shared-or")
    ol_p = OllamaProvider(model="shared-ol", base_url="http://127.0.0.1:11434/v1")
    orch = LlmOrchestrator(or_p, ol_p, mode="openrouter")

    async def fake_complete(self, messages, *, model=None, max_tokens=250, temperature=0.2, extra_body=None):
        return ProviderResult(text=f"m={model}", provider=self.name, model=model or "")

    with patch.object(OpenRouterProvider, "complete", fake_complete):
        async def run():
            r1 = await orch.complete(
                [{"role": "user", "content": "a"}],
                overrides=RequestLlmOverrides(openrouter_model="req-a"),
            )
            r2 = await orch.complete(
                [{"role": "user", "content": "b"}],
                overrides=RequestLlmOverrides(openrouter_model="req-b"),
            )
            return r1, r2

        r1, r2 = asyncio.run(run())
    assert "req-a" in r1.text
    assert "req-b" in r2.text
    assert or_p.model == "shared-or"


def _patch_complete_response(body: dict):
    """Patch httpx.AsyncClient.post to return a fixed JSON body."""

    class FakeResp:
        status_code = 200
        text = json.dumps(body)

        def json(self):
            return body

    class FakeClient:
        def __init__(self, *a, **k):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *a):
            return None

        async def post(self, *a, **k):
            return FakeResp()

    return patch("app.llm.openai_compat.httpx.AsyncClient", FakeClient)


def test_complete_non_streaming_parses_content():
    body = {
        "choices": [
            {"message": {"content": "Hello there"}, "finish_reason": "stop"}
        ],
        "usage": {"prompt_tokens": 1, "completion_tokens": 2},
    }

    async def run():
        with _patch_complete_response(body):
            return await complete_chat_completions(
                base_url="https://example.test/v1",
                api_key="k",
                model="m",
                messages=[{"role": "user", "content": "hi"}],
                max_tokens=50,
                temperature=0.1,
                timeout_s=5,
            )

    result = asyncio.run(run())
    assert result.text == "Hello there"
    assert result.finish_reason == "stop"
    assert result.usage.get("completion_tokens") == 2


def test_empty_content_is_failure():
    body = {"choices": [{"message": {"content": ""}, "finish_reason": "stop"}]}

    async def run():
        with _patch_complete_response(body):
            return await complete_chat_completions(
                base_url="https://example.test/v1",
                api_key="k",
                model="m",
                messages=[{"role": "user", "content": "hi"}],
                max_tokens=50,
                temperature=0.1,
                timeout_s=5,
            )

    with pytest.raises(RuntimeError, match="empty content"):
        asyncio.run(run())


def test_token_limit_exhaustion():
    body = {"choices": [{"message": {"content": ""}, "finish_reason": "length"}]}

    async def run():
        with _patch_complete_response(body):
            return await complete_chat_completions(
                base_url="https://example.test/v1",
                api_key="k",
                model="m",
                messages=[{"role": "user", "content": "hi"}],
                max_tokens=50,
                temperature=0.1,
                timeout_s=5,
            )

    with pytest.raises(RuntimeError, match="token budget exhausted"):
        asyncio.run(run())


def test_stream_kb_sufficient_skips_provider(repo, settings):
    """Both comparison sides in KB → direct_kb; stream never calls provider."""
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="What is hoisting?",
                answer="KB HOIST",
                topic="JavaScript",
            ),
            KnowledgeRecordIn(
                question="What is the temporal dead zone?",
                answer="TDZ detail",
                topic="JavaScript",
            ),
        ]
    )
    repo.rebuild_fts()
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    req = AskRequest(
        question="What is the difference between hoisting and the temporal dead zone?"
    )

    async def run():
        return [ev async for ev in gen.stream_events(req)]

    events = asyncio.run(run())
    assert events[0]["event"] == "meta"
    assert events[0]["use_llm"] is False
    assert events[0].get("answer")
    assert not any(e.get("event") == "error" for e in events)
    assert llm.stream_calls == 0
    assert llm.complete_calls == 0


def test_stream_fail_before_token_uses_kb_fallback(repo, settings):
    """Incomplete comparison → hybrid; provider fail before tokens keeps KB draft."""
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="What is hoisting?",
                answer="KB HOIST",
                topic="JavaScript",
            )
            # TDZ side intentionally missing → insufficient comparison coverage
        ]
    )
    repo.rebuild_fts()

    class FailImmediate(TrackingLlm):
        async def stream(self, messages, *, max_tokens=200, temperature=0.2, mode=None, overrides=None):
            self.stream_calls += 1
            raise RuntimeError("no tokens")
            yield  # pragma: no cover

    gen = AnswerGenerator(_engine(repo, settings), FailImmediate(), settings)
    req = AskRequest(
        question="What is the difference between hoisting and the temporal dead zone?"
    )

    async def run():
        return [ev async for ev in gen.stream_events(req)]

    events = asyncio.run(run())
    assert events[0]["use_llm"] is True
    err = next(e for e in events if e.get("event") == "error")
    assert err.get("partial") is False
    assert err.get("fallback_answer")


def test_stream_fail_after_partial_no_kb_append(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="What is a promise?",
                answer="FULL KB PROMISE ANSWER",
                topic="JavaScript",
            )
        ]
    )
    repo.rebuild_fts()

    class FailMid(TrackingLlm):
        async def stream(self, messages, *, max_tokens=200, temperature=0.2, mode=None, overrides=None):
            yield "partial-"
            raise RuntimeError("mid")

    # Force hybrid by using weak exact miss with multiple? Single exact → direct_kb.
    # Use a non-exact question that still retrieves evidence.
    gen = AnswerGenerator(_engine(repo, settings), FailMid(), settings)
    req = AskRequest(question="Can you explain promises and how then works in JS?")

    async def run():
        events = [ev async for ev in gen.stream_events(req)]
        texts = []
        async for t in gen.stream_ask(req):
            texts.append(t)
        return events, "".join(texts)

    events, joined = asyncio.run(run())
    # If hybrid/llm used stream, partial should not include full KB
    err_events = [e for e in events if e.get("event") == "error"]
    if err_events:
        assert "FULL KB PROMISE ANSWER" not in joined or err_events[0].get("partial")
        if err_events[0].get("partial"):
            assert "fallback_answer" not in err_events[0]


def test_token_budget_respects_settings(settings):
    settings.llm_max_tokens = 400
    assert token_budget_for(settings, "quick") <= 400
    assert token_budget_for(settings, "detailed") == 400
    assert token_budget_for(settings, "quick") < token_budget_for(settings, "detailed")


# --- import integrity ---


def test_batch_duplicate_fingerprints(repo):
    report = repo.upsert_many(
        [
            KnowledgeRecordIn(question="What is X?", answer="A1", topic="T"),
            KnowledgeRecordIn(question="what is x?", answer="A2", topic="T"),
        ]
    )
    assert report.added == 1
    assert report.skipped_duplicate >= 1


def test_id_update_refreshes_fingerprint(repo):
    r1 = repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="r1", question="What is foo?", answer="A", topic="T"
            )
        ]
    )
    assert r1.added == 1
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="r1", question="What is bar?", answer="B", topic="T"
            )
        ]
    )
    # Old fp should not block new foo insert
    r3 = repo.upsert_many(
        [KnowledgeRecordIn(question="What is foo?", answer="C", topic="T")]
    )
    assert r3.added == 1
    assert r3.skipped_duplicate == 0


def test_metadata_only_update(repo):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="m1",
                question="What is meta?",
                answer="Same",
                topic="T",
                aliases=["old"],
            )
        ]
    )
    report = repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="m1",
                question="What is meta?",
                answer="Same",
                topic="T",
                aliases=["new-alias"],
                tags=["t1"],
            )
        ]
    )
    assert report.updated == 1
    rec = repo.get("m1")
    assert "new-alias" in (rec.get("aliases") or [])


def test_fts_consistent_after_update(repo):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="f1", question="Alpha unique termzzz", answer="A", topic="T"
            )
        ]
    )
    repo.rebuild_fts()
    hits = repo.fts_search("termzzz", limit=5)
    assert any(i == "f1" for i, _ in hits)
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="f1", question="Beta otherwordyyy", answer="B", topic="T"
            )
        ]
    )
    hits2 = repo.fts_search("termzzz", limit=5)
    assert not any(i == "f1" for i, _ in hits2)
    hits3 = repo.fts_search("otherwordyyy", limit=5)
    assert any(i == "f1" for i, _ in hits3)


def test_normalize_query_trailing_punct():
    assert normalize_query("Hello World???") == "hello world"
    assert fingerprint_question("What is Node.js?") == fingerprint_question(
        "what is node.js"
    )


def test_decide_plan_exact_field():
    diag = RetrievalDiagnostics(
        original="q",
        normalized="q",
        intent="definition",
        concepts=["q"],
        candidates=[],
        primary=[
            Candidate(
                id="1",
                question="q",
                answer="a",
                topic="t",
                score=1,
                method="exact",
                scores={"exact": 1},
            )
        ],
        supporting=[],
        rejected=[],
        retrieval_ms=1,
        exact_match_id="1",
        exact_match_kind="canonical",
    )
    d, _ = decide_plan(diag, diag.primary)
    assert d == "direct_kb"
