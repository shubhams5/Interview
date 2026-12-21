from __future__ import annotations

import os
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="RAG_", extra="ignore")

    host: str = "127.0.0.1"
    port: int = 8787
    # Required — set RAG_TOKEN. No default (old hard-coded token treated as compromised).
    token: str = ""
    # Stable identity for attach-mode verification
    app_id: str = "interview-assistant"
    data_dir: Path = Path("./data")
    db_name: str = "knowledge.sqlite3"
    # Comma-separated. Empty → built-in localhost / Tauri origins.
    cors_origins: str = ""
    # Refuse non-loopback bind unless explicitly allowed (packaged safety).
    allow_remote: bool = False

    # Local LLM OpenAI-compatible endpoint (llama.cpp server or Ollama)
    llm_base_url: str = "http://127.0.0.1:11434/v1"
    llm_model: str = "qwen2.5:3b"
    llm_api_key: str = "local"
    llm_max_tokens: int = 800
    llm_temperature: float = 0.2
    llm_timeout_s: float = 120.0

    embed_model: str = "BAAI/bge-small-en-v1.5"
    embed_enabled: bool = False  # user-visible consent; FE ngram-hash when false
    embed_batch_size: int = 32
    embed_max_records: int = 5000
    # HuggingFace id uses L-6 (dashes); older L6 typo kept incompatible
    rerank_model: str = "cross-encoder/ms-marco-MiniLM-L-6-v2"
    rerank_enabled: bool = False
    # Cross-encoder over many candidates is slow — 12 default when rerank on
    rerank_candidates: int = 12
    cpu_threads: int = max(1, (os.cpu_count() or 4) // 2)

    retrieval_limit: int = 20
    context_limit: int = 6
    rrf_k: int = 60
    # Min FTS/concept score for KB-sufficient vs LLM fallback (documented default 0.5).
    # Dense cosine floor for weak-hit rejection stays kb_dense_threshold (default 0.72).
    kb_relevance_threshold: float = 0.5
    kb_dense_threshold: float = 0.72

    # STT (Faster-Whisper) — optional heavy dep; preload warms in background
    stt_model: str = os.environ.get("WHISPER_MODEL", "base.en")
    stt_device: str = os.environ.get("WHISPER_DEVICE", "cpu")
    stt_compute_type: str = os.environ.get("WHISPER_COMPUTE", "int8")
    stt_preload: bool = True
    stt_vocab_bias_enabled: bool = True
    stt_initial_prompt: str = (
        "Software engineering interview: Next.js, Node.js, TypeScript, NestJS, "
        "React, PostgreSQL, MongoDB, Kubernetes, Docker, GraphQL, Redis."
    )
    stt_hotwords: str = (
        "Next.js, Node.js, TypeScript, NestJS, React, PostgreSQL, "
        "MongoDB, Kubernetes, Docker, GraphQL, Redis"
    )
    # Current-utterance rolling preview window + full-utterance cap (seconds)
    stt_max_window_s: float = 8.0
    stt_max_utterance_s: float = 60.0
    stt_max_upload_bytes: int = 8_000_000
    stt_max_audio_sec: float = 60.0
    stt_max_sessions: int = 32
    stt_session_ttl_s: float = 600.0
    # Client-facing cadence hints (FE reads via health; also documented defaults)
    stt_partial_interval_ms: int = 600
    stt_silence_commit_ms: int = 900
    stt_min_speech_ms: int = 400

    @property
    def db_path(self) -> Path:
        return self.data_dir / self.db_name

    def cors_origin_list(self) -> list[str]:
        raw = (self.cors_origins or "").strip()
        if raw:
            return [o.strip() for o in raw.split(",") if o.strip()]
        return [
            "http://localhost:1420",
            "http://127.0.0.1:1420",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "tauri://localhost",
            "http://tauri.localhost",
            "https://tauri.localhost",
        ]

    def assert_bind_safe(self) -> None:
        host = (self.host or "").strip().lower()
        loopback = host in ("127.0.0.1", "localhost", "::1")
        if not loopback and not self.allow_remote:
            raise RuntimeError(
                f"Refusing to bind RAG_HOST={self.host!r} (not loopback). "
                "Set RAG_ALLOW_REMOTE=1 only for deliberate non-local use."
            )

    def assert_token_required(self) -> None:
        if not (self.token or "").strip():
            raise RuntimeError(
                "RAG_TOKEN is required. Set env RAG_TOKEN before starting. "
                "Desktop Tauri generates a per-install token automatically. "
                "Never reuse a hard-coded or previously shared token."
            )


def get_settings() -> Settings:
    return Settings()
