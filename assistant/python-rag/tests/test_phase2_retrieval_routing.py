"""Phase 2: FTS, concepts, aliases, planner, provider routing — deterministic only."""

from __future__ import annotations

import asyncio
import json
from pathlib import Path
from typing import AsyncIterator

import pytest

from app.core.answer_generator import AnswerGenerator, decide_plan
from app.core.query_analyzer import analyze_query
from app.core.reranker import CrossEncoderReranker
from app.core.retrieval_engine import RetrievalEngine
from app.embeddings.embedding_service import EmbeddingService
from app.llm.providers.base import ProviderResult
from app.llm.providers.orchestrator import LlmOrchestrator, RequestLlmOverrides, provider_order
from app.schemas.knowledge import KnowledgeRecordIn
from app.schemas.retrieval import AskRequest, Candidate, RetrievalDiagnostics
from app.storage.repository import KnowledgeRepository, _fts_meaningful_terms


EVENT_LOOP_ID = "javascript-javascript-execution-1d1i8pa"
EVENT_LOOP_Q = "Explain Event Loop."
EVENT_LOOP_A = (
    "The event loop checks whether the call stack is empty and then moves "
    "ready callbacks from queues to the stack for execution."
)
EVENT_LOOP_ALIASES = [
    "What is event loop?",
    "Explain the event loop.",
    "Explain event loop in JavaScript.",
    "What is the JavaScript event loop?",
]


def _engine(repo, settings):
    return RetrievalEngine(
        repo,
        settings,
        EmbeddingService("x", enabled=False),
        CrossEncoderReranker("y", enabled=False),
    )


def _seed_event_loop(repo: KnowledgeRepository, *, extra: list[KnowledgeRecordIn] | None = None):
    rows = [
        KnowledgeRecordIn(
            id=EVENT_LOOP_ID,
            question=EVENT_LOOP_Q,
            answer=EVENT_LOOP_A,
            topic="JavaScript",
            aliases=list(EVENT_LOOP_ALIASES),
            origin="bundled",
        )
    ]
    if extra:
        rows.extend(extra)
    repo.upsert_many(rows)
    repo.rebuild_fts()


class TrackingLlm:
    def __init__(self, text: str = "LLM OUT"):
        self.complete_calls = 0
        self.stream_calls = 0
        self.text = text

    async def complete(self, messages, *, max_tokens=200, temperature=0.2, mode=None, overrides=None):
        self.complete_calls += 1
        return ProviderResult(text=self.text, provider="fake", model="fake")

    async def stream(self, messages, *, max_tokens=200, temperature=0.2, mode=None, overrides=None):
        self.stream_calls += 1
        yield "LLM"
        yield " OUT"


# --- FTS ---


def test_fts_stopwords_still_find_event_loop(repo):
    _seed_event_loop(repo)
    hits = repo.fts_search("Explain event loop in JavaScript", limit=10)
    assert hits
    assert hits[0][0] == EVENT_LOOP_ID


def test_fts_meaningful_terms_drop_stopwords():
    terms = _fts_meaningful_terms("How does the event loop work?")
    assert "event loop" in [t.lower() for t in terms] or (
        "event" in [t.lower() for t in terms] and "loop" in [t.lower() for t in terms]
    )
    low = {t.lower() for t in terms}
    assert "how" not in low and "does" not in low and "the" not in low and "work" not in low


def test_fts_empty_meaningful_safe(repo):
    _seed_event_loop(repo)
    assert repo.fts_search("the a an", limit=5) == []
    assert _fts_meaningful_terms("???") == []


def test_fts_tech_identifiers_searchable(repo):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="nt",
                question="process.nextTick vs setImmediate?",
                answer="nextTick runs before the next event loop phase.",
                topic="Node.js",
            )
        ]
    )
    repo.rebuild_fts()
    hits = repo.fts_search("nextTick", limit=5)
    assert any(i == "nt" for i, _ in hits)


def test_fts_rank_better_first(repo):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="best",
                question="Explain Event Loop.",
                answer="Event loop drains queues.",
                topic="JavaScript",
            ),
            KnowledgeRecordIn(
                id="weak",
                question="What is a variable?",
                answer="A binding. Mentions loop rarely.",
                topic="JavaScript",
            ),
        ]
    )
    repo.rebuild_fts()
    hits = repo.fts_search("event loop", limit=10)
    assert hits[0][0] == "best"
    if len(hits) > 1:
        assert hits[0][1] > hits[1][1]


# --- Query analysis ---


@pytest.mark.parametrize(
    "q,concept,quals",
    [
        ("What is event loop?", "event loop", []),
        ("Explain event loop in JavaScript", "event loop", ["JavaScript"]),
        ("How does Node.js event loop work?", "event loop", ["Node.js"]),
        ("Explain the JavaScript event loop", "event loop", ["JavaScript"]),
        ("What is a call stack?", "call stack", []),
    ],
)
def test_definition_concepts(q, concept, quals):
    a = analyze_query(q)
    assert a.intent == "definition"
    assert a.concepts == [concept]
    assert a.qualifiers == quals


def test_comparison_concepts_distinct():
    a = analyze_query("What is the difference between event loop and call stack?")
    assert a.intent == "comparison"
    assert a.needs_synthesis is True
    assert a.concepts == ["event loop", "call stack"]


def test_noisy_transcript_relational_followup_uses_kb_evidence(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="ssr",
                question="What is server side rendering?",
                answer="Server-side rendering produces HTML on the server for a request.",
                topic="React",
            )
        ]
    )
    repo.rebuild_fts()
    question = (
        "Next question is what is server side rendering? Do they connect? "
        "[system] Next question is what is server side rendering? Do they connect?"
    )
    analysis = analyze_query(question)
    assert analysis.original == "what is server side rendering? Do they connect?"
    assert analysis.intent == "definition_followup"
    assert analysis.concepts == ["server side rendering"]
    assert analysis.needs_synthesis

    plan = AnswerGenerator(
        _engine(repo, settings), TrackingLlm(), settings
    ).plan(AskRequest(question=question))
    assert plan.answer_type == "hybrid"
    assert [candidate.id for candidate in plan.evidence] == ["ssr"]
    assert "Next question is" not in plan.messages[1]["content"]


# --- Aliases ---


def test_verified_alias_direct_kb(repo, settings):
    _seed_event_loop(repo)
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    for q in (
        "What is event loop?",
        "Explain event loop in JavaScript",
        "What is the JavaScript event loop?",
    ):
        resp = asyncio.run(gen.ask(AskRequest(question=q)))
        assert resp.answer_type == "kb_grounded", q
        assert resp.answer == EVENT_LOOP_A
        assert llm.complete_calls == 0
        assert resp.diagnostics.exact_match_id == EVENT_LOOP_ID


def test_alias_case_punctuation(repo, settings):
    _seed_event_loop(repo)
    gen = AnswerGenerator(_engine(repo, settings), TrackingLlm(), settings)
    resp = asyncio.run(gen.ask(AskRequest(question="EXPLAIN THE EVENT LOOP???")))
    assert resp.answer_type == "kb_grounded"
    assert resp.diagnostics.exact_match_kind in ("canonical", "alias")


def test_short_alias_no_false_positive(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="r1",
                question="What is React?",
                answer="UI lib",
                topic="React",
                aliases=["JS"],
            )
        ]
    )
    repo.rebuild_fts()
    eng = _engine(repo, settings)
    rid, _ = eng.resolve_exact(
        "What is JavaScript?", {r["id"]: r for r in repo.list_active()}
    )
    assert rid is None


def test_import_preserves_aliases(repo):
    _seed_event_loop(repo)
    # Metadata-only re-import
    report = repo.upsert_many(
        [
            KnowledgeRecordIn(
                id=EVENT_LOOP_ID,
                question=EVENT_LOOP_Q,
                answer=EVENT_LOOP_A,
                topic="JavaScript",
                aliases=list(EVENT_LOOP_ALIASES) + ["Event loop overview"],
            )
        ]
    )
    assert report.updated == 1
    rec = repo.get(EVENT_LOOP_ID)
    assert "Event loop overview" in (rec.get("aliases") or [])
    # Still FTS-indexed
    hits = repo.fts_search("Event loop overview", limit=5)
    assert any(i == EVENT_LOOP_ID for i, _ in hits)


def test_record_without_aliases_ok(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="What is hoisting?",
                answer="Declarations move up.",
                topic="JavaScript",
            )
        ]
    )
    repo.rebuild_fts()
    plan = AnswerGenerator(_engine(repo, settings), TrackingLlm(), settings).plan(
        AskRequest(question="What is hoisting?")
    )
    assert plan.diagnostics.exact_match_id


# --- Planner ---


def test_node_query_generic_only_not_direct_kb(repo, settings):
    """Generic event-loop alone must not claim complete Node.js answer."""
    _seed_event_loop(repo)
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    plan = gen.plan(AskRequest(question="How does Node.js event loop work?"))
    # Only generic JS event-loop seeded → insufficient → hybrid/llm with evidence
    assert plan.decision in ("hybrid", "llm_only")
    if plan.decision == "hybrid":
        assert plan.use_llm is True
        assert plan.evidence


def test_comparison_kb_when_both_concepts_covered(repo, settings):
    _seed_event_loop(repo)
    llm = TrackingLlm()
    plan = AnswerGenerator(_engine(repo, settings), llm, settings).plan(
        AskRequest(
            question="What is the difference between event loop and call stack?"
        )
    )
    assert plan.diagnostics.needs_synthesis is True
    # Event-loop answer mentions call stack → KB sufficient, no LLM
    assert plan.decision == "direct_kb"
    assert plan.use_llm is False
    assert llm.complete_calls == 0


def test_unrelated_no_event_loop_kb(repo, settings):
    _seed_event_loop(repo)
    plan = AnswerGenerator(_engine(repo, settings), TrackingLlm(), settings).plan(
        AskRequest(question="Explain Kubernetes pod scheduling")
    )
    assert plan.decision in ("llm_only", "hybrid")
    if plan.decision == "llm_only":
        assert plan.evidence == []
    else:
        # Must not be exact event-loop direct
        assert plan.answer_type != "kb_grounded" or EVENT_LOOP_ID not in {
            c.id for c in plan.evidence
        }


def test_ask_stream_planner_parity(repo, settings):
    _seed_event_loop(repo)
    llm = TrackingLlm()
    gen = AnswerGenerator(_engine(repo, settings), llm, settings)
    req = AskRequest(question="Explain event loop in JavaScript")
    plan = gen.plan(req)

    async def run():
        resp = await gen.ask(req)
        events = [ev async for ev in gen.stream_events(req)]
        return resp, events

    resp, events = asyncio.run(run())
    assert events[0]["event"] == "meta"
    assert events[0]["use_llm"] is plan.use_llm
    assert events[0]["answer_type"] == plan.answer_type
    assert resp.answer_type == plan.answer_type


# --- Provider ---


class SeqProvider:
    def __init__(self, label: str, *, fail: bool = False, text: str = "ok", delay_note: str = ""):
        self.label = label
        self.name = label
        self.fail = fail
        self.text = text
        self.calls = 0
        self.model = label + "-model"

    async def health(self):
        return {"ok": True}

    def clone(self, **kwargs):
        return self

    async def complete(self, messages, *, model=None, max_tokens=250, temperature=0.2):
        self.calls += 1
        if self.fail:
            return ProviderResult(provider=self.label, model=model or self.model, error="boom")
        return ProviderResult(provider=self.label, model=model or self.model, text=self.text)

    async def stream(self, messages, *, model=None, max_tokens=250, temperature=0.2):
        self.calls += 1
        if self.fail:
            raise RuntimeError("boom")
        yield self.text


def test_pure_openrouter_never_ollama():
    primary = SeqProvider("openrouter", fail=True)
    secondary = SeqProvider("ollama", text="from-ollama")
    orch = LlmOrchestrator(primary, secondary, mode="openrouter")  # type: ignore[arg-type]

    async def run():
        return await orch.complete([{"role": "user", "content": "hi"}], mode="openrouter")

    result = asyncio.run(run())
    assert result.error
    assert secondary.calls == 0
    assert orch.last_meta.preferred_mode == "openrouter"
    assert orch.last_meta.used_fallback is False


def test_pure_ollama_never_openrouter():
    primary = SeqProvider("ollama", fail=True)
    secondary = SeqProvider("openrouter", text="from-or")
    orch = LlmOrchestrator(secondary, primary, mode="ollama")  # type: ignore[arg-type]

    result = asyncio.run(
        orch.complete([{"role": "user", "content": "hi"}], mode="ollama")
    )
    assert result.error
    assert secondary.calls == 0


def test_fallback_reports_winner_and_timings():
    primary = SeqProvider("openrouter", fail=True)
    secondary = SeqProvider("ollama", text="from-ollama")
    orch = LlmOrchestrator(primary, secondary, mode="openrouter-then-ollama")  # type: ignore[arg-type]

    result = asyncio.run(
        orch.complete(
            [{"role": "user", "content": "hi"}], mode="openrouter-then-ollama"
        )
    )
    assert result.text == "from-ollama"
    assert orch.last_meta.provider == "ollama"
    assert orch.last_meta.used_fallback is True
    assert orch.last_meta.fallback_from == "openrouter"
    assert orch.last_meta.primary_ms >= 0
    assert orch.last_meta.fallback_ms >= 0
    assert len(orch.last_meta.attempts) == 2
    assert orch.last_meta.attempts[0].ok is False
    assert orch.last_meta.attempts[1].ok is True


def test_concurrent_overrides_isolated():
    or_p = SeqProvider("openrouter", text="x")
    ol_p = SeqProvider("ollama", text="y")
    orch = LlmOrchestrator(or_p, ol_p, mode="openrouter")  # type: ignore[arg-type]
    # Shared default model unchanged when overrides passed
    async def run():
        r = await orch.complete(
            [{"role": "user", "content": "a"}],
            overrides=RequestLlmOverrides(openrouter_model="req-a"),
        )
        return r

    r = asyncio.run(run())
    assert r.model == "req-a"
    assert or_p.model == "openrouter-model"


def test_generated_kb_aliases_present():
    """Aliases live on generated data/kb/records.jsonl (overlay), not questions.v2.json."""
    root = Path(__file__).resolve().parents[3]
    path = root / "data" / "kb" / "records.jsonl"
    assert path.is_file(), "run npm run kb:sync first"
    rec = None
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        row = json.loads(line)
        if row.get("id") == EVENT_LOOP_ID:
            rec = row
            break
    assert rec is not None, f"{EVENT_LOOP_ID} missing from generated KB"
    aliases = rec.get("aliases") or []
    assert isinstance(aliases, list)
    assert "Explain event loop in JavaScript." in aliases
    assert not any("node" in a.lower() for a in aliases)


def test_provider_order_pure():
    assert provider_order("openrouter") == ["openrouter"]
    assert provider_order("ollama") == ["ollama"]
