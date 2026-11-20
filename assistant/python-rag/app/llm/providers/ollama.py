from __future__ import annotations

from typing import Any, AsyncIterator, Optional

import httpx

from app.llm.openai_compat import complete_chat_completions, stream_chat_completions
from app.llm.providers.base import LlmProvider, ProviderResult

DEFAULT_MODEL = "qwen2.5:3b"
DEFAULT_BASE = "http://127.0.0.1:11434/v1"


def _openai_base(base_url: str) -> str:
    root = base_url.rstrip("/").removesuffix("/v1")
    return f"{root}/v1"


def _root(base_url: str) -> str:
    return base_url.rstrip("/").removesuffix("/v1")


class OllamaProvider(LlmProvider):
    name = "ollama"

    def __init__(
        self,
        base_url: str = DEFAULT_BASE,
        model: str = DEFAULT_MODEL,
        keep_alive: str = "30m",
        timeout_s: float = 120.0,
        api_key: str = "ollama",
    ):
        self.base_url = base_url or DEFAULT_BASE
        self.model = model or DEFAULT_MODEL
        self.keep_alive = keep_alive
        self.timeout_s = timeout_s
        self.api_key = api_key

    async def health(self) -> dict[str, Any]:
        root = _root(self.base_url)
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                r = await client.get(f"{root}/api/tags")
                if r.status_code >= 400:
                    return {
                        "ok": False,
                        "provider": self.name,
                        "detail": f"HTTP {r.status_code}",
                        "models": [],
                    }
                data = r.json()
                models = [
                    m.get("name") or m.get("model") or ""
                    for m in (data.get("models") or [])
                ]
                models = sorted(x for x in models if x)
                return {
                    "ok": True,
                    "provider": self.name,
                    "detail": f"{len(models)} model(s)" if models else "reachable, no models",
                    "models": models,
                    "model": self.model,
                }
        except Exception as e:  # noqa: BLE001
            return {
                "ok": False,
                "provider": self.name,
                "detail": str(e),
                "models": [],
            }

    async def list_models(self) -> list[str]:
        h = await self.health()
        return list(h.get("models") or [])

    def clone(
        self,
        *,
        base_url: Optional[str] = None,
        model: Optional[str] = None,
    ) -> "OllamaProvider":
        return OllamaProvider(
            base_url=base_url or self.base_url,
            model=model or self.model,
            keep_alive=self.keep_alive,
            timeout_s=self.timeout_s,
            api_key=self.api_key,
        )

    async def complete(
        self,
        messages: list[dict[str, str]],
        *,
        model: Optional[str] = None,
        max_tokens: int = 250,
        temperature: float = 0.2,
    ) -> ProviderResult:
        used = model or self.model
        try:
            result = await complete_chat_completions(
                base_url=_openai_base(self.base_url),
                api_key=self.api_key,
                model=used,
                messages=messages,
                max_tokens=max_tokens,
                temperature=temperature,
                timeout_s=self.timeout_s,
                extra_body={
                    "keep_alive": self.keep_alive,
                    "options": {"num_predict": max_tokens},
                },
            )
            return ProviderResult(
                text=result.text,
                provider=self.name,
                model=used,
                meta={
                    "finish_reason": result.finish_reason,
                    "usage": result.usage,
                },
            )
        except Exception as e:  # noqa: BLE001
            return ProviderResult(provider=self.name, model=used, error=str(e))

    async def stream(
        self,
        messages: list[dict[str, str]],
        *,
        model: Optional[str] = None,
        max_tokens: int = 250,
        temperature: float = 0.2,
    ) -> AsyncIterator[str]:
        used = model or self.model
        async for tok in stream_chat_completions(
            base_url=_openai_base(self.base_url),
            api_key=self.api_key,
            model=used,
            messages=messages,
            max_tokens=max_tokens,
            temperature=temperature,
            timeout_s=self.timeout_s,
            extra_body={
                "keep_alive": self.keep_alive,
                "options": {"num_predict": max_tokens},
            },
        ):
            yield tok
