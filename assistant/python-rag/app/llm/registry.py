"""Named LLM provider registry — presets, cooldown, answer cache. Keys never logged."""

from __future__ import annotations

import hashlib
import logging
import time
from collections import OrderedDict
from dataclasses import dataclass, field
from typing import Any, Optional

log = logging.getLogger("rag.llm.registry")

# Documented OpenAI-compatible bases (do not invent)
GROQ_BASE_URL = "https://api.groq.com/openai/v1"
# https://ai.google.dev/gemini-api/docs/openai
GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/"
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
OLLAMA_BASE_URL = "http://127.0.0.1:11434/v1"

DEFAULT_CHAIN = ("groq", "gemini", "openrouter", "ollama")
DEFAULT_FIRST_TOKEN_TIMEOUT_S = 8.0
DEFAULT_TOTAL_TIMEOUT_S = 45.0
COOLDOWN_CAP_S = 600.0  # 10 minutes
RETRY_AFTER_MAX_RETRY_S = 2.0


@dataclass
class ProviderSpec:
    id: str
    label: str
    base_url: str
    model: str
    enabled: bool = True
    first_token_timeout_s: float = DEFAULT_FIRST_TOKEN_TIMEOUT_S
    total_timeout_s: float = DEFAULT_TOTAL_TIMEOUT_S
    # Key held separately — never put raw key on this object in API responses
    requires_key: bool = True
    # ollama uses local; key optional / dummy
    key_env: str = ""

    def public_dict(self, *, has_key: bool, cooling_until: float = 0.0) -> dict[str, Any]:
        now = time.monotonic()
        cool = max(0.0, cooling_until - now) if cooling_until else 0.0
        return {
            "id": self.id,
            "label": self.label,
            "base_url": self.base_url,
            "model": self.model,
            "enabled": self.enabled,
            "first_token_timeout_s": self.first_token_timeout_s,
            "total_timeout_s": self.total_timeout_s,
            "requires_key": self.requires_key,
            "key_configured": has_key if self.requires_key else True,
            "cooldown_remaining_s": round(cool, 1) if cool > 0 else 0,
        }


def default_specs() -> dict[str, ProviderSpec]:
    """User-editable model defaults — not frozen constants in call sites."""
    return {
        "groq": ProviderSpec(
            id="groq",
            label="Groq",
            base_url=GROQ_BASE_URL,
            model="llama-3.1-8b-instant",
            key_env="RAG_GROQ_API_KEY",
            total_timeout_s=30.0,
        ),
        "gemini": ProviderSpec(
            id="gemini",
            label="Gemini",
            base_url=GEMINI_BASE_URL,
            # Docs example uses gemini-4-hydrogen; keep editable default for chat
            model="gemini-2.0-flash",
            key_env="RAG_GEMINI_API_KEY",
            total_timeout_s=45.0,
        ),
        "openrouter": ProviderSpec(
            id="openrouter",
            label="OpenRouter",
            base_url=OPENROUTER_BASE_URL,
            model="openai/gpt-4o-mini",
            key_env="RAG_OPENROUTER_API_KEY",
            total_timeout_s=45.0,
        ),
        "ollama": ProviderSpec(
            id="ollama",
            label="Ollama",
            base_url=OLLAMA_BASE_URL,
            model="qwen2.5:3b",
            requires_key=False,
            key_env="",
            total_timeout_s=120.0,
            first_token_timeout_s=15.0,
        ),
    }


def parse_retry_after(raw: Optional[str]) -> Optional[float]:
    """Parse Retry-After header → seconds. Supports delay-seconds only (not HTTP-date)."""
    if raw is None:
        return None
    s = str(raw).strip()
    if not s:
        return None
    try:
        return float(s)
    except ValueError:
        return None


def should_retry_once(*, http_status: Optional[int], retry_after_s: Optional[float], before_token: bool) -> bool:
    """Retry at most once before first token: 429/5xx/transport; Retry-After ≤ 2s or missing."""
    if not before_token:
        return False
    if http_status is None:
        # transport
        return True
    if http_status == 429 or http_status >= 500:
        if retry_after_s is None:
            return True
        return retry_after_s <= RETRY_AFTER_MAX_RETRY_S
    return False


class CooldownTracker:
    """Per-provider cooldown from 429 Retry-After (capped at 10 min)."""

    def __init__(self) -> None:
        self._until: dict[str, float] = {}

    def mark(self, provider_id: str, retry_after_s: float) -> None:
        delay = min(max(0.0, float(retry_after_s)), COOLDOWN_CAP_S)
        self._until[provider_id] = time.monotonic() + delay
        log.info("llm_cooldown provider=%s seconds=%.1f", provider_id, delay)

    def remaining(self, provider_id: str) -> float:
        until = self._until.get(provider_id, 0.0)
        return max(0.0, until - time.monotonic())

    def is_cooling(self, provider_id: str) -> bool:
        return self.remaining(provider_id) > 0

    def clear(self, provider_id: str) -> None:
        self._until.pop(provider_id, None)


@dataclass
class CacheEntry:
    answer: str
    provider: str
    model: str
    expires_at: float


class AnswerLruCache:
    """Short-TTL LRU keyed on question + evidence ids."""

    def __init__(self, *, max_size: int = 64, ttl_s: float = 120.0) -> None:
        self.max_size = max_size
        self.ttl_s = ttl_s
        self._data: OrderedDict[str, CacheEntry] = OrderedDict()

    @staticmethod
    def make_key(question: str, evidence_ids: list[str]) -> str:
        blob = (question or "").strip().lower() + "\0" + ",".join(evidence_ids)
        return hashlib.sha256(blob.encode("utf-8")).hexdigest()

    def get(self, key: str) -> Optional[CacheEntry]:
        ent = self._data.get(key)
        if ent is None:
            return None
        if time.monotonic() > ent.expires_at:
            self._data.pop(key, None)
            return None
        self._data.move_to_end(key)
        return ent

    def put(self, key: str, answer: str, *, provider: str, model: str) -> None:
        self._data[key] = CacheEntry(
            answer=answer,
            provider=provider,
            model=model,
            expires_at=time.monotonic() + self.ttl_s,
        )
        self._data.move_to_end(key)
        while len(self._data) > self.max_size:
            self._data.popitem(last=False)


@dataclass
class ProviderRegistry:
    """Ordered enabled providers + keys (keys never in public_dict)."""

    specs: dict[str, ProviderSpec] = field(default_factory=default_specs)
    order: list[str] = field(default_factory=lambda: list(DEFAULT_CHAIN))
    keys: dict[str, str] = field(default_factory=dict, repr=False)
    cooldown: CooldownTracker = field(default_factory=CooldownTracker)
    cache: AnswerLruCache = field(default_factory=AnswerLruCache)

    def set_key(self, provider_id: str, key: str) -> None:
        k = (key or "").strip()
        if k:
            self.keys[provider_id] = k
        else:
            self.keys.pop(provider_id, None)

    def has_key(self, provider_id: str) -> bool:
        spec = self.specs.get(provider_id)
        if spec is None:
            return False
        if not spec.requires_key:
            return True
        return bool(self.keys.get(provider_id))

    def get_key(self, provider_id: str) -> str:
        if provider_id == "ollama":
            return self.keys.get(provider_id) or "ollama"
        return self.keys.get(provider_id) or ""

    def update_spec(self, provider_id: str, patch: dict[str, Any]) -> None:
        spec = self.specs.get(provider_id)
        if spec is None:
            return
        if "model" in patch and patch["model"] is not None:
            spec.model = str(patch["model"]).strip() or spec.model
        if "enabled" in patch and patch["enabled"] is not None:
            spec.enabled = bool(patch["enabled"])
        if "base_url" in patch and patch["base_url"]:
            url = str(patch["base_url"]).strip()
            # Gemini docs use trailing slash on .../openai/
            if provider_id == "gemini" and not url.endswith("/"):
                url = url + "/"
            spec.base_url = url
        if "first_token_timeout_s" in patch and patch["first_token_timeout_s"] is not None:
            spec.first_token_timeout_s = float(patch["first_token_timeout_s"])
        if "total_timeout_s" in patch and patch["total_timeout_s"] is not None:
            spec.total_timeout_s = float(patch["total_timeout_s"])

    def set_order(self, order: list[str]) -> None:
        known = [p for p in order if p in self.specs]
        for pid in self.specs:
            if pid not in known:
                known.append(pid)
        self.order = known

    def active_chain(self) -> list[ProviderSpec]:
        """Enabled, not cooling, key present (if required)."""
        out: list[ProviderSpec] = []
        for pid in self.order:
            spec = self.specs.get(pid)
            if spec is None or not spec.enabled:
                continue
            if self.cooldown.is_cooling(pid):
                continue
            if spec.requires_key and not self.has_key(pid):
                continue
            out.append(spec)
        return out

    def public_list(self) -> list[dict[str, Any]]:
        rows = []
        for pid in self.order:
            spec = self.specs[pid]
            rows.append(
                spec.public_dict(
                    has_key=self.has_key(pid),
                    cooling_until=time.monotonic() + self.cooldown.remaining(pid),
                )
            )
        return rows
