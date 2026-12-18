"""Step 3 regressions: spacing/punctuation/fuzzy matching, answer-only definition -> hybrid,
abbreviation expansion, and >=40 spoken & written routing cases on frozen & generated KBs."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from app.core.answer_generator import AnswerGenerator
from app.core.retrieval_engine import _soft_present, covers_concept, covers_concept_in_title
from app.schemas.knowledge import KnowledgeRecordIn
from app.schemas.retrieval import AskRequest
from tests.test_generated_kb_smoke import _load_generated
from tests.test_kb_first_aggregator import TrackingLlm, _engine
from tests.test_regression_40_kb import _load_frozen

_ROOT = Path(__file__).resolve().parents[3]
_RECORDS = _ROOT / "data" / "kb" / "records.jsonl"


def test_soft_present_spacing_punctuation_and_fuzzy_threshold():
    hay_seq = ["next", "js", "kubernetes", "postgresql", "rest"]
    hay_set = set(hay_seq)
    hay_str = " ".join(hay_seq)

    # Spacing / punctuation equivalence
    assert _soft_present("nextjs", hay_set, hay_str, hay_seq) is True
    assert _soft_present("next.js", hay_set, hay_str, hay_seq) is True

    # 1-char edit allowed for tokens >= 6 chars
    assert _soft_present("kubernets", hay_set, hay_str, hay_seq) is True
    assert _soft_present("postgreql", hay_set, hay_str, hay_seq) is True

    # Short tokens (< 6 chars) must NEVER fuzzy-match
    assert _soft_present("nest", hay_set, hay_str, hay_seq) is False
    assert _soft_present("jest", hay_set, hay_str, hay_seq) is False


def test_definition_answer_only_routes_to_hybrid_not_direct_kb(repo, settings):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="def-answer-only",
                question="Explain Hoisting in JavaScript.",
                answer="Hoisting moves declarations; let and const live in the temporal dead zone until initialized.",
                topic="JavaScript",
                aliases=[],
                tags=[],
            ),
            KnowledgeRecordIn(
                id="def-tagged",
                question="What are server rendering strategies?",
                answer="Hydration attaches event listeners on the client.",
                topic="React",
                aliases=[],
                tags=["hydration"],
            ),
        ]
    )
    repo.rebuild_fts()
    gen = AnswerGenerator(_engine(repo, settings), TrackingLlm(), settings)

    # Concept only in answer -> must route to hybrid, NOT direct_kb
    p_ans = gen.plan(AskRequest(question="What is temporal dead zone?"))
    assert p_ans.decision == "hybrid"
    assert p_ans.use_llm is True
    assert [c.id for c in p_ans.evidence] == ["def-answer-only"]
    assert covers_concept_in_title(repo.get("def-answer-only"), "temporal dead zone") is False
    assert covers_concept(repo.get("def-answer-only"), "temporal dead zone") is True

    # Concept in tags -> direct_kb allowed
    p_tag = gen.plan(AskRequest(question="What is hydration?"))
    assert p_tag.decision == "direct_kb"
    assert p_tag.use_llm is False
    assert [c.id for c in p_tag.evidence] == ["def-tagged"]


SPOKEN_VARIANT_CASES: list[tuple[str, str, str | None]] = [
    # JavaScript
    ("What is java script event loop?", "direct_kb", "javascript-javascript-execution-1d1i8pa"),
    ("1. Explain the JavaScript event loop.", "direct_kb", "javascript-javascript-execution-1d1i8pa"),
    ("Q1: What is hoisting in java-script?", "direct_kb", "javascript-core-javascript-crmnq6"),
    ("Explain closures in JS", "direct_kb", "javascript-core-javascript-nxx7md"),
    ("What is the temporal dead zone?", "hybrid", "javascript-core-javascript-crmnq6"),
    ("What is t d z in javascript?", "hybrid", "javascript-core-javascript-crmnq6"),
    ("How does java script execute code?", "direct_kb", "javascript-javascript-execution-2j9lyc"),
    # Node.js (including spoken "node dot j s", "node js", "no js")
    ("How does node dot j s event loop work?", "direct_kb", "javascript-javascript-execution-1d1i8pa"),
    ("Explain no js event loop", "direct_kb", "javascript-javascript-execution-1d1i8pa"),
    ("Explain libuv in node dot js", "direct_kb", "node-js-node-runtime-s44aiz"),
    ("What is libuv in node js?", "direct_kb", "node-js-node-runtime-s44aiz"),
    ("What is process dot next tick vs set immediate?", "direct_kb", "node-js-node-runtime-1uienmm"),
    ("Why node dot j s for backend engineering?", "direct_kb", "node-js-node-backend-core-1jguo2z"),
    ("What is node dot js?", "direct_kb", "node-js-node-backend-core-1jguo2z"),
    ("what is no js", "direct_kb", "node-js-node-backend-core-1jguo2z"),
    ("Cluster vs worker threads in node js", "direct_kb", "node-js-node-runtime-1kd2gl7"),
    # Auth / JWT
    ("Explain j w t flow", "direct_kb", "node-js-authentication-and-operations-s18stf"),
    ("What is json web token structure?", "direct_kb", "node-js-authentication-and-operations-fzmyzm"),
    ("How does j w t authentication work end dash to dash end?", "direct_kb", "node-js-authentication-and-operations-b2vm9c"),
    ("Where should jwt be stored?", "direct_kb", "node-js-authentication-and-operations-1jkqpz3"),
    ("How do you revoke j w t s?", "direct_kb", "node-js-authentication-and-operations-1b7ahkc"),
    ("Explain authentication vs authorization", "direct_kb", "node-js-authentication-and-operations-i2bt1s"),
    # NestJS
    ("What is dependency injection in nest dot j s?", "direct_kb", "nestjs-nestjs-architecture-gy5qmt"),
    ("Explain dependency injection in nest js", "direct_kb", "nestjs-nestjs-architecture-gy5qmt"),
    ("Why nestjs?", "direct_kb", "nestjs-nestjs-architecture-z68v30"),
    ("How do guards work with j w t authentication in nest dot js?", "direct_kb", "nestjs-nest-request-pipeline-3j17x3"),
    # React
    ("What is react dot memo?", "direct_kb", "react-hooks-and-optimization-1jtqet0"),
    ("Props vs state in react js", "direct_kb", "react-react-core-1t5a7kt"),
    ("When is context enough for state management in react dot j s?", "direct_kb", "react-state-and-props-uje7eh"),
    # Databases & infra
    ("Post gress vs mongo db?", "direct_kb", "mongodb-database-selection-12f96m4"),
    ("PostgreSQL vs MongoDB?", "direct_kb", "mongodb-database-selection-12f96m4"),
    ("When do you choose mongo d b?", "direct_kb", "mongodb-database-selection-1vhpk9q"),
    ("When do you choose post gress?", "direct_kb", "sql-database-selection-yz74l2"),
    ("What is a Pod in k eight s?", "direct_kb", "devops-kubernetes-core-1res70y"),
    ("What is a pod in kubernetes?", "direct_kb", "devops-kubernetes-core-1res70y"),
    ("Docker vs k 8 s?", "direct_kb", "docker-docker-basics-17itbcw"),
    ("Explain docker vs kubernetes", "direct_kb", "docker-docker-basics-17itbcw"),
    ("Explain the k eight s architecture", "direct_kb", "devops-int-kubernetes-core-01"),
    # HTTP & AI
    ("Explain common h t t p methods", "direct_kb", "node-js-http-fundamentals-14ngggw"),
    ("Explain common h t t p status codes", "direct_kb", "node-js-http-fundamentals-nsg3t2"),
    ("Why use RAG?", "direct_kb", "ai-experience-ai-discussion-ue1ted"),
    # Missing from frozen KB -> must route cleanly to llm_only without false hits
    ("1. What is next dot j s?", "llm_only", None),
    ("What is nextjs?", "llm_only", None),
    ("What is o auth?", "llm_only", None),
    ("What is g r p c?", "llm_only", None),
]

assert len(SPOKEN_VARIANT_CASES) >= 40


@pytest.mark.parametrize(
    "query,expected_decision,expected_top_id",
    SPOKEN_VARIANT_CASES,
    ids=[f"V{i+1}" for i in range(len(SPOKEN_VARIANT_CASES))],
)
def test_spoken_variants_against_frozen_kb(
    repo, settings, query: str, expected_decision: str, expected_top_id: str | None
):
    _load_frozen(repo)
    gen = AnswerGenerator(_engine(repo, settings), TrackingLlm(), settings)
    plan = gen.plan(AskRequest(question=query))
    assert plan.decision == expected_decision, (
        f"{query!r}: got {plan.decision} ({plan.reason}), evidence={[c.id for c in plan.evidence]}"
    )
    if expected_top_id is None:
        assert plan.evidence == []
    else:
        assert plan.evidence, f"{query!r}: expected non-empty evidence"
        assert plan.evidence[0].id == expected_top_id, (
            f"{query!r}: got top={plan.evidence[0].id}, want {expected_top_id}"
        )


def test_spoken_variants_against_generated_kb(repo, settings):
    if not _RECORDS.is_file():
        pytest.skip("missing data/kb/records.jsonl")
    _load_generated(repo)
    gen = AnswerGenerator(_engine(repo, settings), TrackingLlm(), settings)

    live_checks: list[tuple[str, str, str | None]] = [
        ("What is server side rendering in next js?", "direct_kb", "next-js-next-js-basics-1xlyg1y"),
        ("What is s s r in next dot j s?", "direct_kb", "next-js-next-js-basics-1xlyg1y"),
        ("What is react dot js?", "direct_kb", "react-react-core-18jg5c6"),
        ("What is node dot js?", "direct_kb", "node-js-node-runtime-9ex2p1"),
        ("what is no js", "direct_kb", "node-js-node-runtime-9ex2p1"),
        ("What is c o r s?", "direct_kb", None),
        ("What is cross origin resource sharing?", "direct_kb", None),
        ("1. What is next dot j s?", "llm_only", None),
        ("What is next dot js?", "llm_only", None),
        ("What is Next.js?", "llm_only", None),
        ("What is nextjs?", "llm_only", None),
    ]
    for q, dec, top_id in live_checks:
        plan = gen.plan(AskRequest(question=q))
        assert plan.decision == dec, f"{q!r}: got {plan.decision} ({plan.reason})"
        if top_id is not None:
            assert plan.evidence and plan.evidence[0].id == top_id, (
                f"{q!r}: top={[c.id for c in plan.evidence]}"
            )
