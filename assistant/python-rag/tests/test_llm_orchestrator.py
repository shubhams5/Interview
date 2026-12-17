from __future__ import annotations

import asyncio
import json
from typing import AsyncIterator, Optional

from app.llm.providers.base import LlmProvider, ProviderResult
from app.llm.providers.orchestrator import LlmOrchestrator, provider_order
from app.llm.provider_config import ProviderConfigStore


class SeqProvider(LlmProvider):
    name = "seq"

    def __init__(self, label: str, *, fail: bool = False, empty: bool = False, text: str = "ok"):
        self.label = label
        self.name = label
        self.fail = fail
        self.empty = empty
        self.text = text
        self.calls = 0

    async def health(self):
        return {"ok": not self.fail, "provider": self.label}

    async def complete(self, messages, *, model=None, max_tokens=250, temperature=0.2):
        self.calls += 1
        if self.fail:
            return ProviderResult(provider=self.label, model=model or "m", error="boom")
        if self.empty:
            return ProviderResult(provider=self.label, model=model or "m", text="")
        return ProviderResult(provider=self.label, model=model or "m", text=self.text)

    async def stream(self, messages, *, model=None, max_tokens=250, temperature=0.2):
        self.calls += 1
        if self.fail:
            raise RuntimeError("boom")
        if self.empty:
            return
            yield  # pragma: no cover
        yield self.text


def test_provider_order():
    assert provider_order("openrouter") == ["openrouter"]
    assert provider_order("ollama") == ["ollama"]
    assert provider_order("openrouter-then-ollama") == ["openrouter", "ollama"]
    assert provider_order("ollama-then-openrouter") == ["ollama", "openrouter"]


def test_fallback_when_primary_fails_before_tokens():
    primary = SeqProvider("openrouter", fail=True)
    secondary = SeqProvider("ollama", text="from-ollama")
    # Monkey: orchestrator expects OpenRouterProvider/OllamaProvider types but duck-types methods
    orch = LlmOrchestrator(primary, secondary, mode="openrouter-then-ollama")  # type: ignore[arg-type]

    async def run():
        return await orch.complete([{"role": "user", "content": "hi"}])

    result = asyncio.run(run())
    assert result.text == "from-ollama"
    assert primary.calls == 1 and secondary.calls == 1
    assert orch.last_meta.used_fallback is True
    assert orch.last_meta.fallback_from == "openrouter"


def test_no_fallback_after_stream_tokens():
    class PartialFail(SeqProvider):
        async def stream(self, messages, *, model=None, max_tokens=250, temperature=0.2):
            self.calls += 1
            yield "partial"
            raise RuntimeError("mid-stream")

    primary = PartialFail("openrouter")
    secondary = SeqProvider("ollama", text="should-not")
    orch = LlmOrchestrator(primary, secondary, mode="openrouter-then-ollama")  # type: ignore[arg-type]

    async def run():
        out = []
        try:
            async for t in orch.stream([{"role": "user", "content": "hi"}]):
                out.append(t)
        except RuntimeError as e:
            return out, str(e)
        return out, None

    tokens, err = asyncio.run(run())
    assert tokens == ["partial"]
    assert err and "mid-stream" in err
    assert secondary.calls == 0


def test_config_store_masks_key(tmp_path):
    store = ProviderConfigStore(tmp_path)
    store.load()
    store.set_openrouter_key("sk-or-v1-abcdefghijklmnop")
    pub = store.cfg.public_dict()
    assert pub["openrouter_key_configured"] is True
    assert "abcdefghijklmnop" not in pub["openrouter_key_masked"]
    assert "…" in pub["openrouter_key_masked"] or "****" in pub["openrouter_key_masked"]
    # Keys are memory-only (OS keyring / env persist) — never rewrite llm_secrets.json
    assert not store.secrets_path.is_file()
    store2 = ProviderConfigStore(tmp_path)
    store2.load()
    assert store2.cfg.openrouter_api_key == ""


def test_config_store_migrates_retired_gemini_default(tmp_path):
    settings_path = tmp_path / "llm_settings.json"
    settings_path.write_text(
        json.dumps({"gemini_model": "gemini-2.0-flash"}),
        encoding="utf-8",
    )

    store = ProviderConfigStore(tmp_path)
    cfg = store.load()

    assert cfg.gemini_model == "gemini-4-neon"
