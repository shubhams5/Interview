from __future__ import annotations

import tempfile
from pathlib import Path

from app.core.query_analyzer import analyze_query
from app.core.rrf import reciprocal_rank_fusion
from app.core.retrieval_engine import RetrievalEngine, select_evidence
from app.core.reranker import CrossEncoderReranker
from app.embeddings.embedding_service import EmbeddingService
from app.config import Settings
from app.schemas.knowledge import KnowledgeRecordIn
from app.schemas.retrieval import Candidate
from app.storage.database import connect, init_db
from app.storage.repository import KnowledgeRepository, topic_key


def test_topic_normalize():
    assert topic_key("Javascript") == topic_key("javascript")
    assert topic_key("NodeJS") == "node.js"


def test_comparison_concepts():
    a = analyze_query("What is the difference between var, let and const?")
    assert a.intent == "comparison"
    assert set(x.lower() for x in a.concepts) >= {"var", "let", "const"}


def test_stateful_stateless_concepts():
    a = analyze_query(
        "What is the difference between stateful and stateless components in React?"
    )
    assert a.intent == "comparison"
    joined = " ".join(a.concepts).lower()
    assert "stateful" in joined and "stateless" in joined


def test_rrf_merges():
    fused = reciprocal_rank_fusion([["a", "b"], ["b", "c"]], k=60)
    ids = [i for i, _ in fused]
    assert ids[0] in {"a", "b"}
    assert "b" in ids


def test_evidence_keeps_complementary():
    analysis = analyze_query("What is the difference between stateful and stateless components?")
    cands = [
        Candidate(
            id="1",
            question="What are stateful components?",
            answer="Have internal state.",
            topic="React",
            score=0.9,
            method="fts",
            concepts_covered=["stateful components"],
        ),
        Candidate(
            id="2",
            question="What are stateless components?",
            answer="No internal state.",
            topic="React",
            score=0.7,
            method="fts",
            concepts_covered=["stateless components"],
        ),
    ]
    # Fix concept names to match analyzer output loosely
    analysis.concepts = ["stateful components", "stateless components"]
    cands[0].concepts_covered = ["stateful components"]
    cands[1].concepts_covered = ["stateless components"]
    primary, supporting, _ = select_evidence(analysis, cands)
    ids = {c.id for c in primary + supporting}
    assert ids == {"1", "2"}


def test_sqlite_import_and_search():
    with tempfile.TemporaryDirectory() as td:
        db = Path(td) / "t.sqlite3"
        conn = connect(db)
        init_db(conn)
        repo = KnowledgeRepository(conn)
        report = repo.upsert_many(
            [
                KnowledgeRecordIn(
                    question="What is a closure?",
                    answer="A function with lexical scope.",
                    topic="JavaScript",
                    origin="bundled",
                ),
                KnowledgeRecordIn(
                    question="What are stateful components?",
                    answer="Components with state.",
                    topic="React",
                    origin="bundled",
                ),
                KnowledgeRecordIn(
                    question="What are stateless components?",
                    answer="Components without state.",
                    topic="React",
                    origin="bundled",
                ),
            ]
        )
        assert report.added == 3
        repo.rebuild_fts()
        # duplicate import
        report2 = repo.upsert_many(
            [
                KnowledgeRecordIn(
                    question="What is a closure?",
                    answer="A function with lexical scope.",
                    topic="JavaScript",
                )
            ]
        )
        assert report2.skipped_duplicate == 1

        settings = Settings(data_dir=Path(td), embed_enabled=False, rerank_enabled=False)
        engine = RetrievalEngine(
            repo,
            settings,
            EmbeddingService("x", enabled=False),
            CrossEncoderReranker("y", enabled=False),
        )
        diag = engine.search("What is a closure?")
        assert diag.candidates
        assert any("closure" in c.question.lower() for c in diag.candidates)

        diag2 = engine.search(
            "What is the difference between stateful and stateless components?"
        )
        covered = set()
        for c in diag2.primary + diag2.supporting + diag2.candidates[:5]:
            covered |= set(c.concepts_covered)
        # At least retrieve both records somehow
        qs = " ".join(c.question.lower() for c in diag2.candidates[:8])
        assert "stateful" in qs and "stateless" in qs
        conn.close()
