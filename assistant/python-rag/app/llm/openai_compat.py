"""OpenAI-compatible chat completions client (OpenRouter + Ollama /v1)."""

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
    generation_id: Optional[str] = None
    http_status: int = 200


@dataclass
class ParseDiag:
    """Sanitized completion diagnostics — no prompts, keys, or full bodies."""

    http_status: int = 0
    finish_reason: Optional[str] = None
    content_present: bool = False
    error_type: Optional[str] = None
    error_code: Optional[str] = None
    generation_id: Optional[str] = None
    fallback_reason: Optional[str] = None
    model: Optional[str] = None
    retry_after_s: Optional[float] = None

    def as_log_dict(self) -> dict[str, Any]:
        return {
            "http_status": self.http_status,
            "finish_reason": self.finish_reason,
            "content_present": self.content_present,
            "error_type": self.error_type,
            "error_code": self.error_code,
            "generation_id": self.generation_id,
            "fallback_reason": self.fallback_reason,
            "model": self.model,
            "retry_after_s": self.retry_after_s,
        }


def _retry_after_from_headers(headers: Any) -> Optional[float]:
    try:
        from app.llm.registry import parse_retry_after

        get = getattr(headers, "get", None)
        if not callable(get):
            return None
        return parse_retry_after(get("Retry-After") or get("retry-after"))
    except Exception:  # noqa: BLE001
        return None


def _sanitize_error_obj(err: Any) -> tuple[Optional[str], Optional[str], str]:
    """Return (error_type, error_code, short_message) without dumping secrets."""
    if err is None:
        return None, None, ""
    if isinstance(err, str):
        return "error", None, err[:200]
    if isinstance(err, dict):
        et = err.get("type") or err.get("code") or "error"
        code = err.get("code")
        if code is not None:
            code = str(code)[:64]
        msg = err.get("message") or err.get("msg") or str(err)
        # Drop anything that looks like a bearer token
        msg_s = str(msg)[:200]
        if "bearer " in msg_s.lower() or "sk-" in msg_s:
            msg_s = "[redacted provider message]"
        return str(et)[:64], code, msg_s
    return type(err).__name__, None, str(err)[:200]


def normalize_message_content(content: Any) -> str:
    """Accept string or OpenAI-style content parts; never invent text."""
    if content is None:
        return ""
    if isinstance(content, str):
        return content.strip()
    if isinstance(content, list):
        parts: list[str] = []
        for p in content:
            if isinstance(p, str):
                parts.append(p)
            elif isinstance(p, dict):
                if isinstance(p.get("text"), str):
                    parts.append(p["text"])
                elif isinstance(p.get("content"), str):
                    parts.append(p["content"])
        return "".join(parts).strip()
    return str(content).strip()


def _log_diag(event: str, diag: ParseDiag) -> None:
    log.info("llm_http_%s %s", event, diag.as_log_dict())


class LlmHttpError(RuntimeError):
    """Provider HTTP/parse failure with sanitized diagnostics attached."""

    def __init__(self, message: str, diag: ParseDiag):
        super().__init__(message)
        self.diag = diag


_REASONING_MODEL_MARKERS = (
    "gpt-oss",
    "deepseek-r1",
    "qwq",
    "-thinking",
    "reasoning",
    "/o1",
    "/o3",
    "/o4",
    "o1-",
    "o3-",
    "o4-",
)


def _is_reasoning_model(model: str) -> bool:
    m = (model or "").strip().lower()
    return m in {"o1", "o3", "o4", "r1"} or any(
        marker in m for marker in _REASONING_MODEL_MARKERS
    )


def _effective_max_tokens(model: str, max_tokens: int) -> int:
    """Give reasoning models extra completion headroom so hidden reasoning never truncates the answer."""
    if _is_reasoning_model(model):
        return max(max_tokens, min(max_tokens * 3, 1600))
    return max_tokens


def _default_reasoning_body(base_url: str, model: str) -> dict[str, Any]:
    """Send lowest reasoning effort for reasoning models on supported providers."""
    if not _is_reasoning_model(model):
        return {}
    url = (base_url or "").lower()
    if "openrouter.ai" in url:
        return {"reasoning": {"effort": "low"}}
    if "api.groq.com" in url:
        # Groq GPT-OSS supports reasoning_effort + include_reasoning=false (mutually exclusive with reasoning_format).
        if "gpt-oss" in (model or "").lower():
            return {"reasoning_effort": "low", "include_reasoning": False}
        return {"reasoning_effort": "low"}
    if any(h in url for h in ("generativelanguage.googleapis.com", "api.openai.com")):
        return {"reasoning_effort": "low"}
    return {}


def _parse_http_error(
    status_code: int, body_text: str, model: str, diag: ParseDiag
) -> LlmHttpError:
    """Extract sanitized provider error, surfacing model-not-found explicitly."""
    et: Optional[str] = "http_error"
    code: Optional[str] = str(status_code)
    msg = (body_text or "")[:200]
    try:
        parsed = json.loads(body_text)
        if isinstance(parsed, dict) and parsed.get("error") is not None:
            et, parsed_code, parsed_msg = _sanitize_error_obj(parsed["error"])
            if parsed_code:
                code = parsed_code
            if parsed_msg:
                msg = parsed_msg
    except Exception:  # noqa: BLE001
        pass

    if "bearer " in msg.lower() or "sk-" in msg:
        msg = "[redacted provider message]"

    low_msg = msg.lower()
    is_model_missing = status_code in (400, 404) and (
        (code or "").lower() == "model_not_found"
        or (
            "model" in low_msg
            and any(
                w in low_msg
                for w in ("not found", "does not exist", "unknown", "not_found", "decommissioned", "invalid model")
            )
        )
    )
    if is_model_missing:
        diag.error_type = "model_not_found"
        diag.error_code = code or str(status_code)
        diag.fallback_reason = "model_not_found"
        return LlmHttpError(f"Model not found ({model}): {msg}", diag)

    diag.error_type = et or "http_error"
    diag.error_code = code or str(status_code)
    diag.fallback_reason = f"http_{status_code}"
    return LlmHttpError(f"LLM HTTP {status_code}: {msg!r}", diag)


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
        "max_tokens": _effective_max_tokens(model, max_tokens),
        "temperature": temperature,
    }
    payload.update(_default_reasoning_body(base_url, model))
    if extra_body:
        payload.update(extra_body)
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    if extra_headers:
        headers.update(extra_headers)

    diag = ParseDiag(model=model)
    try:
        async with httpx.AsyncClient(timeout=timeout_s) as client:
            async with client.stream("POST", url, headers=headers, json=payload) as resp:
                diag.http_status = resp.status_code
                if resp.status_code >= 400:
                    diag.retry_after_s = _retry_after_from_headers(
                        getattr(resp, "headers", None)
                    )
                    body = await resp.aread()
                    err = _parse_http_error(
                        resp.status_code,
                        body.decode("utf-8", errors="replace"),
                        model,
                        diag,
                    )
                    _log_diag("stream_reject", diag)
                    raise err
                gen_id: Optional[str] = None
                finish: Optional[str] = None
                yielded = 0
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
                    if not gen_id and isinstance(obj.get("id"), str):
                        gen_id = obj["id"]
                        diag.generation_id = gen_id
                    if obj.get("error"):
                        et, code, msg = _sanitize_error_obj(obj["error"])
                        diag.error_type = et
                        diag.error_code = code
                        diag.fallback_reason = "embedded_stream_error"
                        _log_diag("stream_reject", diag)
                        raise LlmHttpError(msg or str(obj["error"]), diag)
                    choices = obj.get("choices") or []
                    if not choices:
                        continue
                    choice = choices[0] or {}
                    fr = choice.get("finish_reason")
                    if fr:
                        finish = fr
                        diag.finish_reason = fr
                    delta = choice.get("delta") or {}
                    token = delta.get("content") or ""
                    if token:
                        yielded += 1
                        diag.content_present = True
                        yield token
                diag.finish_reason = finish
                if yielded == 0:
                    diag.fallback_reason = (
                        "empty_content_finish_length"
                        if finish == "length"
                        else "stream_empty_tokens"
                    )
                    if finish == "length":
                        diag.error_type = "empty_content"
                    _log_diag("stream_empty", diag)
                    if finish == "length":
                        raise LlmHttpError(
                            "LLM token budget exhausted before content (finish_reason=length)",
                            diag,
                        )
    except LlmHttpError:
        raise
    except httpx.TimeoutException as e:
        diag.error_type = "timeout"
        diag.fallback_reason = "timeout"
        _log_diag("stream_reject", diag)
        raise LlmHttpError(f"LLM timeout: {e}", diag) from e
    except httpx.HTTPError as e:
        diag.error_type = "httpx_error"
        diag.fallback_reason = "transport_error"
        _log_diag("stream_reject", diag)
        raise LlmHttpError(f"LLM transport: {e}", diag) from e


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
        "max_tokens": _effective_max_tokens(model, max_tokens),
        "temperature": temperature,
    }
    payload.update(_default_reasoning_body(base_url, model))
    if extra_body:
        payload.update(extra_body)
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    if extra_headers:
        headers.update(extra_headers)

    diag = ParseDiag(model=model)
    try:
        async with httpx.AsyncClient(timeout=timeout_s) as client:
            resp = await client.post(url, headers=headers, json=payload)
            diag.http_status = resp.status_code
            if resp.status_code >= 400:
                diag.retry_after_s = _retry_after_from_headers(
                    getattr(resp, "headers", None)
                )
                err = _parse_http_error(resp.status_code, resp.text or "", model, diag)
                _log_diag("complete_reject", diag)
                raise err
            try:
                obj = resp.json()
            except Exception as e:  # noqa: BLE001
                diag.error_type = "invalid_json"
                diag.fallback_reason = "invalid_json"
                _log_diag("complete_reject", diag)
                raise LlmHttpError(f"LLM invalid JSON: {e}", diag) from e
    except LlmHttpError:
        raise
    except httpx.TimeoutException as e:
        diag.error_type = "timeout"
        diag.fallback_reason = "timeout"
        _log_diag("complete_reject", diag)
        raise LlmHttpError(f"LLM timeout: {e}", diag) from e
    except httpx.HTTPError as e:
        diag.error_type = "httpx_error"
        diag.fallback_reason = "transport_error"
        _log_diag("complete_reject", diag)
        raise LlmHttpError(f"LLM transport: {e}", diag) from e

    gen_id = obj.get("id") if isinstance(obj.get("id"), str) else None
    diag.generation_id = gen_id

    if obj.get("error"):
        et, code, msg = _sanitize_error_obj(obj["error"])
        diag.error_type = et
        diag.error_code = code
        diag.fallback_reason = "embedded_error"
        _log_diag("complete_reject", diag)
        raise LlmHttpError(msg or "embedded error", diag)

    choices = obj.get("choices") or []
    if not choices:
        diag.fallback_reason = "no_choices"
        diag.error_type = "no_choices"
        _log_diag("complete_reject", diag)
        raise LlmHttpError("LLM returned no choices", diag)

    choice = choices[0] or {}
    message = choice.get("message") or {}
    text = normalize_message_content(message.get("content"))
    # Reasoning-only is not success content (do not invent from reasoning field)
    if not text and isinstance(message.get("reasoning"), str):
        text = ""
    finish_reason = choice.get("finish_reason")
    diag.finish_reason = finish_reason if isinstance(finish_reason, str) else None
    diag.content_present = bool(text)
    usage = obj.get("usage") or {}
    if not isinstance(usage, dict):
        usage = {}

    if not text:
        if finish_reason == "length":
            diag.fallback_reason = "empty_content_finish_length"
            diag.error_type = "empty_content"
            _log_diag("complete_reject", diag)
            raise LlmHttpError(
                "LLM token budget exhausted before content (finish_reason=length)",
                diag,
            )
        diag.fallback_reason = f"empty_content_finish_{finish_reason or 'unknown'}"
        diag.error_type = "empty_content"
        _log_diag("complete_reject", diag)
        raise LlmHttpError(
            f"LLM empty content (finish_reason={finish_reason or 'unknown'})",
            diag,
        )

    _log_diag("complete_ok", diag)
    return CompletionResult(
        text=text,
        finish_reason=diag.finish_reason,
        usage=usage,
        raw=obj,
        generation_id=gen_id,
        http_status=diag.http_status,
    )
