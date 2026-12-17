"""Generic OpenAI-compatible chat provider (Groq / Gemini / others)."""

from __future__ import annotations

from typing import Any, AsyncIterator, Optional

import httpx

from app.llm.openai_compat import (
    LlmHttpError,
    complete_chat_completions,
    stream_chat_completions,
)
from app.llm.providers.base import LlmProvider, ProviderResult


class CompatProvider(LlmProvider):
    def __init__(
        self,
        *,
        name: str,
        base_url: str,
        model: str,
        api_key: str = "",
        timeout_s: float = 45.0,
        extra_headers: Optional[dict[str, str]] = None,
    ):
        self.name = name
        self.base_url = base_url
        self.model = model
        self.api_key = api_key
        self.timeout_s = timeout_s
        self.extra_headers = extra_headers or {}

    def clone(self, *, model: Optional[str] = None, api_key: Optional[str] = None) -> "CompatProvider":
        return CompatProvider(
            name=self.name,
            base_url=self.base_url,
            model=model or self.model,
            api_key=self.api_key if api_key is None else api_key,
            timeout_s=self.timeout_s,
            extra_headers=dict(self.extra_headers),
        )

    async def health(self) -> dict[str, Any]:
        if not self.api_key and self.name != "ollama":
            return {"ok": False, "provider": self.name, "detail": "API key not configured"}
        try:
            url = self.base_url.rstrip("/") + "/models"
            async with httpx.AsyncClient(timeout=8.0) as client:
                r = await client.get(
                    url,
                    headers={"Authorization": f"Bearer {self.api_key or 'ollama'}"},
                )
                if r.status_code == 401:
                    return {"ok": False, "provider": self.name, "detail": "invalid API key"}
                if r.status_code >= 400:
                    return {
                        "ok": False,
                        "provider": self.name,
                        "detail": f"HTTP {r.status_code}",
                    }
                return {
                    "ok": True,
                    "provider": self.name,
                    "detail": "reachable",
                    "model": self.model,
                }
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "provider": self.name, "detail": str(e)}

    async def complete(
        self,
        messages: list[dict[str, str]],
        *,
        model: Optional[str] = None,
        max_tokens: int = 250,
        temperature: float = 0.2,
        extra_body: Optional[dict[str, Any]] = None,
    ) -> ProviderResult:
        if not self.api_key and self.name != "ollama":
            return ProviderResult(
                provider=self.name,
                model=model or self.model,
                error="API key not configured",
            )
        try:
            result = await complete_chat_completions(
                base_url=self.base_url.rstrip("/"),
                api_key=self.api_key or "ollama",
                model=model or self.model,
                messages=messages,
                max_tokens=max_tokens,
                temperature=temperature,
                timeout_s=self.timeout_s,
                extra_headers=self.extra_headers or None,
                extra_body=extra_body,
            )
            return ProviderResult(
                text=result.text,
                provider=self.name,
                model=model or self.model,
                meta={
                    "http_status": result.http_status,
                    "finish_reason": result.finish_reason,
                    "generation_id": result.generation_id,
                },
            )
        except LlmHttpError as e:
            return ProviderResult(
                provider=self.name,
                model=model or self.model,
                error=str(e),
                meta=e.diag.as_log_dict(),
            )
        except Exception as e:  # noqa: BLE001
            return ProviderResult(
                provider=self.name,
                model=model or self.model,
                error=str(e),
                meta={"fallback_reason": "transport_error"},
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
        if not self.api_key and self.name != "ollama":
            raise RuntimeError("API key not configured")
        async for tok in stream_chat_completions(
            base_url=self.base_url.rstrip("/"),
            api_key=self.api_key or "ollama",
            model=model or self.model,
            messages=messages,
            max_tokens=max_tokens,
            temperature=temperature,
            timeout_s=self.timeout_s,
            extra_headers=self.extra_headers or None,
            extra_body=extra_body,
        ):
            yield tok
