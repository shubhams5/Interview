"""Step 9 — token required, identity, secrets migration (no real network/mic)."""

from __future__ import annotations

import json

import pytest
from fastapi.testclient import TestClient


def test_settings_refuse_empty_token():
    from app.config import Settings

    with pytest.raises(RuntimeError, match="RAG_TOKEN is required"):
        Settings(token="").assert_token_required()
    with pytest.raises(RuntimeError, match="RAG_TOKEN is required"):
        Settings(token="   ").assert_token_required()
    Settings(token="ok-secret").assert_token_required()  # no raise


def test_lifespan_refuses_missing_token(tmp_path, monkeypatch):
    monkeypatch.setenv("RAG_DATA_DIR", str(tmp_path / "ragdata"))
    monkeypatch.delenv("RAG_TOKEN", raising=False)
    monkeypatch.setenv("RAG_TOKEN", "")
    monkeypatch.setenv("RAG_EMBED_ENABLED", "0")
    monkeypatch.setenv("RAG_RERANK_ENABLED", "0")
    monkeypatch.setenv("RAG_HOST", "127.0.0.1")

    from app import main as main_mod

    with pytest.raises(RuntimeError, match="RAG_TOKEN is required"):
        with TestClient(main_mod.app):
            pass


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
        app_id="interview-assistant",
        embed_enabled=False,
        rerank_enabled=False,
    )
    with TestClient(main_mod.app) as client:
        yield client


def test_ready_includes_app_id(api_client):
    r = api_client.get("/api/v1/ready")
    assert r.status_code == 200
    assert r.json()["app_id"] == "interview-assistant"


def test_identity_requires_auth(api_client):
    assert api_client.get("/api/v1/identity").status_code == 401
    bad = api_client.get(
        "/api/v1/identity", headers={"Authorization": "Bearer wrong"}
    )
    assert bad.status_code == 401


def test_identity_ok_with_token(api_client):
    r = api_client.get(
        "/api/v1/identity",
        headers={"Authorization": "Bearer test-token-secret"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    assert body["app_id"] == "interview-assistant"
    assert "token" not in body
    assert "secret" not in json.dumps(body).lower()


def test_llm_settings_never_echo_full_keys(api_client):
    # Push a key via API — response must mask, never echo full value
    secret = "sk-test-full-secret-value-xyz"
    r = api_client.put(
        "/api/v1/llm/openrouter-key",
        headers={"Authorization": "Bearer test-token-secret"},
        json={"api_key": secret},
    )
    assert r.status_code == 200
    text = r.text
    assert secret not in text
    body = r.json()
    assert body["openrouter_key_configured"] is True
    assert secret not in json.dumps(body)


def test_migrate_llm_secrets_deletes_file(tmp_path, monkeypatch):
    monkeypatch.delenv("RAG_OPENROUTER_API_KEY", raising=False)
    monkeypatch.delenv("RAG_GROQ_API_KEY", raising=False)
    monkeypatch.delenv("RAG_GEMINI_API_KEY", raising=False)
    from app.llm.provider_config import ProviderConfigStore

    data = tmp_path / "ragdata"
    data.mkdir()
    secrets = data / "llm_secrets.json"
    secrets.write_text(
        json.dumps(
            {
                "openrouter_api_key": "or-migrated-key",
                "groq_api_key": "groq-migrated",
                "gemini_api_key": "",
            }
        ),
        encoding="utf-8",
    )
    store = ProviderConfigStore(data)
    cfg = store.load()
    assert store.migrated_secrets_file is True
    assert not secrets.is_file()
    assert cfg.openrouter_api_key == "or-migrated-key"
    assert cfg.groq_api_key == "groq-migrated"
    # Second load: no file, keys empty unless env
    store2 = ProviderConfigStore(data)
    cfg2 = store2.load()
    assert store2.migrated_secrets_file is False
    assert cfg2.openrouter_api_key == ""


def test_set_provider_key_does_not_write_secrets_file(tmp_path, monkeypatch):
    monkeypatch.delenv("RAG_OPENROUTER_API_KEY", raising=False)
    from app.llm.provider_config import ProviderConfigStore

    data = tmp_path / "ragdata"
    store = ProviderConfigStore(data)
    store.load()
    store.set_provider_key("openrouter", "sk-should-not-hit-disk")
    store.set_provider_key("groq", "g-key")
    assert not store.secrets_path.is_file()
    assert store.cfg.openrouter_api_key == "sk-should-not-hit-disk"


def test_env_keys_win_over_migrated_file(tmp_path, monkeypatch):
    monkeypatch.setenv("RAG_OPENROUTER_API_KEY", "from-env")
    from app.llm.provider_config import ProviderConfigStore

    data = tmp_path / "ragdata"
    data.mkdir()
    (data / "llm_secrets.json").write_text(
        json.dumps({"openrouter_api_key": "from-file"}),
        encoding="utf-8",
    )
    store = ProviderConfigStore(data)
    cfg = store.load()
    assert cfg.openrouter_api_key == "from-env"
    assert not store.secrets_path.is_file()
