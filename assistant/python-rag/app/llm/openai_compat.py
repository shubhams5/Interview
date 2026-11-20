from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from typing import Any, AsyncIterator, Optional

import httpx

log = logging.getLogger("rag.llm.http")


@dataclass
class CompletionResult:
    text: str = ""
    finish_reason: Optional[str] = None
    usage: dict[str, Any] = field(default_factory=dict)
    raw: dict[str, Any] = field(default_factory=dict)


async def stream_chat_completions(
    *,
    base_url: str,
    api_key: str,
    model: str,
    messages: list[dict[str, str]],
    max_tokens: int,
    temperature: float,
    timeout_s: float,
    extra_headers: Optional[dict[str, str]] = None,
    extra_body: Optional[dict[str, Any]] = None,
) -> AsyncIterator[str]:
    url = base_url.rstrip("/") + "/chat/completions"
    payload: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "stream": True,
        "max_tokens": max_tokens,
        "temperature": temperature,
    }
    if extra_body:
        payload.update(extra_body)
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    if extra_headers:
        headers.update(extra_headers)

    async with httpx.AsyncClient(timeout=timeout_s) as client:
        async with client.stream("POST", url, headers=headers, json=payload) as resp:
            if resp.status_code >= 400:
                body = await resp.aread()
                raise RuntimeError(f"LLM HTTP {resp.status_code}: {body[:400]!r}")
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


async def complete_chat_completions(
    *,
    base_url: str,
    api_key: str,
    model: str,
    messages: list[dict[str, str]],
    max_tokens: int,
    temperature: float,
    timeout_s: float,
    extra_headers: Optional[dict[str, str]] = None,
    extra_body: Optional[dict[str, Any]] = None,
) -> CompletionResult:
    """Non-streaming chat completion — parse message.content, finish_reason, usage."""
    url = base_url.rstrip("/") + "/chat/completions"
    payload: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "stream": False,
        "max_tokens": max_tokens,
        "temperature": temperature,
    }
    if extra_body:
        payload.update(extra_body)
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    if extra_headers:
        headers.update(extra_headers)

    async with httpx.AsyncClient(timeout=timeout_s) as client:
        resp = await client.post(url, headers=headers, json=payload)
        if resp.status_code >= 400:
            raise RuntimeError(f"LLM HTTP {resp.status_code}: {resp.text[:400]!r}")
        try:
            obj = resp.json()
        except Exception as e:  # noqa: BLE001
            raise RuntimeError(f"LLM invalid JSON: {e}") from e

    if obj.get("error"):
        raise RuntimeError(str(obj["error"]))

    choices = obj.get("choices") or []
    if not choices:
        raise RuntimeError("LLM returned no choices")

    choice = choices[0] or {}
    message = choice.get("message") or {}
    text = (message.get("content") or "").strip()
    # Some reasoning models put final text in alternative fields
    if not text and isinstance(message.get("reasoning"), str):
        # Do not treat reasoning-only as success content
        text = ""
    finish_reason = choice.get("finish_reason")
    usage = obj.get("usage") or {}
    if not isinstance(usage, dict):
        usage = {}

    if not text:
        if finish_reason == "length":
            raise RuntimeError(
                "LLM token budget exhausted before content (finish_reason=length)"
            )
        raise RuntimeError(
            f"LLM empty content (finish_reason={finish_reason or 'unknown'})"
        )

    return CompletionResult(
        text=text, finish_reason=finish_reason, usage=usage, raw=obj
    )
