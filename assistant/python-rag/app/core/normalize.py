"""Shared question normalization / fingerprinting and speech-to-tech normalization."""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from app.core.spoken_terms import (
    AMBIGUOUS_TECH_SPOKEN_RULES,
    TECH_SPOKEN_RULES,
    apply_spoken_term_rules,
)

# Preserve technical tokens (matched case-insensitively in fingerprint stream)
_TECH_KEEP = re.compile(
    r"(javascript|typescript|next\.?js|node\.?js|express\.?js|nest\.?js|nestjs|"
    r"vue\.?js|nuxt\.?js|c\+\+|c#|async/?await|ci/?cd|event[\s\-]?loop|"
    r"react\.?js|react|mongodb|postgresql|postgres|kubernetes|k8s|graphql|websocket|webassembly|"
    r"docker|redis|oauth|grpc)",
    re.I,
)

_LEAD_LABEL_RE = re.compile(
    r"^\s*(?:(?:question|q)\s*\d+\s*[:.)\-]\s*|\d+[.)]\s+|[•*\-]\s+)",
    re.I,
)

_PREFIXES = (
    r"^what\s+happens\s+when\s+",
    r"^how\s+does\s+",
    r"^how\s+do\s+",
    r"^why\s+does\s+",
    r"^why\s+do\s+",
    r"^what\s+are\s+",
    r"^what\s+is\s+(?:a|an|the)\s+",
    r"^what\s+is\s+",
    r"^explain\s+(?:how\s+)?(?:a|an|the\s+)?",
    r"^describe\s+(?:how\s+)?(?:a|an|the\s+)?",
    r"^define\s+(?:a|an|the\s+)?",
    r"^compare\s+",
)

_STOP = frozenset(
    {
        "a",
        "an",
        "the",
        "is",
        "are",
        "was",
        "were",
        "be",
        "of",
        "to",
        "and",
        "or",
        "in",
        "for",
        "on",
        "with",
        "does",
        "do",
        "did",
        "how",
        "what",
        "why",
        "when",
        "where",
        "which",
        "who",
    }
)


@dataclass(frozen=True)
class SpeechNormalizationResult:
    original: str
    normalized: str
    matched_aliases: list[str] = field(default_factory=list)


def normalize_speech_with_details(q: str) -> SpeechNormalizationResult:
    """
    Normalize spoken technical terms and contextual spoken punctuation while
    preserving natural casing, punctuation, and ordinary English words.
    """
    original = clean_transcript_text(q)
    if not original:
        return SpeechNormalizationResult(original=original, normalized="", matched_aliases=[])

    s, matched = apply_spoken_term_rules(original)
    return SpeechNormalizationResult(
        original=original,
        normalized=s,
        matched_aliases=matched,
    )


def normalize_transcript(q: str) -> str:
    """Return canonical speech-normalized transcript (preserving natural case/punctuation)."""
    return normalize_speech_with_details(q).normalized


def normalize_query(q: str) -> str:
    """Lowercase and normalize transcript wrappers, spoken tech terms, whitespace, and trailing punctuation."""
    s = normalize_transcript(q).lower()
    s = re.sub(r"\s+", " ", s)
    s = re.sub(r"[?.!,;:]+$", "", s)
    return s.strip()


def clean_transcript_text(q: str) -> str:
    """Remove audio labels, leading list/question labels, turn framing, and repeated segments."""
    s = re.sub(r"\[(?:mic|system)\]\s*", " ", q or "", flags=re.I)
    for _ in range(3):
        stripped = _LEAD_LABEL_RE.sub("", s, count=1)
        if stripped == s:
            break
        s = stripped
    parts = re.split(r"(?<=[?.!])\s+", s)
    cleaned: list[str] = []
    seen: set[str] = set()
    for part in parts:
        part = re.sub(r"^\s*next\s+question\s+is\s+", "", part, flags=re.I)
        for _ in range(3):
            stripped = _LEAD_LABEL_RE.sub("", part, count=1)
            if stripped == part:
                break
            part = stripped
        part = re.sub(r"\s+", " ", part).strip()
        if not part:
            continue
        key = re.sub(r"[^\w]+", " ", part.lower()).strip()
        if key in seen:
            continue
        seen.add(key)
        cleaned.append(part)
    return " ".join(cleaned)


def fingerprint_question(q: str) -> str:
    """
    Canonical fingerprint for exact question/alias equality.
    Strips common question prefixes and stopwords but keeps technical terms.
    """
    s = normalize_query(q)
    is_why = bool(re.match(r"^why\b", s))
    for prefix in _PREFIXES:
        s = re.sub(prefix, "", s)
    s = s.strip()
    # Protect tech phrases as single tokens
    def _tech_sub(m: re.Match[str]) -> str:
        return re.sub(r"[\s/]+", "", m.group(0).lower())

    s = _TECH_KEEP.sub(_tech_sub, s)
    tokens = re.findall(r"[a-z0-9+#.\-]+", s)
    tokens = [t for t in tokens if t not in _STOP and len(t) > 0]
    # Short "Why X?" must not collide with "What is X?" during dedupe / exact match
    if is_why and len(tokens) <= 2:
        tokens = ["why", *tokens]
    return " ".join(tokens)
