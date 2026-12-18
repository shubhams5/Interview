"""Step 7 — registry, retry, cooldown, chain order, keys absent from public payloads."""

from __future__ import annotations

import asyncio
from typing import Any, AsyncIterator, Optional

import pytest

from app.llm.openai_compat import LlmHttpError, ParseDiag
from app.llm.providers.base import ProviderResult
from app.llm.providers.ollama import OllamaProvider
from app.llm.providers.openrouter import OpenRouterProvider
from app.llm.providers.orchestrator import LlmOrchestrator
from app.llm.registry import (
    AnswerLruCache,
    CooldownTracker,
    GEMINI_BASE_URL,
    GROQ_BASE_URL,
    ProviderRegistry,
    parse_retry_after,
    should_retry_once,
)


class FakeProv:
    name = "fake"

    def __init__(self, *, results: list[ProviderResult] | None = None, stream_error=None):
        self.results = list(results or [])
        self.calls = 0
        self.stream_calls = 0
        self.stream_error = stream_error
        self.tokens: list[str] = []

    async def health(self):
        return {"ok": True, "provider": self.name}

    async def complete(self, messages, *, model=None, max_tokens=200, temperature=0.2):
        self.calls += 1
        if not self.results:
            return ProviderResult(error="empty", provider=self.name, model=model or "")
        return self.results.pop(0)

    async def stream(self, messages, *, model=None, max_tokens=200, temperature=0.2):
        self.stream_calls += 1
        if self.stream_error and self.stream_calls == 1:
            raise self.stream_error
        for t in self.tokens or ["ok"]:
            yield t


def test_parse_retry_after():
    assert parse_retry_after("1.5") == 1.5
    assert parse_retry_after("0") == 0.0
    assert parse_retry_after(None) is None
    assert parse_retry_after("Wed, 21 Oct 2015") is None


def test_should_retry_once_rules():
    assert should_retry_once(http_status=429, retry_after_s=1.0, before_token=True)
    assert not should_retry_once(http_status=429, retry_after_s=5.0, before_token=True)
    assert should_retry_once(http_status=503, retry_after_s=None, before_token=True)
    assert not should_retry_once(http_status=429, retry_after_s=1.0, before_token=False)
    assert should_retry_once(http_status=None, retry_after_s=None, before_token=True)


def test_cooldown_capped():
    c = CooldownTracker()
    c.mark("groq", 99999)
    assert c.is_cooling("groq")
    assert c.remaining("groq") <= 600.0 + 0.1


def test_lru_cache():
    cache = AnswerLruCache(max_size=2, ttl_s=60)
    k1 = AnswerLruCache.make_key("Q1", ["a"])
    k2 = AnswerLruCache.make_key("Q2", ["b"])
    k3 = AnswerLruCache.make_key("Q3", ["c"])
    cache.put(k1, "A1", provider="x", model="m")
    cache.put(k2, "A2", provider="x", model="m")
    cache.put(k3, "A3", provider="x", model="m")
    assert cache.get(k1) is None  # evicted
    assert cache.get(k2) is not None
    assert cache.get(k3).answer == "A3"


def test_registry_skips_without_keys_and_public_hides_secrets():
    reg = ProviderRegistry()
    reg.set_key("groq", "gsk-secret-value-here")
    pub = reg.public_list()
    blob = str(pub)
    assert "gsk-secret" not in blob
    assert "secret-value" not in blob
    chain = reg.active_chain()
    ids = [s.id for s in chain]
    assert "groq" in ids
    assert "gemini" not in ids  # no key
    assert "openrouter" not in ids
    assert "ollama" in ids  # no key required


def test_gemini_groq_base_urls_documented():
    assert GROQ_BASE_URL == "https://api.groq.com/openai/v1"
    assert GEMINI_BASE_URL.startswith("https://generativelanguage.googleapis.com/")


def test_chain_fallback_on_429(monkeypatch):
    reg = ProviderRegistry()
    reg.set_key("groq", "k")
    reg.set_key("gemini", "k")
    reg.set_order(["groq", "gemini"])
    # disable others
    for pid in ("openrouter", "ollama"):
        reg.update_spec(pid, {"enabled": False})

    orch = LlmOrchestrator(
        OpenRouterProvider(api_key="x"),
        OllamaProvider(),
        mode="chain",
        registry=reg,
    )

    calls: list[str] = []

    async def fake_complete_with_retry(self, prov, messages, *, model, max_tokens, temperature):
        calls.append(prov.name)
        if prov.name == "groq":
            return ProviderResult(
                error="rate limited",
                provider="groq",
                meta={"http_status": 429, "retry_after_s": 5.0},
            )
        return ProviderResult(text="from-gemini", provider="gemini", model=model)

    monkeypatch.setattr(LlmOrchestrator, "_complete_with_retry", fake_complete_with_retry)
    # Need providers named groq/gemini from _provider_from_spec — CompatProvider.name = spec.id
    result = asyncio.run(orch.complete([{"role": "user", "content": "hi"}]))
    assert result.text == "from-gemini"
    assert orch.last_meta.used_fallback is True
    assert orch.last_meta.provider == "gemini"
    assert "groq" in calls and "gemini" in calls
    assert reg.cooldown.is_cooling("groq")  # 429 with Retry-After marked


def test_complete_with_retry_once():
    orch = LlmOrchestrator(OpenRouterProvider(api_key="x"), OllamaProvider(), mode="openrouter")
    fail = ProviderResult(
        error="busy",
        provider="fake",
        meta={"http_status": 503, "retry_after_s": 0.01},
    )
    ok = ProviderResult(text="ok", provider="fake", model="m")
    fake = FakeProv(results=[fail, ok])
    fake.name = "fake"
    result = asyncio.run(
        orch._complete_with_retry(fake, [], model="m", max_tokens=10, temperature=0.1)
    )
    assert result.text == "ok"
    assert fake.calls == 2


def test_complete_retries_empty_length_with_expanded_budget():
    class EmptyLengthThenOk:
        name = "groq"

        def __init__(self):
            self.budgets = []

        async def complete(self, messages, *, model, max_tokens, temperature):
            self.budgets.append(max_tokens)
            if len(self.budgets) == 1:
                return ProviderResult(
                    error="truncated",
                    provider=self.name,
                    model=model,
                    meta={
                        "http_status": 200,
                        "fallback_reason": "empty_content_finish_length",
                    },
                )
            return ProviderResult(text="recovered", provider=self.name, model=model)

    orch = LlmOrchestrator(OpenRouterProvider(api_key="x"), OllamaProvider(), mode="chain")
    provider = EmptyLengthThenOk()
    result = asyncio.run(
        orch._complete_with_retry(
            provider, [], model="m", max_tokens=120, temperature=0.1
        )
    )
    assert result.text == "recovered"
    assert provider.budgets == [120, 480]


def test_stream_retries_empty_length_with_expanded_budget():
    class EmptyLengthThenOk:
        name = "groq"

        def __init__(self):
            self.budgets = []

        async def stream(self, messages, *, model, max_tokens, temperature):
            self.budgets.append(max_tokens)
            if len(self.budgets) == 1:
                raise LlmHttpError(
                    "truncated",
                    ParseDiag(
                        http_status=200,
                        finish_reason="length",
                        fallback_reason="empty_content_finish_length",
                    ),
                )
            yield "recovered"

    orch = LlmOrchestrator(OpenRouterProvider(api_key="x"), OllamaProvider(), mode="chain")
    provider = EmptyLengthThenOk()

    async def run():
        return [
            token
            async for token in orch._stream_with_retry(
                provider,
                [],
                model="m",
                max_tokens=120,
                temperature=0.1,
                provider_id="groq",
            )
        ]

    assert asyncio.run(run()) == ["recovered"]
    assert provider.budgets == [120, 480]


def test_no_retry_after_partial_stream():
    """Once tokens yielded, stream exception must not retry (caller sees raise)."""
    orch = LlmOrchestrator(OpenRouterProvider(api_key="x"), OllamaProvider(), mode="chain")
    diag = ParseDiag(http_status=500, fallback_reason="http_500")
    err = LlmHttpError("boom", diag)

    class PartialThenFail:
        name = "groq"
        calls = 0

        async def stream(self, *a, **k):
            self.calls += 1
            yield "hello"
            raise err

    prov = PartialThenFail()

    async def run():
        out = []
        try:
            async for t in orch._stream_with_retry(
                prov, [], model="m", max_tokens=10, temperature=0.1, provider_id="groq"
            ):
                out.append(t)
        except LlmHttpError:
            return out, prov.calls
        return out, prov.calls

    tokens, calls = asyncio.run(run())
    assert tokens == ["hello"]
    assert calls == 1  # no second stream attempt after tokens


def test_chain_order_respected():
    reg = ProviderRegistry()
    reg.set_key("gemini", "k")
    reg.set_key("groq", "k")
    reg.set_order(["gemini", "groq", "openrouter", "ollama"])
    reg.update_spec("openrouter", {"enabled": False})
    reg.update_spec("ollama", {"enabled": False})
    assert [s.id for s in reg.active_chain()] == ["gemini", "groq"]


def test_reasoning_effort_defaults_and_model_not_found(monkeypatch):
    import json
    from unittest.mock import patch
    from app.llm.openai_compat import complete_chat_completions, stream_chat_completions

    captured_payloads: list[dict[str, Any]] = []

    class FakeResp:
        def __init__(self, status_code: int, body: dict[str, Any]):
            self.status_code = status_code
            self.headers = {}
            self._body = body
            self.text = json.dumps(body)

        def json(self):
            return self._body

        async def aread(self):
            return self.text.encode("utf-8")

        async def __aenter__(self):
            return self

        async def __aexit__(self, *a):
            return None

    class FakeClient:
        def __init__(self, *a, **k):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *a):
            return None

        async def post(self, url, *, headers=None, json=None):
            captured_payloads.append({"url": url, "json": json})
            if json and json.get("model") == "missing-model-id":
                return FakeResp(
                    404,
                    {"error": {"message": "The model `missing-model-id` does not exist", "code": "model_not_found"}},
                )
            return FakeResp(
                200,
                {"choices": [{"message": {"content": "ok"}, "finish_reason": "stop"}]},
            )

        def stream(self, method, url, *, headers=None, json=None):
            captured_payloads.append({"url": url, "json": json})
            return FakeResp(
                404,
                {"error": {"message": "Model not found: bad-stream-model", "code": "model_not_found"}},
            )

    async def run():
        with patch("app.llm.openai_compat.httpx.AsyncClient", FakeClient):
            await complete_chat_completions(
                base_url="https://api.groq.com/openai/v1",
                api_key="k",
                model="openai/gpt-oss-20b",
                messages=[{"role": "user", "content": "hi"}],
                max_tokens=100,
                temperature=0.2,
                timeout_s=5,
            )
            await complete_chat_completions(
                base_url="https://openrouter.ai/api/v1",
                api_key="k",
                model="deepseek/deepseek-r1",
                messages=[{"role": "user", "content": "hi"}],
                max_tokens=100,
                temperature=0.2,
                timeout_s=5,
            )
            await complete_chat_completions(
                base_url="https://api.groq.com/openai/v1",
                api_key="k",
                model="llama-3.1-8b-instant",
                messages=[{"role": "user", "content": "hi"}],
                max_tokens=100,
                temperature=0.2,
                timeout_s=5,
            )
            with pytest.raises(LlmHttpError, match="Model not found") as exc_comp:
                await complete_chat_completions(
                    base_url="https://api.groq.com/openai/v1",
                    api_key="k",
                    model="missing-model-id",
                    messages=[{"role": "user", "content": "hi"}],
                    max_tokens=100,
                    temperature=0.2,
                    timeout_s=5,
                )
            with pytest.raises(LlmHttpError, match="Model not found") as exc_stream:
                async for _ in stream_chat_completions(
                    base_url="https://openrouter.ai/api/v1",
                    api_key="k",
                    model="bad-stream-model",
                    messages=[{"role": "user", "content": "hi"}],
                    max_tokens=100,
                    temperature=0.2,
                    timeout_s=5,
                ):
                    pass
            return exc_comp.value, exc_stream.value

    exc_comp, exc_stream = asyncio.run(run())
    assert captured_payloads[0]["json"].get("reasoning_effort") == "low"
    assert captured_payloads[1]["json"].get("reasoning") == {"effort": "low"}
    assert "reasoning_effort" not in captured_payloads[2]["json"]
    assert "reasoning" not in captured_payloads[2]["json"]
    assert exc_comp.diag.error_type == "model_not_found"
    assert exc_stream.diag.error_type == "model_not_found"
