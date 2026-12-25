from __future__ import annotations

import json
import logging
import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Literal, Optional

from app.llm.registry import DEFAULT_GEMINI_MODEL, DEFAULT_GROQ_MODEL

log = logging.getLogger("rag.llm.config")

LEGACY_GEMINI_MODEL = "gemini-2.0-flash"

ProviderMode = Literal[
    "openrouter",
    "ollama",
    "openrouter-then-ollama",
    "ollama-then-openrouter",
    "chain",
]


def _mask(key: str) -> str:
    if not key:
        return ""
    return (key[:4] + "…" + key[-4:]) if len(key) > 10 else "****"


@dataclass
class LlmRuntimeConfig:
    mode: ProviderMode = "chain"
    openrouter_model: str = "openai/gpt-4o-mini"
    openrouter_fallback_model: str = "openai/gpt-4o-mini"
    ollama_base_url: str = "http://127.0.0.1:11434/v1"
    ollama_model: str = "qwen2.5:3b"
    ollama_keep_alive: str = "30m"
    groq_model: str = DEFAULT_GROQ_MODEL
    gemini_model: str = DEFAULT_GEMINI_MODEL
    provider_order: list[str] = field(
        default_factory=lambda: ["groq", "gemini", "openrouter", "ollama"]
    )
    provider_timeouts: dict[str, dict[str, float]] = field(default_factory=dict)
    # Never serialize full key into public API responses
    openrouter_api_key: str = field(default="", repr=False)
    groq_api_key: str = field(default="", repr=False)
    gemini_api_key: str = field(default="", repr=False)

    def public_dict(self) -> dict[str, Any]:
        return {
            "mode": self.mode,
            "openrouter_model": self.openrouter_model,
            "openrouter_fallback_model": self.openrouter_fallback_model,
            "ollama_base_url": self.ollama_base_url,
            "ollama_model": self.ollama_model,
            "ollama_keep_alive": self.ollama_keep_alive,
            "groq_model": self.groq_model,
            "gemini_model": self.gemini_model,
            "provider_order": list(self.provider_order),
            "provider_timeouts": {
                k: dict(v) for k, v in self.provider_timeouts.items()
            },
            "openrouter_key_configured": bool(self.openrouter_api_key),
            "openrouter_key_masked": _mask(self.openrouter_api_key),
            "groq_key_configured": bool(self.groq_api_key),
            "groq_key_masked": _mask(self.groq_api_key),
            "gemini_key_configured": bool(self.gemini_api_key),
            "gemini_key_masked": _mask(self.gemini_api_key),
        }


class ProviderConfigStore:
    """Provider prefs on disk; API keys in memory / env / OS keyring only.

    Legacy llm_secrets.json is migrated once (load into memory, delete file).
    Never rewrite that file.
    """

    def __init__(self, data_dir: Path):
        self.data_dir = data_dir
        self.config_path = data_dir / "llm_settings.json"
        self.secrets_path = data_dir / "llm_secrets.json"
        self.cfg = LlmRuntimeConfig()
        self.migrated_secrets_file = False

    def load(self) -> LlmRuntimeConfig:
        self.data_dir.mkdir(parents=True, exist_ok=True)
        if self.config_path.is_file():
            try:
                raw = json.loads(self.config_path.read_text(encoding="utf-8"))
                self.cfg.mode = raw.get("mode") or self.cfg.mode
                self.cfg.openrouter_model = raw.get("openrouter_model") or self.cfg.openrouter_model
                self.cfg.openrouter_fallback_model = (
                    raw.get("openrouter_fallback_model") or self.cfg.openrouter_fallback_model
                )
                self.cfg.ollama_base_url = raw.get("ollama_base_url") or self.cfg.ollama_base_url
                self.cfg.ollama_model = raw.get("ollama_model") or self.cfg.ollama_model
                self.cfg.ollama_keep_alive = raw.get("ollama_keep_alive") or self.cfg.ollama_keep_alive
                self.cfg.groq_model = raw.get("groq_model") or self.cfg.groq_model
                self.cfg.gemini_model = raw.get("gemini_model") or self.cfg.gemini_model
                if self.cfg.gemini_model == LEGACY_GEMINI_MODEL:
                    self.cfg.gemini_model = DEFAULT_GEMINI_MODEL
                order = raw.get("provider_order")
                if isinstance(order, list) and order:
                    self.cfg.provider_order = [str(x) for x in order]
                timeouts = raw.get("provider_timeouts")
                if isinstance(timeouts, dict):
                    clean_to: dict[str, dict[str, float]] = {}
                    for pid, entry in timeouts.items():
                        if not isinstance(entry, dict):
                            continue
                        row: dict[str, float] = {}
                        if isinstance(entry.get("first_token_timeout_s"), (int, float)):
                            row["first_token_timeout_s"] = float(entry["first_token_timeout_s"])
                        if isinstance(entry.get("total_timeout_s"), (int, float)):
                            row["total_timeout_s"] = float(entry["total_timeout_s"])
                        if row:
                            clean_to[str(pid)] = row
                    self.cfg.provider_timeouts = clean_to
            except Exception as e:  # noqa: BLE001
                log.warning("Failed to load llm_settings.json: %s", e)

        # One-shot migrate legacy plaintext secrets file → memory, then delete.
        # Desktop also migrates into OS keyring before spawn; this covers bare python -m.
        file_or = file_groq = file_gem = ""
        if self.secrets_path.is_file():
            try:
                sec = json.loads(self.secrets_path.read_text(encoding="utf-8"))
                if isinstance(sec, dict):
                    file_or = (sec.get("openrouter_api_key") or "").strip()
                    file_groq = (sec.get("groq_api_key") or "").strip()
                    file_gem = (sec.get("gemini_api_key") or "").strip()
            except Exception as e:  # noqa: BLE001
                log.warning("Failed to read llm_secrets.json during migrate: %s", e)
            try:
                self.secrets_path.unlink()
                self.migrated_secrets_file = True
                log.info("Migrated llm_secrets.json into memory and deleted file")
            except OSError as e:
                log.warning("Could not delete llm_secrets.json: %s", e)

        env_or = os.environ.get("RAG_OPENROUTER_API_KEY", "").strip()
        env_groq = os.environ.get("RAG_GROQ_API_KEY", "").strip()
        env_gem = os.environ.get("RAG_GEMINI_API_KEY", "").strip()
        # Env (from OS keyring at spawn) wins; else migrated file values
        self.cfg.openrouter_api_key = env_or or file_or
        self.cfg.groq_api_key = env_groq or file_groq
        self.cfg.gemini_api_key = env_gem or file_gem
        return self.cfg

    def save_settings(self, patch: dict[str, Any]) -> LlmRuntimeConfig:
        allowed = {
            "mode",
            "openrouter_model",
            "openrouter_fallback_model",
            "ollama_base_url",
            "ollama_model",
            "ollama_keep_alive",
            "groq_model",
            "gemini_model",
            "provider_order",
            "provider_timeouts",
        }
        for k, v in patch.items():
            if k in allowed and v is not None:
                setattr(self.cfg, k, v)
        payload = {
            "mode": self.cfg.mode,
            "openrouter_model": self.cfg.openrouter_model,
            "openrouter_fallback_model": self.cfg.openrouter_fallback_model,
            "ollama_base_url": self.cfg.ollama_base_url,
            "ollama_model": self.cfg.ollama_model,
            "ollama_keep_alive": self.cfg.ollama_keep_alive,
            "groq_model": self.cfg.groq_model,
            "gemini_model": self.cfg.gemini_model,
            "provider_order": list(self.cfg.provider_order),
            "provider_timeouts": {
                k: dict(v) for k, v in self.cfg.provider_timeouts.items()
            },
        }
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.config_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        return self.cfg

    def set_openrouter_key(self, key: str) -> None:
        self.cfg.openrouter_api_key = (key or "").strip()
        # Memory only — OS keyring / env owns persistence (never write llm_secrets.json)

    def set_provider_key(self, provider_id: str, key: str) -> None:
        k = (key or "").strip()
        if provider_id == "openrouter":
            self.cfg.openrouter_api_key = k
        elif provider_id == "groq":
            self.cfg.groq_api_key = k
        elif provider_id == "gemini":
            self.cfg.gemini_api_key = k
        # Memory only — never persist plaintext secrets file

    def clear_openrouter_key(self) -> None:
        self.set_openrouter_key("")
