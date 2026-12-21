"""Step 4: Backend settings persistence, round-trip APIs, and out-of-range validation."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.llm.prompts import build_messages
from app.schemas.retrieval import Candidate

TOKEN = "test-token-secret"
AUTH = {"Authorization": f"Bearer {TOKEN}"}


def _env(monkeypatch, tmp_path) -> None:
    monkeypatch.setenv("RAG_DATA_DIR", str(tmp_path / "ragdata"))
    monkeypatch.setenv("RAG_TOKEN", TOKEN)
    monkeypatch.setenv("RAG_EMBED_ENABLED", "0")
    monkeypatch.setenv("RAG_RERANK_ENABLED", "0")
    monkeypatch.setenv("RAG_STT_PRELOAD", "0")


def test_stt_retrieval_and_provider_timeouts_roundtrip_and_persist(tmp_path, monkeypatch):
    _env(monkeypatch, tmp_path)
    from app import main as main_mod

    with TestClient(main_mod.app) as client:
        # 1. STT settings round-trip + Whisper model change restarts speech engine
        r_stt = client.put(
            "/api/v1/stt/settings",
            headers=AUTH,
            json={
                "model": "small.en",
                "device": "cpu",
                "compute_type": "float32",
                "max_window_s": 10.0,
                "max_utterance_s": 90.0,
                "partial_interval_ms": 500,
                "silence_commit_ms": 1200,
                "min_speech_ms": 350,
            },
        )
        assert r_stt.status_code == 200, r_stt.text
        stt_body = r_stt.json()
        assert stt_body["model"] == "small.en"
        assert stt_body["compute_type"] == "float32"
        assert stt_body["max_window_s"] == 10.0
        assert stt_body["max_utterance_s"] == 90.0
        assert stt_body["partial_interval_ms"] == 500
        assert stt_body["silence_commit_ms"] == 1200
        assert stt_body["min_speech_ms"] == 350
        assert stt_body["restarted"] is True

        # 2. Retrieval settings round-trip
        r_ret = client.put(
            "/api/v1/retrieval/settings",
            headers=AUTH,
            json={
                "retrieval_limit": 35,
                "context_limit": 4,
                "rerank_candidates": 18,
                "kb_relevance_threshold": 0.65,
                "kb_dense_threshold": 0.78,
            },
        )
        assert r_ret.status_code == 200, r_ret.text
        ret_body = r_ret.json()
        assert ret_body["retrieval_limit"] == 35
        assert ret_body["context_limit"] == 4
        assert ret_body["rerank_candidates"] == 18
        assert ret_body["kb_relevance_threshold"] == 0.65
        assert ret_body["kb_dense_threshold"] == 0.78

        # 3. Per-provider timeouts round-trip
        for pid, ft, tt in [
            ("groq", 5.0, 20.0),
            ("gemini", 7.0, 35.0),
            ("openrouter", 9.0, 40.0),
            ("ollama", 18.0, 140.0),
        ]:
            r_p = client.put(
                "/api/v1/llm/providers",
                headers=AUTH,
                json={
                    "provider_id": pid,
                    "first_token_timeout_s": ft,
                    "total_timeout_s": tt,
                },
            )
            assert r_p.status_code == 200, r_p.text

    # Re-open a fresh lifespan instance against the same RAG_DATA_DIR to verify persistence
    with TestClient(main_mod.app) as client2:
        g_stt = client2.get("/api/v1/stt/settings", headers=AUTH).json()
        assert g_stt["model"] == "small.en"
        assert g_stt["compute_type"] == "float32"
        assert g_stt["max_window_s"] == 10.0
        assert g_stt["max_utterance_s"] == 90.0
        assert g_stt["partial_interval_ms"] == 500
        assert g_stt["silence_commit_ms"] == 1200
        assert g_stt["min_speech_ms"] == 350

        g_ret = client2.get("/api/v1/retrieval/settings", headers=AUTH).json()
        assert g_ret["retrieval_limit"] == 35
        assert g_ret["context_limit"] == 4
        assert g_ret["rerank_candidates"] == 18
        assert g_ret["kb_relevance_threshold"] == 0.65
        assert g_ret["kb_dense_threshold"] == 0.78

        g_prov = client2.get("/api/v1/llm/providers", headers=AUTH).json()
        by_id = {p["id"]: p for p in g_prov["providers"]}
        assert by_id["groq"]["first_token_timeout_s"] == 5.0
        assert by_id["groq"]["total_timeout_s"] == 20.0
        assert by_id["ollama"]["first_token_timeout_s"] == 18.0
        assert by_id["ollama"]["total_timeout_s"] == 140.0


def test_settings_reject_out_of_range_values(tmp_path, monkeypatch):
    _env(monkeypatch, tmp_path)
    from app import main as main_mod

    with TestClient(main_mod.app) as client:
        # STT invalid ranges
        for bad_stt in [
            {"model": ""},
            {"device": "tpu"},
            {"compute_type": "int4"},
            {"max_window_s": 0.2},
            {"max_utterance_s": 2.0},
            {"max_window_s": 20.0, "max_utterance_s": 10.0},
            {"partial_interval_ms": 20},
            {"silence_commit_ms": 50},
            {"min_speech_ms": 10},
        ]:
            r = client.put("/api/v1/stt/settings", headers=AUTH, json=bad_stt)
            assert r.status_code == 422, f"expected 422 for {bad_stt}, got {r.status_code}"

        # Retrieval invalid ranges
        for bad_ret in [
            {"retrieval_limit": 0},
            {"retrieval_limit": 200},
            {"context_limit": 0},
            {"context_limit": 25},
            {"rerank_candidates": 0},
            {"rerank_candidates": 90},
            {"kb_relevance_threshold": 1.5},
            {"kb_dense_threshold": -0.2},
        ]:
            r = client.put("/api/v1/retrieval/settings", headers=AUTH, json=bad_ret)
            assert r.status_code == 422, f"expected 422 for {bad_ret}, got {r.status_code}"

        # Provider timeout invalid ranges
        for bad_prov in [
            {"provider_id": "groq", "first_token_timeout_s": 0.5, "total_timeout_s": 10.0},
            {"provider_id": "groq", "first_token_timeout_s": 5.0, "total_timeout_s": 500.0},
            {"provider_id": "groq", "first_token_timeout_s": 25.0, "total_timeout_s": 10.0},
        ]:
            r = client.put("/api/v1/llm/providers", headers=AUTH, json=bad_prov)
            assert r.status_code == 422, f"expected 422 for {bad_prov}, got {r.status_code}"


def test_build_messages_respects_context_limit():
    ev = [
        Candidate(
            id=f"c{i}",
            question=f"Q{i}?",
            answer=f"A{i}",
            topic="T",
            score=0.9,
            method="fts",
        )
        for i in range(1, 8)
    ]
    msgs = build_messages("Test?", "general", ["t"], ev, max_evidence=3)
    user_msg = msgs[-1]["content"]
    assert "[3]" in user_msg
    assert "[4]" not in user_msg
