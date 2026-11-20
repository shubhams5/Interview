"""40-question KB regression — modes, evidence IDs, fallback, attribution.

Loads real questions.v2.json. No live LLM / embeddings / full pytest suite.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from app.core.answer_generator import AnswerGenerator
from app.core.reranker import CrossEncoderReranker
from app.embeddings.embedding_service import EmbeddingService
from app.schemas.knowledge import KnowledgeRecordIn
from app.schemas.retrieval import AskRequest
from tests.fixtures.regression_40_kb import CASES
from tests.test_kb_first_aggregator import TrackingLlm, _engine


def _v2_path() -> Path:
    return Path(__file__).resolve().parents[3] / "data" / "questions.v2.json"


def _load_full_v2(repo) -> int:
    rows = json.loads(_v2_path().read_text(encoding="utf-8"))
    ins = []
    for r in rows:
        q = r.get("question") or ""
        a = r.get("answer") or ""
        if not q or not a:
            continue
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
    return len(ins)


@pytest.fixture
def v2_repo(repo, settings):
    n = _load_full_v2(repo)
    assert n >= 300
    return repo


def _assert_case(gen: AnswerGenerator, case: dict) -> None:
    plan = gen.plan(AskRequest(question=case["q"]))
    modes = {case["mode"], *(case.get("mode_alt") or [])}
    assert plan.decision in modes, (
        f"Q{case['n']}: want mode in {modes}, got {plan.decision} ({plan.reason})"
    )

    ids = [c.id for c in plan.evidence]
    # Attribution = contributing selected only (plan.evidence == agg.selected)
    if case.get("fallback") == "none":
        assert plan.decision == "direct_kb"
        assert plan.use_llm is False
        assert plan.answer_type == "kb_grounded"
    else:
        assert plan.use_llm is True or plan.decision == "direct_kb"

    for bad in case.get("must_exclude") or []:
        assert bad not in ids, f"Q{case['n']}: excluded {bad} in {ids}"

    must = case.get("must_include") or []
    if must:
        if case.get("allow_empty_evidence") and not ids:
            return
        assert any(m in ids for m in must), (
            f"Q{case['n']}: expected one of {must} in {ids} (reason={plan.reason})"
        )

    prefer = case.get("primary_prefer") or []
    if prefer and plan.aggregation and plan.aggregation.primary_source_id:
        assert plan.aggregation.primary_source_id in prefer, (
            f"Q{case['n']}: primary {plan.aggregation.primary_source_id} not in {prefer}"
        )

    if case.get("partial"):
        # Hybrid path for partial coverage (or direct if unexpectedly complete)
        assert plan.decision in ("hybrid", "direct_kb"), case["n"]

    if case["mode"] == "llm_only" and case.get("allow_empty_evidence"):
        if plan.decision == "llm_only":
            assert ids == []


@pytest.mark.parametrize("case", CASES, ids=[f"Q{c['n']}" for c in CASES])
def test_regression_40_case(v2_repo, settings, case):
    gen = AnswerGenerator(_engine(v2_repo, settings), TrackingLlm(), settings)
    _assert_case(gen, case)


def test_regression_40_unrelated_rejected(v2_repo, settings):
    """Q16/32/34/36: unrelated families must not become evidence."""
    gen = AnswerGenerator(_engine(v2_repo, settings), TrackingLlm(), settings)
    checks = {
        16: "node-js-http-fundamentals-1hkckkv",
        32: "system-design-scalability-and-reliability-d1l4ov",
        34: "system-design-scalability-and-reliability-d1l4ov",
        36: "devops-etl-pipelines-j1rpap",
    }
    by_n = {c["n"]: c for c in CASES}
    for n, bad in checks.items():
        plan = gen.plan(AskRequest(question=by_n[n]["q"]))
        ids = [c.id for c in plan.evidence]
        assert bad not in ids, f"Q{n}: {bad} still in evidence {ids}"


def test_regression_40_missed_relevant_present(v2_repo, settings):
    """Q6/9/12/13/20-22/24/25/32: relevant rows must surface when present in v2."""
    gen = AnswerGenerator(_engine(v2_repo, settings), TrackingLlm(), settings)
    want = {
        6: ["node-js-authentication-and-operations-b2vm9c",
            "node-js-authentication-and-operations-s18stf",
            "node-js-authentication-and-operations-fzmyzm"],
        9: ["node-js-node-runtime-s44aiz"],
        12: ["nestjs-nestjs-architecture-gy5qmt"],
        13: ["node-js-authentication-and-operations-b2vm9c"],
        20: ["javascript-javascript-execution-2j9lyc"],
        21: ["nestjs-nestjs-architecture-gy5qmt"],
        22: ["react-react-core-1t5a7kt", "react-state-and-props-uje7eh"],
        24: ["sql-query-optimization-zml3t", "sql-query-optimization-1cq7wuz",
             "sql-query-optimization-lbqst9", "sql-query-optimization-1wkb9kx"],
        25: ["node-js-node-backend-core-1jguo2z", "javascript-javascript-execution-1d1i8pa"],
        32: ["sql-query-optimization-1cq7wuz", "sql-query-optimization-150jvx4",
             "sql-query-optimization-1wkb9kx"],
    }
    by_n = {c["n"]: c for c in CASES}
    for n, ids_want in want.items():
        plan = gen.plan(AskRequest(question=by_n[n]["q"]))
        got = [c.id for c in plan.evidence]
        assert any(i in got for i in ids_want), (
            f"Q{n}: missed relevant; want one of {ids_want}, got {got} ({plan.reason})"
        )


def test_source_attribution_contributing_only(v2_repo, settings):
    gen = AnswerGenerator(_engine(v2_repo, settings), TrackingLlm(), settings)
    plan = gen.plan(AskRequest(question="How does the Node.js event loop work?"))
    assert plan.aggregation is not None
    assert set(plan.aggregation.source_ids) == {c.id for c in plan.evidence}
    # Rejected / related candidates must not appear in sources
    rejected = {c.id for c in plan.diagnostics.rejected}
    assert not (rejected & set(plan.aggregation.source_ids))
