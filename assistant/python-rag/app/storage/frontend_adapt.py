"""Coerce frontend / JSONL camelCase records into KnowledgeRecordIn."""

from __future__ import annotations

from typing import Any

from app.schemas.knowledge import KnowledgeRecordIn


def _coerce_source(src: dict[str, Any] | None) -> dict[str, Any] | None:
    if not src or not isinstance(src, dict):
        return None
    return {
        "repository": src.get("repository"),
        "url": src.get("url"),
        "file": src.get("file"),
        "license": src.get("license"),
        "title": src.get("title"),
        "imported_at": src.get("imported_at") or src.get("importedAt"),
    }


def coerce_frontend_record(obj: dict[str, Any]) -> KnowledgeRecordIn:
    """
    Accept FE KbRecord JSON (camelCase, codeExamples, shortAnswer) and
    Pydantic KnowledgeRecordIn snake-ish fields. Extra keys ignored.
    """
    data = dict(obj)
    answer = (data.get("answer") or "").strip()
    if not answer:
        answer = str(data.get("shortAnswer") or data.get("short_answer") or "").strip()
    data["answer"] = answer

    topic = (data.get("topic") or data.get("category") or "Imported").strip()
    data["topic"] = topic or "Imported"

    code = data.get("code")
    if not code:
        examples = data.get("codeExamples") or data.get("code_examples") or []
        if isinstance(examples, list) and examples:
            first = examples[0]
            if isinstance(first, dict) and first.get("code"):
                code = first["code"]
            elif isinstance(first, str):
                code = first
        data["code"] = code

    if "source" in data:
        data["source"] = _coerce_source(data.get("source") if isinstance(data.get("source"), dict) else None)
    if isinstance(data.get("sources"), list):
        data["sources"] = [
            _coerce_source(s) for s in data["sources"] if isinstance(s, dict)
        ]
        data["sources"] = [s for s in data["sources"] if s]

    return KnowledgeRecordIn.model_validate(data)
