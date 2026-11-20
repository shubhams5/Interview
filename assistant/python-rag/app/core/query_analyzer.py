from __future__ import annotations

import re
from dataclasses import dataclass, field

from app.core.normalize import fingerprint_question, normalize_query

COMPARE_RE = re.compile(
    r"\b(difference|differences|differ|vs\.?|versus|compare|comparison|between)\b",
    re.I,
)
SCENARIO_RE = re.compile(
    r"\b(how would you|design|architect|scalable|multi-tenant|notification|"
    r"10,?000 users|distributed|high[- ]availability|fault[- ]tolerant)\b",
    re.I,
)

_LEAD_STRIP = re.compile(
    r"^(?:"
    r"what\s+happens\s+when|"
    r"how\s+does|how\s+do|"
    r"why\s+does|why\s+do|"
    r"what\s+are|what\s+is|"
    r"explain(?:\s+how)?|"
    r"describe(?:\s+how)?|"
    r"define|"
    r"compare"
    r")\s+(?:a|an|the\s+)?",
    re.I,
)

_TRAILING_FILLER = re.compile(
    r"\b(work|works|working|mean|means|exactly|basically|actually|really)\s*$",
    re.I,
)

# Runtime / language / framework names that can scope a concept
_QUALIFIER_PATS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\bnode\.?js\b", re.I), "Node.js"),
    (re.compile(r"\bjava\s*script\b", re.I), "JavaScript"),
    (re.compile(r"\btype\s*script\b", re.I), "TypeScript"),
    (re.compile(r"\breact(?:\.?js)?\b", re.I), "React"),
    (re.compile(r"\bpython\b", re.I), "Python"),
    (re.compile(r"\bnest\.?js\b", re.I), "NestJS"),
    (re.compile(r"\bkubernetes\b|\bk8s\b", re.I), "Kubernetes"),
    (re.compile(r"\bmongo(?:db)?\b", re.I), "MongoDB"),
    (re.compile(r"\bpostgres(?:ql)?\b", re.I), "PostgreSQL"),
]

# Peel a tech name as qualifier only when a standalone concept core remains
_CONCEPT_CORE = re.compile(
    r"\b("
    r"event\s+loop|call\s+stack|hooks?|closure|hoisting|promises?|"
    r"middleware|dependency\s+injection|authentication|authorization|"
    r"jwt|pod|scheduling|cluster|worker\s+threads?|"
    r"dead\s+letter|rate\s+limit(?:ing)?|load\s+balanc(?:er|ing)?"
    r")\b",
    re.I,
)


@dataclass
class QueryAnalysis:
    original: str
    normalized: str
    intent: str
    concepts: list[str] = field(default_factory=list)
    qualifiers: list[str] = field(default_factory=list)
    needs_synthesis: bool = False
    reason: str = ""
    fingerprint: str = ""


def _split_compare_concepts(q: str) -> list[str]:
    m = re.search(r"between\s+(.+?)(?:\s+in\s+|\?|$)", q, re.I)
    chunk = m.group(1) if m else q
    chunk = re.sub(
        r"\b(difference|differences|differ|vs\.?|versus|compare|comparison|what is|the|a|an)\b",
        " ",
        chunk,
        flags=re.I,
    )
    parts = re.split(r"\band\b|,|/|\bvs\.?\b|\bversus\b", chunk, flags=re.I)
    out = []
    for p in parts:
        t = re.sub(r"\s+", " ", p).strip(" .?")
        if len(t) >= 2:
            out.append(t)
    seen = set()
    uniq = []
    for c in out:
        if c not in seen:
            seen.add(c)
            uniq.append(c)
    return uniq


def _extract_qualifiers(text: str) -> tuple[str, list[str]]:
    """
    Pull runtime/language qualifiers out; return (remainder, qualifiers).

    Tech names stay in the concept when they are the subject
    (e.g. "JavaScript execute code"). They become qualifiers only for
    "in <tech>" scoping or when a standalone concept core remains after peel
    (e.g. "JavaScript event loop" → concept "event loop", qualifier JavaScript).
    """
    qualifiers: list[str] = []
    # Prefer "in <tech>" form — always a scoping qualifier
    in_m = re.search(
        r"\s+in\s+(node\.?js|java\s*script|type\s*script|react(?:\.?js)?|python|"
        r"nest\.?js|kubernetes|k8s|mongo(?:db)?|postgres(?:ql)?)\s*$",
        text,
        re.I,
    )
    if in_m:
        raw = in_m.group(1)
        for pat, label in _QUALIFIER_PATS:
            if pat.fullmatch(raw.strip()) or pat.search(raw):
                qualifiers.append(label)
                break
        else:
            qualifiers.append(raw.strip())
        text = (text[: in_m.start()] + text[in_m.end() :]).strip()

    remainder = text
    for pat, label in _QUALIFIER_PATS:
        if not pat.search(remainder):
            continue
        trial = pat.sub(" ", remainder)
        trial = re.sub(r"\s+", " ", trial).strip(" .?")
        # Only peel when a recognizable concept core remains
        if trial and _CONCEPT_CORE.search(trial):
            if label not in qualifiers:
                qualifiers.append(label)
            remainder = trial
    remainder = re.sub(r"\s+", " ", remainder).strip(" .?")
    return remainder, qualifiers


def _definition_concept(normalized: str) -> tuple[str, list[str]]:
    concept = _LEAD_STRIP.sub("", normalized).strip(" ?.")
    concept = re.sub(r"^(does|do|is|are|the|a|an)\s+", "", concept).strip()
    concept, qualifiers = _extract_qualifiers(concept)
    concept = _TRAILING_FILLER.sub("", concept).strip(" ?.")
    concept = re.sub(r"\s+", " ", concept).strip()
    return concept, qualifiers


def analyze_query(question: str) -> QueryAnalysis:
    original = question.strip()
    normalized = normalize_query(original)
    fp = fingerprint_question(original)
    if SCENARIO_RE.search(original):
        concepts = _scenario_concepts(original)
        return QueryAnalysis(
            original=original,
            normalized=normalized,
            intent="scenario",
            concepts=concepts,
            qualifiers=[],
            needs_synthesis=True,
            reason="Scenario / design question — multi-evidence retrieval",
            fingerprint=fp,
        )
    if COMPARE_RE.search(original):
        concepts = _split_compare_concepts(original)
        if len(concepts) >= 2:
            return QueryAnalysis(
                original=original,
                normalized=normalized,
                intent="comparison",
                concepts=concepts,
                qualifiers=[],
                needs_synthesis=True,
                reason=f"Comparison across: {', '.join(concepts)}",
                fingerprint=fp,
            )
    concept, qualifiers = _definition_concept(normalized)
    concepts = [concept] if concept else []
    return QueryAnalysis(
        original=original,
        normalized=normalized,
        intent="definition" if concepts else "general",
        concepts=concepts,
        qualifiers=qualifiers,
        needs_synthesis=False,
        reason="Single-concept / definition intent",
        fingerprint=fp,
    )


def _scenario_concepts(q: str) -> list[str]:
    seeds = []
    mapping = [
        (r"notification", "notification service"),
        (r"retry|retries", "retries"),
        (r"idempoten", "idempotency"),
        (r"kafka", "Kafka"),
        (r"rabbit", "RabbitMQ"),
        (r"queue", "message queue"),
        (r"microservices?", "microservices"),
        (r"observab|metrics|tracing|logging", "observability"),
        (r"scal", "horizontal scaling"),
        (r"multi-?tenant", "multi-tenant"),
        (r"node\.?js", "Node.js"),
        (r"dead.?letter|dlq", "dead letter queue"),
        (r"rate.?limit", "rate limiting"),
        (r"failover|provider", "provider failover"),
        (r"delivery|tracking|status", "delivery status tracking"),
        (r"load.?balanc", "load balancing"),
        (r"cache|caching|redis", "caching"),
        (r"authenti", "authentication"),
        (r"authori", "authorization"),
    ]
    for pat, label in mapping:
        if re.search(pat, q, re.I):
            seeds.append(label)
    if not seeds:
        seeds = ["system design", "scalability", "API design"]
    seen = set()
    out = []
    for s in seeds:
        if s not in seen:
            seen.add(s)
            out.append(s)
    return out
