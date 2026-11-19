from __future__ import annotations

import os
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="RAG_", extra="ignore")

    host: str = "127.0.0.1"
    port: int = 8787
    token: str = "dev-token-change-me"
    data_dir: Path = Path("./data")
    db_name: str = "knowledge.sqlite3"

    # Local LLM OpenAI-compatible endpoint (llama.cpp server or Ollama)
    llm_base_url: str = "http://127.0.0.1:11434/v1"
    llm_model: str = "qwen2.5:3b"
    llm_api_key: str = "local"
    llm_max_tokens: int = 250
    llm_temperature: float = 0.2
    llm_timeout_s: float = 120.0

    embed_model: str = "BAAI/bge-small-en-v1.5"
    embed_enabled: bool = False  # set true after user consent / install
    embed_batch_size: int = 32
    embed_max_records: int = 5000
    # HuggingFace id uses L-6 (dashes); older L6 typo kept incompatible
    rerank_model: str = "cross-encoder/ms-marco-MiniLM-L-6-v2"
    rerank_enabled: bool = False
    rerank_candidates: int = 40
    cpu_threads: int = max(1, (os.cpu_count() or 4) // 2)

    retrieval_limit: int = 20
    context_limit: int = 6
    rrf_k: int = 60

    @property
    def db_path(self) -> Path:
        return self.data_dir / self.db_name


def get_settings() -> Settings:
    return Settings()
