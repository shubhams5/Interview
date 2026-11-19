"""Phase 5 — FE JSONL coerce, id-first upsert, CRUD/export."""

from __future__ import annotations

import json

from app.schemas.knowledge import KnowledgeRecordIn
from app.storage.frontend_adapt import coerce_frontend_record


def test_coerce_camelcase_code_examples():
    raw = {
        "id": "js-1",
        "question": "What is debounce?",
        "shortAnswer": "",
        "answer": "Delay invoke.",
        "topic": "JavaScript",
        "codeExamples": [{"language": "js", "code": "function debounce(){}"}],
        "source": {
            "file": "a.md",
            "importedAt": "2026-01-01T00:00:00Z",
            "title": "a",
        },
        "status": "active",
        "origin": "imported",
        "version": 3,
    }
    rec = coerce_frontend_record(raw)
    assert rec.id == "js-1"
    assert rec.code == "function debounce(){}"
    assert rec.source is not None
    assert rec.source.imported_at == "2026-01-01T00:00:00Z"


def test_coerce_short_answer_fallback():
    rec = coerce_frontend_record(
        {
            "question": "Q?",
            "shortAnswer": "Short only",
            "topic": "T",
            "status": "active",
        }
    )
    assert rec.answer == "Short only"


def test_id_first_upsert_preserves_id(repo):
    r1 = repo.upsert_many(
        [KnowledgeRecordIn(id="keep-me", question="What is A?", answer="1", topic="T")]
    )
    assert r1.added == 1
    r2 = repo.upsert_many(
        [
            KnowledgeRecordIn(
                id="keep-me", question="What is A?", answer="2 updated", topic="T"
            )
        ]
    )
    assert r2.updated == 1
    assert r2.added == 0
    got = repo.get("keep-me")
    assert got is not None
    assert got["answer"] == "2 updated"


def test_id_unchanged_skipped(repo):
    repo.upsert_many(
        [KnowledgeRecordIn(id="same", question="What is B?", answer="x", topic="T")]
    )
    r = repo.upsert_many(
        [KnowledgeRecordIn(id="same", question="What is B?", answer="x", topic="T")]
    )
    assert r.skipped_duplicate == 1
    assert r.updated == 0


def test_list_delete_export(repo):
    repo.upsert_many(
        [
            KnowledgeRecordIn(id="a1", question="Qa?", answer="Aa", topic="React"),
            KnowledgeRecordIn(
                id="a2", question="Qb?", answer="Ab", topic="React", status="disabled"
            ),
        ]
    )
    items, total = repo.list_records(limit=10)
    assert total == 2
    assert len(items) == 2
    assert repo.delete("a2") is True
    assert repo.get("a2") is None
    text = repo.export_jsonl()
    lines = [ln for ln in text.splitlines() if ln.strip()]
    assert len(lines) == 1
    assert json.loads(lines[0])["id"] == "a1"


def test_frontend_jsonl_line_roundtrip(repo):
    line = {
        "id": "fe-rec-1",
        "question": "Tell me about yourself.",
        "answer": "Senior engineer.",
        "topic": "First Round Intro",
        "codeExamples": [],
        "source": {"file": "data/questions.v2.json", "importedAt": "2026-11-18T16:37:30.877Z"},
        "version": 3,
        "status": "active",
        "origin": "bundled",
    }
    rec = coerce_frontend_record(line)
    report = repo.upsert_many([rec])
    assert report.added == 1
    assert repo.get("fe-rec-1")["origin"] == "bundled"
