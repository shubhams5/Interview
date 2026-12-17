"""Phase 6 — health split, bind safety, CORS config."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def api_client(tmp_path, monkeypatch):
    monkeypatch.setenv("RAG_DATA_DIR", str(tmp_path / "ragdata"))
    monkeypatch.setenv("RAG_TOKEN", "test-token-secret")
    monkeypatch.setenv("RAG_EMBED_ENABLED", "0")
    monkeypatch.setenv("RAG_RERANK_ENABLED", "0")
    monkeypatch.setenv("RAG_HOST", "127.0.0.1")
    from app import main as main_mod
    from app.config import Settings

    main_mod.state.settings = Settings(
        data_dir=tmp_path / "ragdata",
        token="test-token-secret",
        embed_enabled=False,
        rerank_enabled=False,
    )
    with TestClient(main_mod.app) as client:
        yield client


def test_health_is_liveness_only(api_client):
    r = api_client.get("/api/v1/health")
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    assert body.get("alive") is True
    assert "llm" not in body  # must not block on providers


def test_ready_exposes_rag_without_llm(api_client):
    r = api_client.get("/api/v1/ready")
    assert r.status_code == 200
    body = r.json()
    assert body["ready"] is True
    assert body.get("app_id") == "interview-assistant"
    assert "records" in body
    assert "llm" not in body


def test_health_rag_and_stt(api_client):
    assert api_client.get("/api/v1/health/rag").status_code == 200
    assert api_client.get("/api/v1/health/stt").status_code == 200


def test_bind_refuses_non_loopback():
    from app.config import Settings

    s = Settings(host="0.0.0.0", allow_remote=False)
    with pytest.raises(RuntimeError, match="Refusing to bind"):
        s.assert_bind_safe()


def test_bind_allows_remote_when_flagged():
    from app.config import Settings

    Settings(host="0.0.0.0", allow_remote=True).assert_bind_safe()


def test_cors_default_origins_no_wildcard():
    from app.config import Settings

    origins = Settings().cors_origin_list()
    assert "*" not in origins
    assert any("127.0.0.1" in o or "localhost" in o for o in origins)
