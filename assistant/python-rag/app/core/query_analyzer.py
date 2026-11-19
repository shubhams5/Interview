from __future__ import annotations

import re
from dataclasses import dataclass, field


COMPARE_RE = re.compile(
    r"\b(difference|differences|differ|vs\.?|versus|compare|comparison|between)\b",
    re.I,
)
SCENARIO_RE = re.compile(
    r"\b(how would you|design|architect|scalable|multi-tenant|notification|"
    r"10,?000 users|distributed|high[- ]availability|fault[- ]tolerant)\b",
    re.I,
)


@dataclass
class QueryAnalysis:
    original: str
    normalized: str
    intent: str
    concepts: list[str] = field(default_factory=list)
    needs_synthesis: bool = False
    reason: str = ""


def normalize_query(q: str) -> str:
    s = q.strip().lower()
    s = re.sub(r"\s+", " ", s)
    return s


def _split_compare_concepts(q: str) -> list[str]:
    m = re.search(r"between\s+(.+?)(?:\s+in\s+|\?|$)", q, re.I)
    chunk = m.group(1) if m else q
    chunk = re.sub(r"\b(difference|differences|differ|vs\.?|versus|compare|comparison|what is|the|a|an)\b", " ", chunk, flags=re.I)
    parts = re.split(r"\band\b|,|/|\bvs\.?\b|\bversus\b", chunk, flags=re.I)
    out = []
    for p in parts:
        t = re.sub(r"\s+", " ", p).strip(" .?")
        if len(t) >= 2:
            out.append(t)
    # dedupe preserve order
    seen = set()
    uniq = []
    for c in out:
        if c not in seen:
            seen.add(c)
            uniq.append(c)
    return uniq


def analyze_query(question: str) -> QueryAnalysis:
    original = question.strip()
    normalized = normalize_query(original)
    if SCENARIO_RE.search(original):
        concepts = _scenario_concepts(original)
        return QueryAnalysis(
            original=original,
            normalized=normalized,
            intent="scenario",
            concepts=concepts,
            needs_synthesis=True,
            reason="Scenario / design question — multi-evidence retrieval",
        )
    if COMPARE_RE.search(original):
        concepts = _split_compare_concepts(original)
        if len(concepts) >= 2:
            return QueryAnalysis(
                original=original,
                normalized=normalized,
                intent="comparison",
                concepts=concepts,
                needs_synthesis=True,
                reason=f"Comparison across: {', '.join(concepts)}",
            )
    # single definition-ish
    concept = re.sub(
        r"^(what|why|how|explain|describe|define)\s+(is|are|a|an|the)?\s*",
        "",
        normalized,
        flags=re.I,
    )
    concept = concept.strip(" ?.")
    concepts = [concept] if concept else []
    return QueryAnalysis(
        original=original,
        normalized=normalized,
        intent="definition" if concepts else "general",
        concepts=concepts,
        needs_synthesis=False,
        reason="Single-concept / definition intent",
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
    # dedupe preserve order
    seen = set()
    out = []
    for s in seeds:
        if s not in seen:
            seen.add(s)
            out.append(s)
    return out
