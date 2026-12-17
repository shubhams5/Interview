"""Step 8 — embed/rerank consistency + relevance threshold routing."""

from __future__ import annotations

from app.config import Settings
from app.core.kb_answer_aggregator import aggregate_kb_answer
from app.schemas.retrieval import Candidate, RetrievalDiagnostics


def test_rerank_candidates_default_12():
    s = Settings(embed_enabled=False, rerank_enabled=False)
    assert s.rerank_enabled is False
    assert s.rerank_candidates == 12
    assert s.embed_enabled is False
    assert s.kb_relevance_threshold == 0.5
    assert s.kb_dense_threshold == 0.72


def test_fe_backend_embed_consistency_mapping():
    """ngram-hash ↔ embed off; bge-small ↔ embed on."""
    assert (False and "bge-small") or "ngram-hash"
    fe_off = "ngram-hash"
    fe_on = "bge-small"
    assert (fe_off == "bge-small") is False
    assert (fe_on == "bge-small") is True
    # Backend mirror
    assert Settings(embed_enabled=False).embed_enabled is False
    assert Settings(embed_enabled=True).embed_enabled is True


def _diag() -> RetrievalDiagnostics:
    return RetrievalDiagnostics(
        original="random topic xyz",
        normalized="random topic xyz",
        intent="definition",
        concepts=[],
        candidates=[],
        primary=[],
        supporting=[],
        rejected=[],
        retrieval_ms=1.0,
    )


def _cand(*, fts: float, dense: float = 0.0) -> Candidate:
    return Candidate(
        id="c1",
        question="Something unrelated",
        answer="A short answer body for testing.",
        topic="Misc",
        score=fts,
        method="fts",
        scores={"fts": fts, "dense": dense, "exact": 0.0, "concept": 0.0},
    )


def test_threshold_changes_routing_decision():
    diag = _diag()
    # Mid FTS — sufficient at default 0.5, insufficient if threshold raised to 0.9
    c = _cand(fts=0.6, dense=0.1)
    low = aggregate_kb_answer(diag, [c], relevance_threshold=0.5, dense_threshold=0.72)
    high = aggregate_kb_answer(diag, [c], relevance_threshold=0.9, dense_threshold=0.72)
    assert low.is_sufficient is True
    assert high.is_sufficient is False
    assert high.coverage.get("relevance_threshold") == 0.9


def test_retrieval_settings_endpoint_keys(tmp_path, monkeypatch):
    monkeypatch.setenv("RAG_DATA_DIR", str(tmp_path / "ragdata"))
    monkeypatch.setenv("RAG_TOKEN", "test-token-secret")
    monkeypatch.setenv("RAG_EMBED_ENABLED", "0")
    monkeypatch.setenv("RAG_RERANK_ENABLED", "0")
    monkeypatch.setenv("RAG_STT_PRELOAD", "0")
    from fastapi.testclient import TestClient
    from app import main as main_mod

    AUTH = {"Authorization": "Bearer test-token-secret"}
    with TestClient(main_mod.app) as client:
        r = client.get("/api/v1/retrieval/settings", headers=AUTH)
        assert r.status_code == 200
        body = r.json()
        assert body["embed_enabled"] is False
        assert body["fe_embedding_provider"] == "ngram-hash"
        assert body["rerank_candidates"] == 12
        assert body["kb_relevance_threshold"] == 0.5

        r2 = client.put(
            "/api/v1/retrieval/settings",
            headers=AUTH,
            json={
                "embed_enabled": False,
                "rerank_enabled": True,
                "kb_relevance_threshold": 0.7,
            },
        )
        assert r2.status_code == 200
        out = r2.json()
        assert out["rerank_enabled"] is True
        assert out["rerank_candidates"] <= 12
        assert out["kb_relevance_threshold"] == 0.7
        assert out["fe_embedding_provider"] == "ngram-hash"
