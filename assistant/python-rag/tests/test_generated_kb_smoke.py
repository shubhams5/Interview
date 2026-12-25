"""Smoke tests against the real generated data/kb/records.jsonl (post kb:sync)."""

from __future__ import annotations

import json
import os
from pathlib import Path

import pytest

from app.core.answer_generator import AnswerGenerator
from app.schemas.knowledge import KnowledgeRecordIn
from app.schemas.retrieval import AskRequest
from tests.test_kb_first_aggregator import TrackingLlm, _engine

_ROOT = Path(__file__).resolve().parents[3]
_RECORDS = _ROOT / "data" / "kb" / "records.jsonl"
_V2 = _ROOT / "data" / "questions.v2.json"


def _load_generated(repo) -> int:
    assert _RECORDS.is_file(), "missing data/kb/records.jsonl — run npm run kb:sync"
    ins = []
    for line in _RECORDS.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        r = json.loads(line)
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
def live_kb_repo(repo, settings):
    n = _load_generated(repo)
    assert n >= 500, f"expected full synced KB, got {n}"
    return repo


def test_generated_kb_count_matches_v2(live_kb_repo):
    v2 = json.loads(_V2.read_text(encoding="utf-8"))
    v2_n = sum(
        1
        for r in v2
        if (r.get("question") or "").strip() and (r.get("answer") or "").strip()
    )
    active = live_kb_repo.list_active()
    # upsert_many dedupes active rows by question fingerprint (e.g. two
    # "Tell me about yourself." ids) — allow a tiny collision delta.
    assert len(active) >= v2_n - 5
    assert len(active) <= v2_n
    assert len(active) >= 500


def test_generated_kb_answers_known_questions(live_kb_repo, settings):
    gen = AnswerGenerator(_engine(live_kb_repo, settings), TrackingLlm(), settings)
    checks = [
        ("What is the JavaScript event loop?", "javascript-javascript-execution-1d1i8pa"),
        ("Explain JWT flow.", "node-js-authentication-and-operations-s18stf"),
        ("Props vs State?", "react-react-core-1t5a7kt"),
        ("What is a Pod?", "devops-kubernetes-core-1res70y"),
    ]
    for q, expect_id in checks:
        plan = gen.plan(AskRequest(question=q))
        ids = [c.id for c in plan.evidence]
        assert expect_id in ids or plan.diagnostics.exact_match_id == expect_id, (
            f"{q!r}: want {expect_id} in {ids} (decision={plan.decision})"
        )
        assert plan.decision in ("direct_kb", "hybrid")


def test_newer_react_and_project_questions_retrievable(live_kb_repo, settings):
    """The 235 formerly missing v2 rows (e.g. React 19 / project) must be searchable."""
    gen = AnswerGenerator(_engine(live_kb_repo, settings), TrackingLlm(), settings)
    samples = [
        ("What is new in React 19?", "mod-react-19-and-compiler-01"),
        ("What is the React Compiler and what does it change?", "mod-react-19-and-compiler-03"),
        ("Server Components vs Client Components: what runs where?", "mod-react-19-and-compiler-04"),
    ]
    # Pick one project-ish id if present in generated KB
    active_ids = {r["id"] for r in live_kb_repo.list_active()}
    project_id = next((i for i in active_ids if i.startswith("mod-") or "project" in i), None)
    for q, expect_id in samples:
        assert expect_id in active_ids, f"{expect_id} missing from generated KB"
        plan = gen.plan(AskRequest(question=q))
        ids = [c.id for c in plan.evidence]
        blob = " ".join(c.question for c in plan.evidence).lower()
        assert expect_id in ids or "react" in blob, (
            f"{q!r}: expected hit near {expect_id}, got {ids} ({plan.reason})"
        )
    if project_id:
        rec = next(r for r in live_kb_repo.list_active() if r["id"] == project_id)
        plan = gen.plan(AskRequest(question=rec["question"]))
        assert plan.evidence or plan.decision == "llm_only"


def test_bundled_seed_fresh_install_count_and_no_archived_questions(repo):
    from app.main import _seed_bundled

    bundled_records = _ROOT / "assistant" / "src-tauri" / "resources" / "data" / "records.jsonl"
    if not bundled_records.is_file():
        msg = "bundled KB seed not staged — run npm run package:prepare"
        if os.environ.get("CI"):
            pytest.fail(msg)
        pytest.skip(msg)

    bundled_lines = [l for l in bundled_records.read_text(encoding="utf-8").splitlines() if l.strip()]
    v2 = json.loads(_V2.read_text(encoding="utf-8"))
    v2_n = sum(
        1
        for r in v2
        if (r.get("question") or "").strip() and (r.get("answer") or "").strip()
    )
    assert len(bundled_lines) == v2_n

    added = _seed_bundled(repo, bundled_path=bundled_records)
    active = repo.list_active()
    print(f"bundled_seed_lines={len(bundled_lines)} fresh_db_added={added} active_rows={len(active)}")
    assert len(active) >= v2_n - 5
    assert len(active) <= v2_n

    archive_path = _ROOT / "data" / "archive" / "removed-project-questions.json"
    if archive_path.is_file():
        archived = json.loads(archive_path.read_text(encoding="utf-8")).get("records", [])
        archived_ids = {r["id"] for r in archived if r.get("id")}
        active_ids = {r["id"] for r in active}
        assert not (archived_ids & active_ids), f"archived questions leaked into bundled seed: {archived_ids & active_ids}"
