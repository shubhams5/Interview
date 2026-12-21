"""Persisted runtime settings for STT and Retrieval (survive restarts without rebuild)."""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

log = logging.getLogger("rag.runtime_settings")

STT_KEYS = (
    "stt_model",
    "stt_device",
    "stt_compute_type",
    "stt_max_window_s",
    "stt_max_utterance_s",
    "stt_partial_interval_ms",
    "stt_silence_commit_ms",
    "stt_min_speech_ms",
)

RETRIEVAL_KEYS = (
    "retrieval_limit",
    "context_limit",
    "rerank_candidates",
    "embed_enabled",
    "rerank_enabled",
    "kb_relevance_threshold",
    "kb_dense_threshold",
)


class RuntimeSettingsStore:
    def __init__(self, data_dir: Path):
        self.data_dir = data_dir
        self.path = data_dir / "runtime_settings.json"

    def load_into(self, settings: Any) -> dict[str, Any]:
        self.data_dir.mkdir(parents=True, exist_ok=True)
        if not self.path.is_file():
            return {}
        try:
            raw = json.loads(self.path.read_text(encoding="utf-8"))
        except Exception as e:  # noqa: BLE001
            log.warning("Failed to load runtime_settings.json: %s", e)
            return {}
        if not isinstance(raw, dict):
            return {}
        for k in (*STT_KEYS, *RETRIEVAL_KEYS):
            if k in raw and raw[k] is not None:
                setattr(settings, k, raw[k])
        return raw

    def save_from(self, settings: Any) -> None:
        self.data_dir.mkdir(parents=True, exist_ok=True)
        payload = {k: getattr(settings, k) for k in (*STT_KEYS, *RETRIEVAL_KEYS)}
        self.path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
