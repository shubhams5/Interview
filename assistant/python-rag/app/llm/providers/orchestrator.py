from __future__ import annotations

import logging
import time
from dataclasses import dataclass, field
from typing import Any, AsyncIterator, Literal, Optional

from app.llm.providers.base import LlmProvider, ProviderResult
from app.llm.providers.ollama import OllamaProvider
from app.llm.providers.openrouter import OpenRouterProvider

log = logging.getLogger("rag.llm.orch")

ProviderMode = Literal[
    "openrouter",
    "ollama",
    "openrouter-then-ollama",
    "ollama-then-openrouter",
]

PURE_MODES = frozenset({"openrouter", "ollama"})
FALLBACK_MODES = frozenset({"openrouter-then-ollama", "ollama-then-openrouter"})


def provider_order(mode: ProviderMode) -> list[str]:
    if mode == "ollama":
        return ["ollama"]
    if mode == "openrouter":
        return ["openrouter"]
    if mode == "ollama-then-openrouter":
        return ["ollama", "openrouter"]
    return ["openrouter", "ollama"]


def is_pure_mode(mode: ProviderMode) -> bool:
    return mode in PURE_MODES


@dataclass
class ProviderAttempt:
    provider: str
    model: str = ""
    duration_ms: float = 0.0
    error: Optional[str] = None
    ok: bool = False


@dataclass
class RequestLlmOverrides:
    """Per-request provider knobs — never mutate shared provider instances."""

    openrouter_model: Optional[str] = None
    ollama_model: Optional[str] = None
    ollama_base_url: Optional[str] = None


@dataclass
class OrchestratorMeta:
    provider: str = ""
    model: str = ""
    used_fallback: bool = False
    fallback_from: Optional[str] = None
    error: Optional[str] = None
    preferred_mode: str = ""
    primary_ms: float = 0.0
    fallback_ms: float = 0.0
    attempts: list[ProviderAttempt] = field(default_factory=list)
    extras: dict[str, Any] = field(default_factory=dict)


class LlmOrchestrator:
    """
    Explicit primary/fallback. Fallback only if primary yields zero tokens.
    Pure modes never cross providers. Never silent mid-stream switch after tokens.
    """

    def __init__(
        self,
        openrouter: OpenRouterProvider,
        ollama: OllamaProvider,
        mode: ProviderMode = "openrouter",
        openrouter_model: Optional[str] = None,
        ollama_model: Optional[str] = None,
    ):
        self.openrouter = openrouter
        self.ollama = ollama
        self.mode: ProviderMode = mode
        self.openrouter_model = openrouter_model
        self.ollama_model = ollama_model
        self.last_meta = OrchestratorMeta()

    def configure(
        self,
        *,
        mode: Optional[ProviderMode] = None,
        openrouter_api_key: Optional[str] = None,
        openrouter_model: Optional[str] = None,
        ollama_base_url: Optional[str] = None,
        ollama_model: Optional[str] = None,
        ollama_keep_alive: Optional[str] = None,
    ) -> None:
        """Application-level defaults only (settings UI). Not for per-ask overrides."""
        if mode:
            self.mode = mode
        if openrouter_api_key is not None:
            self.openrouter.api_key = openrouter_api_key
        if openrouter_model is not None:
            self.openrouter_model = openrouter_model
            self.openrouter.model = openrouter_model or self.openrouter.model
        if ollama_base_url is not None:
            self.ollama.base_url = ollama_base_url
        if ollama_model is not None:
            self.ollama_model = ollama_model
            self.ollama.model = ollama_model or self.ollama.model
        if ollama_keep_alive is not None:
            self.ollama.keep_alive = ollama_keep_alive

    def _resolve_provider(
        self, name: str, overrides: Optional[RequestLlmOverrides]
    ) -> LlmProvider:
        if name == "ollama":
            if overrides and (overrides.ollama_base_url or overrides.ollama_model):
                clone = getattr(self.ollama, "clone", None)
                if callable(clone):
                    return clone(
                        base_url=overrides.ollama_base_url,
                        model=overrides.ollama_model,
                    )
            return self.ollama
        if overrides and overrides.openrouter_model:
            clone = getattr(self.openrouter, "clone", None)
            if callable(clone):
                return clone(model=overrides.openrouter_model)
        return self.openrouter

    def _model_for(
        self, name: str, overrides: Optional[RequestLlmOverrides] = None
    ) -> Optional[str]:
        if name == "ollama":
            if overrides and overrides.ollama_model:
                return overrides.ollama_model
            return self.ollama_model or getattr(self.ollama, "model", None)
        if overrides and overrides.openrouter_model:
            return overrides.openrouter_model
        return self.openrouter_model or getattr(self.openrouter, "model", None)

    async def health(self) -> dict[str, Any]:
        or_h = await self.openrouter.health()
        ol_h = await self.ollama.health()
        return {
            "mode": self.mode,
            "openrouter": or_h,
            "ollama": ol_h,
            "order": provider_order(self.mode),
            "pure": is_pure_mode(self.mode),
        }

    async def complete(
        self,
        messages: list[dict[str, str]],
        *,
        max_tokens: int = 250,
        temperature: float = 0.2,
        mode: Optional[ProviderMode] = None,
        overrides: Optional[RequestLlmOverrides] = None,
    ) -> ProviderResult:
        effective: ProviderMode = mode or self.mode
        order = provider_order(effective)
        attempts: list[ProviderAttempt] = []
        last_err: Optional[str] = None
        primary_fail_meta: dict[str, Any] = {}
        for i, name in enumerate(order):
            prov = self._resolve_provider(name, overrides)
            model = self._model_for(name, overrides) or ""
            t0 = time.perf_counter()
            result = await prov.complete(
                messages,
                model=model,
                max_tokens=max_tokens,
                temperature=temperature,
            )
            dt = (time.perf_counter() - t0) * 1000
            if result.error or not (result.text or "").strip():
                err = result.error or "empty response"
                last_err = err
                rmeta = dict(result.meta or {})
                reason = (
                    rmeta.get("fallback_reason")
                    or ("provider_error" if result.error else "empty_response")
                )
                if i == 0:
                    primary_fail_meta = {**rmeta, "fallback_reason": reason}
                attempts.append(
                    ProviderAttempt(
                        provider=name, model=model, duration_ms=dt, error=err, ok=False
                    )
                )
                # Sanitized structured fallback trigger — no prompts / keys / bodies
                log.warning(
                    "llm_orch_primary_fail provider=%s reason=%s http_status=%s "
                    "finish_reason=%s content_present=%s error_type=%s error_code=%s "
                    "generation_id=%s detail=%s",
                    name,
                    reason,
                    rmeta.get("http_status"),
                    rmeta.get("finish_reason"),
                    rmeta.get("content_present"),
                    rmeta.get("error_type"),
                    rmeta.get("error_code"),
                    rmeta.get("generation_id"),
                    (err or "")[:200],
                )
                if i < len(order) - 1:
                    log.info(
                        "llm_orch_fallback_try from=%s to=%s reason=%s",
                        name,
                        order[i + 1],
                        reason,
                    )
                    continue
                primary_ms = attempts[0].duration_ms if attempts else dt
                fallback_ms = attempts[1].duration_ms if len(attempts) > 1 else 0.0
                self.last_meta = OrchestratorMeta(
                    provider=name,
                    model=model,
                    error=err,
                    preferred_mode=effective,
                    primary_ms=primary_ms,
                    fallback_ms=fallback_ms,
                    attempts=attempts,
                    extras={**rmeta, "fallback_reason": reason},
                )
                return result
            attempts.append(
                ProviderAttempt(
                    provider=name, model=result.model or model, duration_ms=dt, ok=True
                )
            )
            used_fallback = i > 0
            primary_ms = attempts[0].duration_ms
            fallback_ms = attempts[1].duration_ms if used_fallback and len(attempts) > 1 else 0.0
            extras = dict(result.meta or {})
            if used_fallback:
                extras["primary_fail"] = primary_fail_meta
                extras["fallback_reason"] = primary_fail_meta.get(
                    "fallback_reason", "primary_failed"
                )
                log.info(
                    "llm_orch_fallback_ok from=%s to=%s reason=%s",
                    order[0],
                    name,
                    extras["fallback_reason"],
                )
            self.last_meta = OrchestratorMeta(
                provider=name,
                model=result.model,
                used_fallback=used_fallback,
                fallback_from=order[0] if used_fallback else None,
                preferred_mode=effective,
                primary_ms=primary_ms,
                fallback_ms=fallback_ms,
                attempts=attempts,
                extras=extras,
            )
            return result
        self.last_meta = OrchestratorMeta(
            error=last_err or "all providers failed",
            preferred_mode=effective,
            attempts=attempts,
            primary_ms=attempts[0].duration_ms if attempts else 0.0,
            fallback_ms=attempts[1].duration_ms if len(attempts) > 1 else 0.0,
        )
        return ProviderResult(error=last_err or "all providers failed")

    async def stream(
        self,
        messages: list[dict[str, str]],
        *,
        max_tokens: int = 250,
        temperature: float = 0.2,
        mode: Optional[ProviderMode] = None,
        overrides: Optional[RequestLlmOverrides] = None,
    ) -> AsyncIterator[str]:
        effective: ProviderMode = mode or self.mode
        order = provider_order(effective)
        attempts: list[ProviderAttempt] = []
        last_err: Optional[str] = None
        for i, name in enumerate(order):
            prov = self._resolve_provider(name, overrides)
            model = self._model_for(name, overrides) or ""
            yielded = 0
            t0 = time.perf_counter()
            try:
                async for tok in prov.stream(
                    messages,
                    model=model,
                    max_tokens=max_tokens,
                    temperature=temperature,
                ):
                    yielded += 1
                    if yielded == 1:
                        self.last_meta = OrchestratorMeta(
                            provider=name,
                            model=model,
                            used_fallback=i > 0,
                            fallback_from=order[0] if i > 0 else None,
                            preferred_mode=effective,
                        )
                    yield tok
                dt = (time.perf_counter() - t0) * 1000
                if yielded > 0:
                    attempts.append(
                        ProviderAttempt(
                            provider=name, model=model, duration_ms=dt, ok=True
                        )
                    )
                    self.last_meta.primary_ms = attempts[0].duration_ms
                    self.last_meta.fallback_ms = (
                        attempts[1].duration_ms if len(attempts) > 1 else 0.0
                    )
                    self.last_meta.attempts = attempts
                    return
                last_err = f"{name} produced no tokens"
                attempts.append(
                    ProviderAttempt(
                        provider=name,
                        model=model,
                        duration_ms=dt,
                        error=last_err,
                        ok=False,
                    )
                )
            except Exception as e:  # noqa: BLE001
                dt = (time.perf_counter() - t0) * 1000
                last_err = str(e)
                diag = getattr(e, "diag", None)
                reason = (
                    getattr(diag, "fallback_reason", None)
                    if diag is not None
                    else "stream_exception"
                )
                attempts.append(
                    ProviderAttempt(
                        provider=name,
                        model=model,
                        duration_ms=dt,
                        error=last_err,
                        ok=False,
                    )
                )
                log.warning(
                    "llm_orch_stream_fail provider=%s yielded=%s reason=%s detail=%s",
                    name,
                    yielded,
                    reason,
                    last_err[:200],
                )
                if yielded > 0:
                    self.last_meta.error = last_err
                    self.last_meta.attempts = attempts
                    self.last_meta.primary_ms = attempts[0].duration_ms
                    raise
                if i >= len(order) - 1:
                    self.last_meta = OrchestratorMeta(
                        provider=name,
                        model=model,
                        error=last_err,
                        preferred_mode=effective,
                        primary_ms=attempts[0].duration_ms if attempts else dt,
                        fallback_ms=attempts[1].duration_ms if len(attempts) > 1 else 0.0,
                        attempts=attempts,
                        extras={"fallback_reason": reason},
                    )
                    raise
                log.info(
                    "llm_orch_fallback_try from=%s to=%s reason=%s",
                    name,
                    order[i + 1],
                    reason,
                )
                continue
            if last_err and i < len(order) - 1:
                log.info(
                    "llm_orch_fallback_try from=%s to=%s reason=stream_empty_tokens",
                    name,
                    order[i + 1],
                )
                continue
        raise RuntimeError(last_err or "all providers failed")
