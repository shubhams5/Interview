"""Shared bearer / X-RAG-Token verification for API + STT routes."""

from __future__ import annotations

from typing import Callable, Optional

from fastapi import Header, HTTPException

_token_getter: Callable[[], str] = lambda: "dev-token-change-me"


def set_token_getter(getter: Callable[[], str]) -> None:
    global _token_getter
    _token_getter = getter


def verify_token(
    authorization: Optional[str] = Header(default=None),
    x_rag_token: Optional[str] = Header(default=None),
):
    expected = _token_getter()
    got = None
    if authorization and authorization.lower().startswith("bearer "):
        got = authorization[7:].strip()
    elif x_rag_token:
        got = x_rag_token.strip()
    if not got or got != expected:
        raise HTTPException(status_code=401, detail="Unauthorized")
