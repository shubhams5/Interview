from __future__ import annotations

from typing import Any, AsyncIterator, Optional

import httpx

from app.llm.openai_compat import (
    LlmHttpError,
    complete_chat_completions,
    stream_chat_completions,
)
from app.llm.providers.base import LlmProvider, ProviderResult

DEFAULT_MODEL = "openai/gpt-4o-mini"
BASE_URL = "https://openrouter.ai/api/v1"


class OpenRouterProvider(LlmProvider):
    name = "openrouter"

    def __init__(
        self,
        api_key: str = "",
        model: str = DEFAULT_MODEL,
        timeout_s: float = 45.0,
    ):
        self.api_key = api_key
        self.model = model or DEFAULT_MODEL
        self.timeout_s = timeout_s

    def with_key(self, api_key: str) -> "OpenRouterProvider":
        self.api_key = api_key
        return self

    def clone(self, *, model: Optional[str] = None) -> "OpenRouterProvider":
        return OpenRouterProvider(
            api_key=self.api_key,
            model=model or self.model,
            timeout_s=self.timeout_s,
        )

    async def health(self) -> dict[str, Any]:
        if not self.api_key:
            return {"ok": False, "provider": self.name, "detail": "API key not configured"}
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                r = await client.get(
                    f"{BASE_URL}/models",
                    headers={"Authorization": f"Bearer {self.api_key}"},
                )
                if r.status_code == 401:
                    return {"ok": False, "provider": self.name, "detail": "invalid API key"}
                if r.status_code >= 400:
                    return {
                        "ok": False,
                        "provider": self.name,
                        "detail": f"HTTP {r.status_code}",
                    }
                return {"ok": True, "provider": self.name, "detail": "reachable", "model": self.model}
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "provider": self.name, "detail": str(e)}

    def _headers(self) -> dict[str, str]:
        return {
            "HTTP-Referer": "http://localhost:5173",
            "X-Title": "Interview Assistant",
        }

    async def complete(
        self,
        messages: list[dict[str, str]],
        *,
        model: Optional[str] = None,
        max_tokens: int = 250,
        temperature: float = 0.2,
        extra_body: Optional[dict[str, Any]] = None,
    ) -> ProviderResult:
        if not self.api_key:
            return ProviderResult(
                provider=self.name,
                model=model or self.model,
                error="Missing OpenRouter API key",
                meta={
                    "fallback_reason": "missing_api_key",
                    "error_type": "config",
                },
            )
        used = model or self.model
        try:
            result = await complete_chat_completions(
                base_url=BASE_URL,
                api_key=self.api_key,
                model=used,
                messages=messages,
                max_tokens=max_tokens,
                temperature=temperature,
                timeout_s=self.timeout_s,
                extra_headers=self._headers(),
                extra_body=extra_body,
            )
            return ProviderResult(
                text=result.text,
                provider=self.name,
                model=used,
                meta={
                    "finish_reason": result.finish_reason,
                    "usage": result.usage,
                    "generation_id": result.generation_id,
                    "http_status": result.http_status,
                    "content_present": True,
                },
            )
        except LlmHttpError as e:
            meta = e.diag.as_log_dict()
            return ProviderResult(
                provider=self.name, model=used, error=str(e), meta=meta
            )
        except Exception as e:  # noqa: BLE001
            return ProviderResult(
                provider=self.name,
                model=used,
                error=str(e),
                meta={
                    "error_type": type(e).__name__,
                    "fallback_reason": "unhandled_exception",
                },
            )

    async def stream(
        self,
        messages: list[dict[str, str]],
        *,
        model: Optional[str] = None,
        max_tokens: int = 250,
        temperature: float = 0.2,
        extra_body: Optional[dict[str, Any]] = None,
    ) -> AsyncIterator[str]:
        if not self.api_key:
            raise RuntimeError("Missing OpenRouter API key")
        used = model or self.model
        async for tok in stream_chat_completions(
            base_url=BASE_URL,
            api_key=self.api_key,
            model=used,
            messages=messages,
            max_tokens=max_tokens,
            temperature=temperature,
            timeout_s=self.timeout_s,
            extra_headers=self._headers(),
            extra_body=extra_body,
        ):
            yield tok
