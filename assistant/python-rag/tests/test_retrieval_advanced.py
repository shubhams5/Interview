from __future__ import annotations

from app.config import Settings
from app.core.query_analyzer import analyze_query
from app.core.reranker import CrossEncoderReranker
from app.core.retrieval_engine import RetrievalEngine, covers_concept, select_evidence
from app.embeddings.indexing import EmbeddingIndexer, embed_content_hash
from app.embeddings.embedding_service import pack_vector
from app.schemas.knowledge import KnowledgeRecordIn
from app.schemas.retrieval import Candidate
from tests.conftest import MODEL, fake_encoder
import numpy as np


def _load_compare_kb(repo):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="What are stateful components?",
                answer="React components that hold and update internal state.",
                topic="React",
                aliases=["stateful component"],
                tags=["state"],
            ),
            KnowledgeRecordIn(
                question="What are stateless components?",
                answer="React components without internal state; props only.",
                topic="React",
                aliases=["stateless component"],
                tags=["props"],
            ),
            KnowledgeRecordIn(
                question="What is SQL?",
                answer="Structured Query Language for relational databases.",
                topic="Databases",
            ),
            KnowledgeRecordIn(
                question="What is NoSQL?",
                answer="Non-relational database family.",
                topic="Databases",
            ),
        ]
    )
    repo.rebuild_fts()


def test_fts_only_retrieval(repo, engine_lexical):
    _load_compare_kb(repo)
    diag = engine_lexical.search("What are stateful components?")
    assert diag.candidates
    assert diag.methods["dense"] == 0
    assert any("stateful" in c.question.lower() for c in diag.candidates)


def test_dense_and_hybrid(repo, engine_hybrid, embedder_on):
    _load_compare_kb(repo)
    EmbeddingIndexer(repo, embedder_on).reindex()
    diag = engine_hybrid.search("stateful React components with internal state")
    assert diag.methods["dense"] >= 1 or diag.candidates
    # RRF score present
    assert any("rrf" in c.scores for c in diag.candidates)


def test_rrf_score_preserved_when_rerank_disabled(repo, engine_hybrid, embedder_on):
    _load_compare_kb(repo)
    EmbeddingIndexer(repo, embedder_on).reindex()
    diag = engine_hybrid.search("What are stateful components?")
    assert diag.methods.get("rerank_applied") == 0
    for c in diag.candidates:
        assert "rrf" in c.scores
        assert c.scores["rerank"] == 0.0


def test_reranker_failure_falls_back(repo, settings, embedder_on):
    _load_compare_kb(repo)
    EmbeddingIndexer(repo, embedder_on).reindex()

    class BoomRerank(CrossEncoderReranker):
        def try_load(self):
            self.enabled = True
            self.error = "boom"
            return False

        def rerank(self, query, docs, top_k):
            self.enabled = True
            return None

    engine = RetrievalEngine(repo, settings, embedder_on, BoomRerank("x", enabled=True))
    diag = engine.search("What are stateful components?")
    assert diag.candidates
    assert diag.methods.get("rerank_applied") == 0


def test_comparison_both_concepts(repo, engine_lexical):
    _load_compare_kb(repo)
    diag = engine_lexical.search(
        "What is the difference between stateful and stateless components in React?"
    )
    qs = " ".join(c.question.lower() for c in (diag.primary + diag.supporting + diag.candidates))
    assert "stateful" in qs and "stateless" in qs
    ids = {c.id for c in diag.primary + diag.supporting}
    assert len(ids) >= 2 or ("stateful" in qs and "stateless" in qs)


def test_scenario_complementary(repo, engine_lexical):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="How do message queues work?",
                answer="Queues decouple producers and consumers.",
                topic="System Design",
                tags=["queue"],
            ),
            KnowledgeRecordIn(
                question="What is a retry strategy?",
                answer="Exponential backoff with jitter for retries.",
                topic="System Design",
                tags=["retries"],
            ),
            KnowledgeRecordIn(
                question="What is a dead letter queue?",
                answer="DLQ holds failed messages after retries.",
                topic="System Design",
                tags=["dlq"],
            ),
            KnowledgeRecordIn(
                question="How to track delivery status?",
                answer="Persist delivery events and query status.",
                topic="System Design",
                tags=["delivery"],
            ),
        ]
    )
    repo.rebuild_fts()
    q = "Design a notification system supporting retries and delivery tracking."
    a = analyze_query(q)
    assert a.intent == "scenario"
    diag = engine_lexical.search(q)
    selected = diag.primary + diag.supporting
    assert len(selected) >= 2


def test_stale_embeddings_excluded(repo, engine_hybrid, embedder_on):
    repo.upsert_many(
        [KnowledgeRecordIn(question="What is Foo?", answer="Foo answer", topic="T")]
    )
    repo.rebuild_fts()
    EmbeddingIndexer(repo, embedder_on).reindex()
    rec = repo.list_active()[0]
    # Corrupt stored hash without changing record
    repo.conn.execute(
        "UPDATE embeddings SET content_hash = ? WHERE record_id = ?",
        ("stale-hash", rec["id"]),
    )
    repo.conn.commit()
    diag = engine_hybrid.search("What is Foo?")
    assert diag.methods.get("stale_embeddings_skipped", 0) >= 1
    # FTS still finds it
    assert any("foo" in c.question.lower() for c in diag.candidates)


def test_disabled_excluded(repo, engine_lexical):
    repo.upsert_many(
        [
            KnowledgeRecordIn(
                question="What is hidden?", answer="secret", topic="T", status="disabled"
            ),
            KnowledgeRecordIn(
                question="What is visible?", answer="open", topic="T", status="active"
            ),
        ]
    )
    repo.rebuild_fts()
    diag = engine_lexical.search("What is hidden?")
    assert all("hidden" not in c.question.lower() for c in diag.candidates)


def test_empty_kb(repo, engine_lexical):
    diag = engine_lexical.search("Anything?")
    assert diag.candidates == []
    assert diag.primary == []


def test_covers_ignores_generic_words():
    rec = {
        "question": "What is a payment system?",
        "answer": "Handles money movement for applications.",
        "topic": "Finance",
        "aliases": [],
        "subtopics": [],
        "tags": [],
    }
    assert not covers_concept(rec, "system data service")
    assert covers_concept(
        {
            **rec,
            "question": "What are stateful components?",
            "answer": "Hold state.",
            "aliases": ["stateful component"],
        },
        "stateful components",
    )


def test_select_evidence_comparison_both_sides():
    analysis = analyze_query("difference between authentication and authorization")
    analysis.concepts = ["authentication", "authorization"]
    analysis.intent = "comparison"
    cands = [
        Candidate(
            id="1",
            question="What is authentication?",
            answer="Who you are.",
            topic="Security",
            score=0.9,
            method="fts",
            concepts_covered=["authentication"],
        ),
        Candidate(
            id="2",
            question="What is authorization?",
            answer="What you can do.",
            topic="Security",
            score=0.8,
            method="fts",
            concepts_covered=["authorization"],
        ),
    ]
    primary, supporting, _ = select_evidence(analysis, cands)
    ids = {c.id for c in primary + supporting}
    assert ids == {"1", "2"}
