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
    # Ensure fresh settings on lifespan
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


def test_stream_rejects_missing_token(api_client):
    r = api_client.post(
        "/api/v1/assistant/stream",
        json={"question": "What is a closure?"},
    )
    assert r.status_code == 401


def test_stream_rejects_invalid_token(api_client):
    r = api_client.post(
        "/api/v1/assistant/stream",
        json={"question": "What is a closure?"},
        headers={"Authorization": "Bearer wrong"},
    )
    assert r.status_code == 401


def test_stream_accepts_valid_token(api_client):
    r = api_client.post(
        "/api/v1/assistant/stream",
        json={"question": "What is a closure?"},
        headers={"Authorization": "Bearer test-token-secret"},
    )
    # May 200 with SSE even if LLM down — auth must pass
    assert r.status_code == 200
    assert "text/event-stream" in r.headers.get("content-type", "")


def test_ask_protected(api_client):
    assert (
        api_client.post("/api/v1/assistant/ask", json={"question": "x"}).status_code
        == 401
    )
    r = api_client.post(
        "/api/v1/assistant/ask",
        json={"question": "What is a closure?"},
        headers={"Authorization": "Bearer test-token-secret"},
    )
    assert r.status_code == 200


def test_reindex_requires_auth_and_reports_disabled(api_client):
    assert api_client.post("/api/v1/knowledge/reindex-embeddings", json={}).status_code == 401
    r = api_client.post(
        "/api/v1/knowledge/reindex-embeddings",
        json={"force": False},
        headers={"Authorization": "Bearer test-token-secret"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is False
    assert "disabled" in (body.get("error") or "").lower() or body["report"]["errors"]


def test_import_protected(api_client):
    assert (
        api_client.post(
            "/api/v1/knowledge/import",
            json={"records": [{"question": "Q?", "answer": "A", "topic": "T"}]},
        ).status_code
        == 401
    )
    r = api_client.post(
        "/api/v1/knowledge/import",
        json={"records": [{"question": "Q?", "answer": "A", "topic": "T"}]},
        headers={"Authorization": "Bearer test-token-secret"},
    )
    assert r.status_code == 200
    assert r.json()["added"] == 1
