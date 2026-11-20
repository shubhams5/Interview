"""Shared question normalization / fingerprinting for import, alias, and retrieval."""

from __future__ import annotations

import re

# Preserve technical tokens (matched case-insensitively in fingerprint stream)
_TECH_KEEP = re.compile(
    r"(javascript|typescript|node\.?js|c\+\+|c#|async/?await|event[\s\-]?loop|"
    r"react\.?js|react|mongodb|postgresql|postgres|graphql|websocket|webassembly)",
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


def normalize_query(q: str) -> str:
    """Lowercase + collapse whitespace + strip trailing punctuation."""
    s = (q or "").strip().lower()
    s = re.sub(r"\s+", " ", s)
    s = re.sub(r"[?.!,;:]+$", "", s)
    return s.strip()


def fingerprint_question(q: str) -> str:
    """
    Canonical fingerprint for exact question/alias equality.
    Strips common question prefixes and stopwords but keeps technical terms.
    """
    s = normalize_query(q)
    for prefix in _PREFIXES:
        s = re.sub(prefix, "", s)
    s = s.strip()
    # Protect tech phrases as single tokens
    def _tech_sub(m: re.Match[str]) -> str:
        return re.sub(r"[\s/]+", "", m.group(0).lower())

    s = _TECH_KEEP.sub(_tech_sub, s)
    tokens = re.findall(r"[a-z0-9+#.\-]+", s)
    tokens = [t for t in tokens if t not in _STOP and len(t) > 0]
    return " ".join(tokens)
