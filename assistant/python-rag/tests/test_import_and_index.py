from __future__ import annotations

import json

from app.embeddings.indexing import EmbeddingIndexer
from app.schemas.knowledge import KnowledgeRecordIn
from tests.conftest import MODEL


def test_json_style_import(repo):
    report = repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="What is a closure?",
                answer="Lexical scope function.",
                topic="JavaScript",
                aliases=["JS closure"],
                tags=["scope"],
                subtopics=["functions"],
                difficulty="easy",
                code="function f(){}",
            )
        ]
    )
    assert report.added == 1
    rec = repo.list_active()[0]
    assert rec["aliases"] == ["JS closure"]
    assert rec["tags"] == ["scope"]
    assert rec["code"] == "function f(){}"


def test_jsonl_parse_roundtrip_fields(repo):
    line = json.dumps(
        {
            "question": "What is React?",
            "answer": "UI library.",
            "topic": "React",
            "aliases": ["ReactJS"],
            "tags": ["ui"],
            "status": "active",
            "origin": "imported",
        }
    )
    obj = json.loads(line)
    report = repo.upsert_many([KnowledgeRecordIn.model_validate(obj)])
    assert report.added == 1


def test_duplicate_detection(repo):
    a = KnowledgeRecordIn(question="What is X?", answer="A1", topic="T")
    b = KnowledgeRecordIn(question="What is X?", answer="A1", topic="T")
    r1 = repo.upsert_many([a])
    r2 = repo.upsert_many([b])
    assert r1.added == 1
    assert r2.skipped_duplicate == 1


def test_duplicate_replacement_updates_all_fields(repo):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="What is X?",
                answer="old",
                topic="JavaScript",
                aliases=["a"],
                tags=["t"],
                code="old()",
            )
        ]
    )
    r = repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="What is X?",
                answer="new answer",
                topic="React",
                aliases=["b"],
                tags=["u"],
                code="new()",
                difficulty="hard",
                subtopics=["hooks"],
                status="active",
                origin="user",
            )
        ],
        replace_duplicates=True,
    )
    assert r.updated == 1
    rec = repo.list_active()[0]
    assert rec["answer"] == "new answer"
    assert rec["topic"] == "React"
    assert rec["aliases"] == ["b"]
    assert rec["tags"] == ["u"]
    assert rec["code"] == "new()"
    assert rec["difficulty"] == "hard"
    assert rec["subtopics"] == ["hooks"]
    assert rec["origin"] == "user"


def test_embedding_invalidation_after_update(repo, indexer):
    repo.upsert_many(
        [KnowledgeRecordIn(question="What is Y?", answer="one", topic="React")]
    )
    indexer.reindex()
    assert len(repo.get_embeddings_meta(MODEL)) == 1
    repo.upsert_many(
        [KnowledgeRecordIn(question="What is Y?", answer="two", topic="React")],
        replace_duplicates=True,
    )
    assert len(repo.get_embeddings_meta(MODEL)) == 0


def test_auto_index_when_enabled(repo, indexer):
    report = repo.upsert_many(
        [KnowledgeRecordIn(question="What is Z?", answer="zzz", topic="React")]
    )
    # Simulate main._maybe_index_changed
    er = indexer.reindex(force=False, record_ids=report.changed_ids, purge=False)
    assert er.inserted == 1


def test_import_ok_when_embeddings_disabled(repo, embedder_off):
    idx = EmbeddingIndexer(repo, embedder_off)
    report = repo.upsert_many(
        [KnowledgeRecordIn(question="Q?", answer="A", topic="T")]
    )
    assert report.added == 1
    er = idx.reindex()
    assert er.inserted == 0
    assert er.errors
    repo.rebuild_fts()
    assert repo.stats("x", None, False, False).fts_docs >= 1


def test_import_ok_when_embed_generation_fails(repo):
    def boom(_):
        raise RuntimeError("nope")

    from app.embeddings.embedding_service import EmbeddingService
    from tests.conftest import DIM

    bad = EmbeddingService(MODEL, enabled=True, encoder=boom, dim=DIM)
    idx = EmbeddingIndexer(repo, bad)
    report = repo.upsert_many(
        [KnowledgeRecordIn(question="Q fail?", answer="A", topic="T")]
    )
    assert report.added == 1
    er = idx.reindex(record_ids=report.changed_ids)
    assert er.failed >= 1
    assert repo.get(report.changed_ids[0]) is not None


def test_disabled_removed_from_fts(repo):
    report = repo.upsert_many(
        [KnowledgeRecordIn(question="Live Q?", answer="A", topic="T", status="active")]
    )
    rid = report.changed_ids[0]
    repo.rebuild_fts()
    assert repo.fts_search("Live")
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="Live Q?", answer="A", topic="T", status="disabled"
            )
        ],
        replace_duplicates=True,
    )
    repo.rebuild_fts()
    hits = repo.fts_search("Live")
    assert rid not in [h[0] for h in hits]
