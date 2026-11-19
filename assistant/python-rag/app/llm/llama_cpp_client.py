from __future__ import annotations

import json
import logging
from typing import AsyncIterator, Optional

import httpx

log = logging.getLogger("rag.llm")


class LocalLlmClient:
    """OpenAI-compatible local client (llama.cpp server or Ollama /v1)."""

    def __init__(
        self,
        base_url: str,
        model: str,
        api_key: str = "local",
        timeout_s: float = 120.0,
    ):
        self.base_url = base_url.rstrip("/")
        self.model = model
        self.api_key = api_key
        self.timeout_s = timeout_s

    async def health(self) -> dict:
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                # Ollama tags or llama.cpp /models
                for path in ("/models", "/api/tags"):
                    url = self.base_url.replace("/v1", "") + path if path.startswith("/api") else self.base_url + path
                    try:
                        r = await client.get(url)
                        if r.status_code < 500:
                            return {"ok": True, "status": r.status_code, "detail": "reachable"}
                    except Exception:  # noqa: BLE001
                        continue
                return {"ok": False, "detail": "LLM endpoint unreachable"}
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "detail": str(e)}

    async def stream_chat(
        self,
        messages: list[dict[str, str]],
        max_tokens: int = 250,
        temperature: float = 0.2,
    ) -> AsyncIterator[str]:
        payload = {
            "model": self.model,
            "messages": messages,
            "stream": True,
            "max_tokens": max_tokens,
            "temperature": temperature,
        }
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        async with httpx.AsyncClient(timeout=self.timeout_s) as client:
            async with client.stream(
                "POST",
                f"{self.base_url}/chat/completions",
                headers=headers,
                json=payload,
            ) as resp:
                if resp.status_code >= 400:
                    body = await resp.aread()
                    raise RuntimeError(f"LLM HTTP {resp.status_code}: {body[:300]!r}")
                async for line in resp.aiter_lines():
                    if not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if not data or data == "[DONE]":
                        continue
                    try:
                        obj = json.loads(data)
                    except json.JSONDecodeError:
                        continue
                    if obj.get("error"):
                        raise RuntimeError(str(obj["error"]))
                    choices = obj.get("choices") or []
                    if not choices:
                        continue
                    delta = choices[0].get("delta") or {}
                    token = delta.get("content") or ""
                    if token:
                        yield token

    async def complete(
        self,
        messages: list[dict[str, str]],
        max_tokens: int = 250,
        temperature: float = 0.2,
    ) -> str:
        parts: list[str] = []
        async for tok in self.stream_chat(messages, max_tokens=max_tokens, temperature=temperature):
            parts.append(tok)
        return "".join(parts).strip()
