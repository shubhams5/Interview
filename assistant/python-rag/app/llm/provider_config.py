from __future__ import annotations

import json
import logging
import os
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Literal, Optional

log = logging.getLogger("rag.llm.config")

ProviderMode = Literal[
    "openrouter",
    "ollama",
    "openrouter-then-ollama",
    "ollama-then-openrouter",
]


@dataclass
class LlmRuntimeConfig:
    mode: ProviderMode = "openrouter"
    openrouter_model: str = "openai/gpt-4o-mini"
    openrouter_fallback_model: str = "openai/gpt-4o-mini"
    ollama_base_url: str = "http://127.0.0.1:11434/v1"
    ollama_model: str = "qwen2.5:3b"
    ollama_keep_alive: str = "30m"
    # Never serialize full key into public API responses
    openrouter_api_key: str = field(default="", repr=False)

    def public_dict(self) -> dict[str, Any]:
        key = self.openrouter_api_key
        masked = ""
        if key:
            masked = (key[:4] + "…" + key[-4:]) if len(key) > 10 else "****"
        return {
            "mode": self.mode,
            "openrouter_model": self.openrouter_model,
            "openrouter_fallback_model": self.openrouter_fallback_model,
            "ollama_base_url": self.ollama_base_url,
            "ollama_model": self.ollama_model,
            "ollama_keep_alive": self.ollama_keep_alive,
            "openrouter_key_configured": bool(key),
            "openrouter_key_masked": masked,
        }


class ProviderConfigStore:
    """Persist provider prefs + secret key under data_dir (local only)."""

    def __init__(self, data_dir: Path):
        self.data_dir = data_dir
        self.config_path = data_dir / "llm_settings.json"
        self.secrets_path = data_dir / "llm_secrets.json"
        self.cfg = LlmRuntimeConfig()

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
            except Exception as e:  # noqa: BLE001
                log.warning("Failed to load llm_settings.json: %s", e)
        # Env wins for key if set
        env_key = os.environ.get("RAG_OPENROUTER_API_KEY", "").strip()
        if env_key:
            self.cfg.openrouter_api_key = env_key
        elif self.secrets_path.is_file():
            try:
                sec = json.loads(self.secrets_path.read_text(encoding="utf-8"))
                self.cfg.openrouter_api_key = (sec.get("openrouter_api_key") or "").strip()
            except Exception as e:  # noqa: BLE001
                log.warning("Failed to load llm_secrets.json: %s", e)
        return self.cfg

    def save_settings(self, patch: dict[str, Any]) -> LlmRuntimeConfig:
        allowed = {
            "mode",
            "openrouter_model",
            "openrouter_fallback_model",
            "ollama_base_url",
            "ollama_model",
            "ollama_keep_alive",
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
        }
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.config_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        return self.cfg

    def set_openrouter_key(self, key: str) -> None:
        key = (key or "").strip()
        self.cfg.openrouter_api_key = key
        self.data_dir.mkdir(parents=True, exist_ok=True)
        if not key:
            if self.secrets_path.is_file():
                self.secrets_path.unlink()
            return
        self.secrets_path.write_text(
            json.dumps({"openrouter_api_key": key}),
            encoding="utf-8",
        )
        try:
            os.chmod(self.secrets_path, 0o600)
        except OSError:
            pass

    def clear_openrouter_key(self) -> None:
        self.set_openrouter_key("")
