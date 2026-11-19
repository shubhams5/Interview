from __future__ import annotations

from pathlib import Path

import numpy as np
import pytest

from app.embeddings.embedding_service import EmbeddingService, pack_vector, unpack_vector
from app.embeddings.indexing import EmbeddingIndexer, build_embed_text, embed_content_hash
from app.schemas.knowledge import KnowledgeRecordIn
from app.storage.database import SCHEMA_VERSION, connect, init_db
from app.storage.repository import KnowledgeRepository
from tests.conftest import DIM, MODEL, fake_encoder


def _seed(repo: KnowledgeRepository, n: int = 2):
    rows = [
        KnowledgeRecordIn(
            question=f"What is topic {i}?",
            answer=f"Answer about topic {i} with detail.",
            topic="JavaScript" if i % 2 == 0 else "React",
            aliases=[f"alias-{i}"],
            tags=[f"tag-{i}"],
            subtopics=[f"sub-{i}"],
            origin="imported",
        )
        for i in range(n)
    ]
    return repo.upsert_many(rows)


def test_new_records_receive_embeddings(repo, indexer):
    _seed(repo, 3)
    report = indexer.reindex(force=False)
    assert report.inserted == 3
    assert report.failed == 0
    assert report.skipped == 0
    meta = repo.get_embeddings_meta(MODEL)
    assert len(meta) == 3


def test_unchanged_records_skipped(repo, indexer):
    _seed(repo, 2)
    r1 = indexer.reindex()
    assert r1.inserted == 2
    r2 = indexer.reindex()
    assert r2.skipped == 2
    assert r2.inserted == 0
    assert r2.updated == 0


def test_changed_records_updated(repo, indexer):
    _seed(repo, 1)
    indexer.reindex()
    report = repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="What is topic 0?",
                answer="CHANGED answer text for reindex.",
                topic="JavaScript",
                aliases=["alias-0"],
                tags=["tag-0"],
                subtopics=["sub-0"],
            )
        ],
        replace_duplicates=True,
    )
    assert report.updated == 1
    # invalidation cleared embeddings
    assert len(repo.get_embeddings_meta(MODEL)) == 0
    r2 = indexer.reindex()
    assert r2.inserted == 1


def test_model_change_triggers_reindex(repo, embedder_on):
    _seed(repo, 1)
    idx_a = EmbeddingIndexer(repo, embedder_on, batch_size=2)
    idx_a.reindex()
    assert len(repo.get_embeddings_meta(MODEL)) == 1

    other = EmbeddingService("other-model", enabled=True, encoder=fake_encoder, dim=DIM)
    idx_b = EmbeddingIndexer(repo, other, batch_size=2)
    r = idx_b.reindex()
    assert r.inserted == 1
    # both models coexist (composite PK)
    assert len(repo.get_embeddings_meta(MODEL)) == 1
    assert len(repo.get_embeddings_meta("other-model")) == 1


def test_disabled_not_indexed(repo, indexer):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="Disabled Q?",
                answer="Hidden.",
                topic="React",
                status="disabled",
            )
        ]
    )
    r = indexer.reindex()
    assert r.total_active == 0
    assert r.inserted == 0


def test_orphan_embeddings_purged(repo, indexer):
    _seed(repo, 1)
    indexer.reindex()
    rid = list(repo.get_embeddings_meta(MODEL).keys())[0]
    repo.conn.execute("DELETE FROM knowledge_records WHERE id = ?", (rid,))
    repo.conn.commit()
    # FK cascade may already remove; if not, purge
    r = indexer.reindex(purge=True)
    assert rid not in repo.get_embeddings_meta(MODEL)
    assert r.purged_orphans >= 0


def test_reindex_idempotent(repo, indexer):
    _seed(repo, 2)
    a = indexer.reindex()
    b = indexer.reindex()
    c = indexer.reindex(force=True)
    assert a.inserted == 2
    assert b.skipped == 2
    assert c.updated == 2 or c.inserted + c.updated == 2


def test_invalid_vector_handled(repo, embedder_on):
    _seed(repo, 1)
    rid = repo.list_active()[0]["id"]
    # store malformed blob
    repo.upsert_embedding(
        record_id=rid,
        model=MODEL,
        dim=DIM,
        vector=b"short",
        content_hash="dead",
        updated_at="now",
    )
    repo.conn.commit()

    from app.config import Settings
    from app.core.reranker import CrossEncoderReranker
    from app.core.retrieval_engine import RetrievalEngine

    engine = RetrievalEngine(
        repo,
        Settings(embed_enabled=True),
        embedder_on,
        CrossEncoderReranker("x", enabled=False),
    )
    # Must not crash — lexical still works
    diag = engine.search("What is topic 0?")
    assert diag.methods.get("bad_embeddings_skipped", 0) >= 1 or diag.candidates is not None


def test_embed_failure_does_not_corrupt_kb(repo):
    def boom(_texts):
        raise RuntimeError("boom")

    bad = EmbeddingService(MODEL, enabled=True, encoder=boom, dim=DIM)
    idx = EmbeddingIndexer(repo, bad, batch_size=2)
    _seed(repo, 2)
    before = repo.stats("x", None, False, False).total
    r = idx.reindex()
    assert r.failed == 2
    assert repo.stats("x", None, False, False).total == before


def test_persistence_across_reconnect(db_path, embedder_on):
    conn1 = connect(db_path)
    init_db(conn1)
    repo1 = KnowledgeRepository(conn1)
    _seed(repo1, 2)
    EmbeddingIndexer(repo1, embedder_on).reindex()
    conn1.close()

    conn2 = connect(db_path)
    init_db(conn2)
    repo2 = KnowledgeRepository(conn2)
    meta = repo2.get_embeddings_meta(MODEL)
    assert len(meta) == 2
    row = conn2.execute(
        "SELECT dim, vector FROM embeddings WHERE model = ? LIMIT 1", (MODEL,)
    ).fetchone()
    v = unpack_vector(row["vector"], int(row["dim"]))
    assert v.shape == (DIM,)
    assert abs(float(np.linalg.norm(v)) - 1.0) < 1e-3
    conn2.close()


def test_embed_text_includes_metadata():
    rec = {
        "question": "Q?",
        "answer": "A",
        "topic": "React",
        "subtopics": ["hooks"],
        "aliases": ["alias"],
        "tags": ["t1"],
    }
    text = build_embed_text(rec)
    assert "Question:" in text and "Answer:" in text
    assert "Topic:" in text and "Aliases:" in text
    assert embed_content_hash(rec) == embed_content_hash(rec)


def test_schema_migration_v2(tmp_path: Path):
    db = tmp_path / "legacy.sqlite3"
    conn = connect(db)
    # Simulate v1 single-PK embeddings
    conn.executescript(
        """
        CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        INSERT INTO meta(key, value) VALUES ('schema_version', '1');
        CREATE TABLE knowledge_records (
          id TEXT PRIMARY KEY,
          question TEXT NOT NULL,
          answer TEXT NOT NULL,
          topic TEXT NOT NULL,
          topic_key TEXT NOT NULL,
          subtopics_json TEXT NOT NULL DEFAULT '[]',
          difficulty TEXT,
          aliases_json TEXT NOT NULL DEFAULT '[]',
          tags_json TEXT NOT NULL DEFAULT '[]',
          status TEXT NOT NULL DEFAULT 'active',
          origin TEXT NOT NULL DEFAULT 'imported',
          source_json TEXT,
          sources_json TEXT NOT NULL DEFAULT '[]',
          code TEXT,
          content_hash TEXT,
          created_at TEXT,
          updated_at TEXT
        );
        CREATE TABLE embeddings (
          record_id TEXT PRIMARY KEY REFERENCES knowledge_records(id) ON DELETE CASCADE,
          model TEXT NOT NULL,
          dim INTEGER NOT NULL,
          vector BLOB NOT NULL,
          content_hash TEXT,
          updated_at TEXT
        );
        """
    )
    conn.execute(
        "INSERT INTO knowledge_records(id, question, answer, topic, topic_key) VALUES (?,?,?,?,?)",
        ("r1", "Q", "A", "T", "t"),
    )
    blob = pack_vector(np.ones(4, dtype=np.float32) / 2)
    conn.execute(
        "INSERT INTO embeddings(record_id, model, dim, vector, content_hash, updated_at) VALUES (?,?,?,?,?,?)",
        ("r1", MODEL, 4, blob, "h", "t"),
    )
    conn.commit()
    init_db(conn)  # migrate
    ver = conn.execute("SELECT value FROM meta WHERE key='schema_version'").fetchone()["value"]
    assert int(ver) == SCHEMA_VERSION
    row = conn.execute("SELECT record_id, model FROM embeddings").fetchone()
    assert row["record_id"] == "r1" and row["model"] == MODEL
    # Composite PK allows second model
    conn.execute(
        "INSERT INTO embeddings(record_id, model, dim, vector, content_hash, updated_at) VALUES (?,?,?,?,?,?)",
        ("r1", "other", 4, blob, "h2", "t"),
    )
    conn.commit()
    n = conn.execute("SELECT COUNT(*) AS c FROM embeddings").fetchone()["c"]
    assert n == 2
    conn.close()
