"""OpenRouter → Ollama fallback: mocked HTTP only. No live API / credentials."""

from __future__ import annotations

import asyncio
import json
from typing import Any, Optional
from unittest.mock import patch

import httpx
import pytest

from app.llm.openai_compat import (
    LlmHttpError,
    complete_chat_completions,
    normalize_message_content,
    stream_chat_completions,
)
from app.llm.providers.base import ProviderResult
from app.llm.providers.openrouter import OpenRouterProvider
from app.llm.providers.orchestrator import LlmOrchestrator


def _fake_client(status: int, body: Any, *, text: Optional[str] = None, raise_on_post=None):
    """Patch httpx.AsyncClient for non-streaming complete()."""

    class FakeResp:
        status_code = status

        def __init__(self):
            if text is not None:
                self.text = text
            elif isinstance(body, (dict, list)):
                self.text = json.dumps(body)
            else:
                self.text = str(body)

        def json(self):
            if isinstance(body, Exception):
                raise body
            return body

    class FakeClient:
        def __init__(self, *a, **k):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *a):
            return None

        async def post(self, *a, **k):
            if raise_on_post is not None:
                raise raise_on_post
            return FakeResp()

    return patch("app.llm.openai_compat.httpx.AsyncClient", FakeClient)


def _fake_stream_client(lines: list[str]):
    class FakeResp:
        status_code = 200

        async def aiter_lines(self):
            for line in lines:
                yield line

    class StreamContext:
        async def __aenter__(self):
            return FakeResp()

        async def __aexit__(self, *args):
            return None

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return None

        def stream(self, *args, **kwargs):
            return StreamContext()

    return patch("app.llm.openai_compat.httpx.AsyncClient", FakeClient)


async def _complete(body=None, status=200, **kw):
    raise_on = kw.pop("raise_on_post", None)
    text = kw.pop("text", None)
    with _fake_client(status, body if body is not None else {}, text=text, raise_on_post=raise_on):
        return await complete_chat_completions(
            base_url="https://openrouter.ai/api/v1",
            api_key="test-key-not-real",
            model="openrouter/free",
            messages=[{"role": "user", "content": "hi"}],
            max_tokens=50,
            temperature=0.1,
            timeout_s=5,
        )


# --- normalize / parse ---


def test_normalize_string_and_parts():
    assert normalize_message_content("  hi  ") == "hi"
    assert (
        normalize_message_content(
            [{"type": "text", "text": "A"}, {"type": "text", "text": "B"}]
        )
        == "AB"
    )
    assert normalize_message_content(None) == ""


def test_valid_response_ok_with_generation_id():
    body = {
        "id": "gen-abc123",
        "choices": [
            {"message": {"content": "Hello"}, "finish_reason": "stop"}
        ],
        "usage": {"completion_tokens": 1},
    }
    result = asyncio.run(_complete(body))
    assert result.text == "Hello"
    assert result.finish_reason == "stop"
    assert result.generation_id == "gen-abc123"
    assert result.http_status == 200


def test_valid_content_parts_not_rejected():
    """Array content must not AttributeError into fallback."""
    body = {
        "id": "gen-parts",
        "choices": [
            {
                "message": {
                    "content": [{"type": "text", "text": "Part OK"}]
                },
                "finish_reason": "stop",
            }
        ],
    }
    result = asyncio.run(_complete(body))
    assert result.text == "Part OK"


def test_embedded_error_http_200():
    body = {
        "id": "gen-err",
        "error": {"message": "Provider returned error", "code": 502, "type": "provider"},
        "choices": [],
    }
    with pytest.raises(LlmHttpError) as ei:
        asyncio.run(_complete(body))
    assert ei.value.diag.fallback_reason == "embedded_error"
    assert ei.value.diag.http_status == 200
    assert ei.value.diag.generation_id == "gen-err"
    assert ei.value.diag.error_code == "502"


def test_empty_content_finish_stop():
    body = {
        "id": "gen-empty",
        "choices": [{"message": {"content": ""}, "finish_reason": "stop"}],
    }
    with pytest.raises(LlmHttpError) as ei:
        asyncio.run(_complete(body))
    assert ei.value.diag.fallback_reason == "empty_content_finish_stop"
    assert ei.value.diag.content_present is False
    assert ei.value.diag.finish_reason == "stop"


def test_empty_content_finish_length():
    body = {
        "choices": [{"message": {"content": "  "}, "finish_reason": "length"}]
    }
    with pytest.raises(LlmHttpError) as ei:
        asyncio.run(_complete(body))
    assert ei.value.diag.fallback_reason == "empty_content_finish_length"


def test_stream_empty_finish_length_raises_retryable_diagnostic():
    event = json.dumps(
        {"choices": [{"delta": {}, "finish_reason": "length"}]}
    )

    async def consume():
        async for _ in stream_chat_completions(
            base_url="https://example.test/v1",
            api_key="test-key-not-real",
            model="test-model",
            messages=[{"role": "user", "content": "hi"}],
            max_tokens=50,
            temperature=0.1,
            timeout_s=5,
        ):
            pass

    with _fake_stream_client([f"data: {event}", "data: [DONE]"]):
        with pytest.raises(LlmHttpError) as ei:
            asyncio.run(consume())
    assert ei.value.diag.fallback_reason == "empty_content_finish_length"


def test_reasoning_only_not_success():
    body = {
        "choices": [
            {
                "message": {"content": "", "reasoning": "think hard"},
                "finish_reason": "stop",
            }
        ]
    }
    with pytest.raises(LlmHttpError) as ei:
        asyncio.run(_complete(body))
    assert ei.value.diag.error_type == "empty_content"


def test_no_choices():
    body = {"id": "gen-none", "choices": []}
    with pytest.raises(LlmHttpError) as ei:
        asyncio.run(_complete(body))
    assert ei.value.diag.fallback_reason == "no_choices"


def test_http_429():
    with pytest.raises(LlmHttpError) as ei:
        asyncio.run(_complete({"error": "rate"}, status=429, text="rate limited"))
    assert ei.value.diag.fallback_reason == "http_429"
    assert ei.value.diag.http_status == 429


def test_http_5xx():
    with pytest.raises(LlmHttpError) as ei:
        asyncio.run(_complete({"error": "boom"}, status=503, text="unavailable"))
    assert ei.value.diag.fallback_reason == "http_503"


def test_timeout():
    with pytest.raises(LlmHttpError) as ei:
        asyncio.run(
            _complete(
                {},
                raise_on_post=httpx.TimeoutException("timed out"),
            )
        )
    assert ei.value.diag.fallback_reason == "timeout"
    assert ei.value.diag.error_type == "timeout"


def test_invalid_json():
    class BadResp:
        status_code = 200
        text = "NOT JSON"

        def json(self):
            raise ValueError("nope")

    class FakeClient:
        def __init__(self, *a, **k):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *a):
            return None

        async def post(self, *a, **k):
            return BadResp()

    async def run():
        with patch("app.llm.openai_compat.httpx.AsyncClient", FakeClient):
            return await complete_chat_completions(
                base_url="https://openrouter.ai/api/v1",
                api_key="k",
                model="m",
                messages=[{"role": "user", "content": "hi"}],
                max_tokens=10,
                temperature=0.1,
                timeout_s=5,
            )

    with pytest.raises(LlmHttpError) as ei:
        asyncio.run(run())
    assert ei.value.diag.fallback_reason == "invalid_json"


# --- OpenRouter provider + orchestrator ---


class SeqProv:
    name = "seq"

    def __init__(self, label: str, *, text="", error=None, meta=None, model="m"):
        self.label = label
        self.name = label
        self.text = text
        self.error = error
        self.meta = meta or {}
        self.model = model
        self.calls = 0

    async def health(self):
        return {"ok": True}

    async def complete(self, messages, *, model=None, max_tokens=250, temperature=0.2):
        self.calls += 1
        if self.error:
            return ProviderResult(
                provider=self.label,
                model=model or self.model,
                error=self.error,
                meta=dict(self.meta),
            )
        return ProviderResult(
            provider=self.label,
            model=model or self.model,
            text=self.text,
            meta=dict(self.meta),
        )

    async def stream(self, messages, *, model=None, max_tokens=250, temperature=0.2):
        self.calls += 1
        if self.error:
            raise RuntimeError(self.error)
        if self.text:
            yield self.text


def test_valid_openrouter_skips_ollama():
    primary = SeqProv(
        "openrouter",
        text="from-or",
        meta={"http_status": 200, "content_present": True, "finish_reason": "stop"},
    )
    secondary = SeqProv("ollama", text="from-ollama")
    orch = LlmOrchestrator(primary, secondary, mode="openrouter-then-ollama")  # type: ignore[arg-type]
    result = asyncio.run(
        orch.complete([{"role": "user", "content": "hi"}], mode="openrouter-then-ollama")
    )
    assert result.text == "from-or"
    assert secondary.calls == 0
    assert orch.last_meta.used_fallback is False


def test_empty_content_triggers_ollama():
    primary = SeqProv(
        "openrouter",
        error="LLM empty content (finish_reason=stop)",
        meta={
            "http_status": 200,
            "finish_reason": "stop",
            "content_present": False,
            "fallback_reason": "empty_content_finish_stop",
            "generation_id": "gen-x",
            "error_type": "empty_content",
        },
    )
    secondary = SeqProv("ollama", text="ollama-ok")
    orch = LlmOrchestrator(primary, secondary, mode="openrouter-then-ollama")  # type: ignore[arg-type]
    result = asyncio.run(
        orch.complete([{"role": "user", "content": "hi"}], mode="openrouter-then-ollama")
    )
    assert result.text == "ollama-ok"
    assert primary.calls == 1 and secondary.calls == 1
    assert orch.last_meta.used_fallback is True
    assert orch.last_meta.fallback_from == "openrouter"
    assert orch.last_meta.extras.get("fallback_reason") == "empty_content_finish_stop"
    assert orch.last_meta.extras.get("primary_fail", {}).get("generation_id") == "gen-x"


def test_embedded_error_triggers_ollama():
    primary = SeqProv(
        "openrouter",
        error="Provider returned error",
        meta={"fallback_reason": "embedded_error", "http_status": 200, "error_code": "502"},
    )
    secondary = SeqProv("ollama", text="fb")
    orch = LlmOrchestrator(primary, secondary, mode="openrouter-then-ollama")  # type: ignore[arg-type]
    result = asyncio.run(orch.complete([{"role": "user", "content": "hi"}]))
    assert result.text == "fb"
    assert orch.last_meta.extras["fallback_reason"] == "embedded_error"


@pytest.mark.parametrize(
    "reason,meta",
    [
        ("http_429", {"fallback_reason": "http_429", "http_status": 429}),
        ("http_503", {"fallback_reason": "http_503", "http_status": 503}),
        ("timeout", {"fallback_reason": "timeout", "error_type": "timeout"}),
    ],
)
def test_http_and_timeout_fallback(reason, meta):
    primary = SeqProv("openrouter", error=reason, meta=meta)
    secondary = SeqProv("ollama", text="ok")
    orch = LlmOrchestrator(primary, secondary, mode="openrouter-then-ollama")  # type: ignore[arg-type]
    result = asyncio.run(orch.complete([{"role": "user", "content": "hi"}]))
    assert result.text == "ok"
    assert orch.last_meta.used_fallback is True
    assert orch.last_meta.extras["fallback_reason"] == reason


def test_openrouter_provider_maps_diag_meta():
    """OpenRouterProvider.complete attaches ParseDiag fields on LlmHttpError."""
    body = {
        "id": "gen-map",
        "choices": [{"message": {"content": ""}, "finish_reason": "stop"}],
    }
    prov = OpenRouterProvider(api_key="fake-key", model="openrouter/free")

    async def run():
        with _fake_client(200, body):
            return await prov.complete([{"role": "user", "content": "hi"}])

    result = asyncio.run(run())
    assert result.error
    assert result.text == ""
    assert result.meta.get("fallback_reason") == "empty_content_finish_stop"
    assert result.meta.get("generation_id") == "gen-map"
    assert result.meta.get("http_status") == 200


def test_openrouter_provider_success_meta():
    body = {
        "id": "gen-ok",
        "choices": [{"message": {"content": "Yes"}, "finish_reason": "stop"}],
    }
    prov = OpenRouterProvider(api_key="fake-key", model="m")

    async def run():
        with _fake_client(200, body):
            return await prov.complete([{"role": "user", "content": "hi"}])

    result = asyncio.run(run())
    assert result.text == "Yes"
    assert result.error is None
    assert result.meta.get("generation_id") == "gen-ok"
    assert result.meta.get("content_present") is True


def test_missing_key_no_http_still_fallback():
    or_p = OpenRouterProvider(api_key="", model="m")
    ol = SeqProv("ollama", text="local")
    # Wire real OpenRouter (no key) + fake ollama via orchestrator duck typing
    orch = LlmOrchestrator(or_p, ol, mode="openrouter-then-ollama")  # type: ignore[arg-type]
    result = asyncio.run(orch.complete([{"role": "user", "content": "hi"}]))
    assert result.text == "local"
    assert orch.last_meta.used_fallback is True
    assert orch.last_meta.extras.get("fallback_reason") == "missing_api_key"


def test_pure_openrouter_empty_does_not_call_ollama():
    primary = SeqProv(
        "openrouter",
        error="empty",
        meta={"fallback_reason": "empty_content_finish_stop"},
    )
    secondary = SeqProv("ollama", text="nope")
    orch = LlmOrchestrator(primary, secondary, mode="openrouter")  # type: ignore[arg-type]
    result = asyncio.run(orch.complete([{"role": "user", "content": "hi"}], mode="openrouter"))
    assert result.error
    assert secondary.calls == 0
    assert orch.last_meta.used_fallback is False
