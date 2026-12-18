from __future__ import annotations

import re
from dataclasses import dataclass, field

from app.core.normalize import (
    clean_transcript_text,
    fingerprint_question,
    normalize_query,
    normalize_speech_with_details,
)

COMPARE_RE = re.compile(
    r"\b(difference|differences|differ|vs\.?|versus|compare|comparison|between)\b",
    re.I,
)
TROUBLE_RE = re.compile(
    r"\b("
    r"troubleshoot|investigate|diagnos|"
    r"stuck|pending state|what could be wrong|what should i check|"
    r"is slow|despite having|blocking the event loop|"
    r"rendering repeatedly|returns 401|my .+ is\b|"
    r"how would you investigate"
    r")\b",
    re.I,
)
SCENARIO_RE = re.compile(
    r"\b("
    r"how would you (?:design|implement|architect|build)|"
    r"^design\b|architect|scalable|multi-tenant|notification|"
    r"10,?000 users|distributed|high[- ]availability|fault[- ]tolerant|"
    r"one million|globally distributed|multi-region|zero data loss|"
    r"walkthrough|internal architecture"
    r")\b",
    re.I,
)
_RELATIONAL_FOLLOWUP = re.compile(
    r"\?\s*(?:(?:and|also)\s+)?(?:do|does|can|could|will|would|how\s+do|how\s+does)\s+"
    r"(?:they|these|those|it|this)\s+(?:connect|relate|interact|work\s+together)\b",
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
    r")\s+(?:(?:a|an|the)\s+)?",
    re.I,
)

_TRAILING_FILLER = re.compile(
    r"\b(work|works|working|mean|means|exactly|basically|actually|really)\s*$",
    re.I,
)

_QUALIFIER_PATS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\bnext\.?js\b|\bnextjs\b", re.I), "Next.js"),
    (re.compile(r"\bnode\.?js\b|\bnodejs\b", re.I), "Node.js"),
    (re.compile(r"\bexpress\.?js\b|\bexpressjs\b", re.I), "Express.js"),
    (re.compile(r"\bjava\s*script\b", re.I), "JavaScript"),
    (re.compile(r"\btype\s*script\b", re.I), "TypeScript"),
    (re.compile(r"\breact(?:\.?js)?\b|\breactjs\b", re.I), "React"),
    (re.compile(r"\bpython\b", re.I), "Python"),
    (re.compile(r"\bnest\.?js\b|\bnestjs\b", re.I), "NestJS"),
    (re.compile(r"\bkubernetes\b|\bk8s\b", re.I), "Kubernetes"),
    (re.compile(r"\bmongo(?:db)?\b", re.I), "MongoDB"),
    (re.compile(r"\bpostgres(?:ql)?\b", re.I), "PostgreSQL"),
    (re.compile(r"\bsql\b", re.I), "SQL"),
]

_CONCEPT_CORE = re.compile(
    r"\b("
    r"event\s+loop|call\s+stack|hooks?|closure|hoisting|promises?|"
    r"temporal\s+dead\s+zone|middleware|dependency\s+injection|"
    r"authentication|authorization|jwt|pod|scheduling|cluster|"
    r"worker\s+threads?|dead\s+letter|rate\s+limit(?:ing)?|"
    r"load\s+balanc(?:er|ing)?|components?|libuv|indexes?|"
    r"component\s+state|props\s+vs\s+state|"
    r"server\s+actions?|server\s+components?|client\s+components?|"
    r"app\s+router|pages\s+router|route\s+handlers?|"
    r"ssr|ssg|isr|csr|server[\s-]+side\s+rendering|static\s+(?:site\s+)?generation|"
    r"hydration|partial\s+prerendering|caching|routing|metadata|"
    r"guards?|pipes?|interceptors?|decorators?|modules?|providers?|controllers?|"
    r"exception\s+filters?|streams?|buffers?|child\s+process"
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
    normalized_transcript: str = ""
    matched_aliases: list[str] = field(default_factory=list)


def _dedupe_keep(items: list[str]) -> list[str]:
    seen = set()
    out = []
    for c in items:
        if c not in seen:
            seen.add(c)
            out.append(c)
    return out


def _split_compare_concepts(q: str) -> tuple[list[str], list[str]]:
    quals: list[str] = []
    m = re.search(r"between\s+(.+?)(?:\s+in\s+|\?|$)", q, re.I)
    chunk = m.group(1) if m else q
    # Trailing "in React" etc. on whole chunk
    in_m = re.search(
        r"\s+in\s+(next\.?js|nextjs|react(?:\.?js)?|node\.?js|nodejs|express\.?js|"
        r"java\s*script|js|type\s*script|nest\.?js|nestjs|python|kubernetes|k8s|"
        r"mongo(?:db)?|postgres(?:ql)?|sql)\s*$",
        chunk,
        re.I,
    )
    if in_m:
        raw = in_m.group(1)
        if raw.strip().lower() == "js":
            quals.append("JavaScript")
        else:
            for pat, label in _QUALIFIER_PATS:
                if pat.search(raw):
                    quals.append(label)
                    break
        chunk = chunk[: in_m.start()]

    # Strip lead words only — keep vs/versus for the split below
    chunk = re.sub(
        r"\b(difference|differences|differ|compare|comparison|what is|explain|describe|define|the|a|an)\b",
        " ",
        chunk,
        flags=re.I,
    )
    parts = re.split(r"\band\b|,|/|\bvs\.?\b|\bversus\b", chunk, flags=re.I)
    out = []
    for p in parts:
        t = re.sub(r"\s+", " ", p).strip(" .?")
        t = re.sub(r":\s*.*$", "", t).strip()
        t = re.sub(
            r"\b(when should i use each|including their.*|and use cases?)\b",
            "",
            t,
            flags=re.I,
        ).strip(" .?")
        # Normalize "stateful" / "stateless" alone when "components" nearby in q
        if t.lower() in ("stateful", "stateless") and re.search(r"component", q, re.I):
            t = f"{t} components"
        if t.lower() == "stateless components" or t.lower() == "stateful components":
            pass
        elif t.lower() in ("stateless components in react",):
            t = "stateless components"
        if len(t) >= 2:
            out.append(t)
    return _dedupe_keep(out), quals


def _extract_qualifiers(text: str) -> tuple[str, list[str]]:
    qualifiers: list[str] = []
    in_m = re.search(
        r"\s+in\s+(next\.?js|nextjs|node\.?js|nodejs|express\.?js|expressjs|"
        r"java\s*script|js|type\s*script|react(?:\.?js)?|reactjs|python|"
        r"nest\.?js|nestjs|kubernetes|k8s|mongo(?:db)?|postgres(?:ql)?|sql)\s*$",
        text,
        re.I,
    )
    if in_m:
        raw = in_m.group(1)
        if raw.strip().lower() == "js":
            qualifiers.append("JavaScript")
        else:
            for pat, label in _QUALIFIER_PATS:
                if pat.fullmatch(raw.strip()) or pat.search(raw):
                    qualifiers.append(label)
                    break
            else:
                qualifiers.append(raw.strip())
        text = (text[: in_m.start()] + text[in_m.end() :]).strip()

    remainder = text
    for pat, label in _QUALIFIER_PATS:
        if label == "SQL":
            continue  # never peel bare SQL from concept subject
        if not pat.search(remainder):
            continue
        trial = pat.sub(" ", remainder)
        trial = re.sub(r"\s+", " ", trial).strip(" .?")
        if trial and _CONCEPT_CORE.search(trial):
            if label not in qualifiers:
                qualifiers.append(label)
            remainder = trial
    remainder = re.sub(r"\s+", " ", remainder).strip(" .?")
    # If the entire remaining subject is a bare technology (e.g. "What is Next.js?"),
    # keep it as the primary concept AND record its technology qualifier.
    for pat, label in _QUALIFIER_PATS:
        if label == "SQL":
            continue
        if pat.fullmatch(remainder) and label not in qualifiers:
            qualifiers.append(label)
    return remainder, qualifiers


def _definition_concept(normalized: str) -> tuple[str, list[str]]:
    concept = _LEAD_STRIP.sub("", normalized).strip(" ?.")
    concept = re.sub(r"^(does|do|is|are|the|a|an)\s+", "", concept).strip()
    concept, qualifiers = _extract_qualifiers(concept)
    # "X and how it works" / "role of X" → keep X as primary concept
    concept = re.sub(r"\band\s+how\s+it\b.*$", "", concept, flags=re.I)
    concept = re.sub(r"\b(?:the\s+)?role\s+of\s+", "", concept, flags=re.I)
    concept = re.sub(
        r"\bsynchronous and asynchronous\b|\bsync and async\b",
        "",
        concept,
        flags=re.I,
    )
    concept = _TRAILING_FILLER.sub("", concept).strip(" ?.")
    concept = re.sub(r"\s+", " ", concept).strip()
    return concept, qualifiers


def _trouble_concepts(q: str) -> list[str]:
    seeds = []
    mapping = [
        (r"event\s+loop|blocking", "event loop"),
        (r"index(?:es)?|sql|query\s+is\s+slow|despite having", "sql query optimization"),
        (r"jwt|401|token", "jwt authentication"),
        (r"react|re-?render|rendering repeatedly", "react rendering"),
        (r"kubernetes|pod|pending", "kubernetes pod"),
        (r"concurrent requests|node\.?js.*concurrent", "node.js concurrency"),
    ]
    for pat, label in mapping:
        if re.search(pat, q, re.I):
            seeds.append(label)
    return _dedupe_keep(seeds) or ["troubleshooting"]


def analyze_query(question: str) -> QueryAnalysis:
    speech = normalize_speech_with_details(question)
    original = speech.original
    normalized_transcript = speech.normalized
    normalized = normalize_query(normalized_transcript)
    fp = fingerprint_question(normalized_transcript)
    matched_aliases = list(speech.matched_aliases)

    def _make(
        *,
        intent: str,
        concepts: list[str],
        qualifiers: list[str],
        needs_synthesis: bool,
        reason: str,
    ) -> QueryAnalysis:
        return QueryAnalysis(
            original=original,
            normalized=normalized,
            normalized_transcript=normalized_transcript,
            matched_aliases=matched_aliases,
            intent=intent,
            concepts=concepts,
            qualifiers=qualifiers,
            needs_synthesis=needs_synthesis,
            reason=reason,
            fingerprint=fp,
        )

    if TROUBLE_RE.search(normalized_transcript):
        concepts = _trouble_concepts(normalized_transcript)
        _, quals = _extract_qualifiers(normalized)
        return _make(
            intent="troubleshooting",
            concepts=concepts,
            qualifiers=quals,
            needs_synthesis=True,
            reason="Troubleshooting — require aligned diagnostic evidence",
        )

    if COMPARE_RE.search(normalized_transcript):
        concepts, quals = _split_compare_concepts(normalized_transcript)
        # Also peel qualifiers from full normalized string
        _, more = _extract_qualifiers(normalized)
        for q in more:
            if q not in quals:
                quals.append(q)
        # If every compared side is a known technology (e.g. Next.js vs React), record both qualifiers
        if concepts:
            side_quals: list[str] = []
            for c in concepts:
                matched_label = next(
                    (label for pat, label in _QUALIFIER_PATS if pat.fullmatch(c.strip())),
                    None,
                )
                if matched_label is None:
                    side_quals = []
                    break
                if matched_label not in side_quals:
                    side_quals.append(matched_label)
            for sq in side_quals:
                if sq not in quals:
                    quals.append(sq)
        if len(concepts) >= 2:
            return _make(
                intent="comparison",
                concepts=concepts,
                qualifiers=quals,
                needs_synthesis=True,
                reason=f"Comparison across: {', '.join(concepts)}",
            )

    if SCENARIO_RE.search(normalized_transcript):
        concepts = _scenario_concepts(normalized_transcript)
        _, quals = _extract_qualifiers(normalized)
        return _make(
            intent="scenario",
            concepts=concepts,
            qualifiers=quals,
            needs_synthesis=True,
            reason="Scenario / design question — multi-evidence retrieval",
        )

    followup = _RELATIONAL_FOLLOWUP.search(normalized_transcript)
    if followup:
        primary_question = normalize_query(normalized_transcript[: followup.start() + 1])
        concept, qualifiers = _definition_concept(primary_question)
        if concept:
            return _make(
                intent="definition_followup",
                concepts=[concept],
                qualifiers=qualifiers,
                needs_synthesis=True,
                reason="Definition with relational follow-up — synthesize answer",
            )

    # Multi-sentence self-correction (e.g. "What are API routes in the next? What are API routes in Next.js?"):
    # use the final complete question when it is a standalone ask.
    parts = [p.strip() for p in re.split(r"(?<=[?.!])\s+", normalized_transcript) if p.strip()]
    target_norm = normalized
    if (
        len(parts) >= 2
        and len(parts[-1].split()) >= 3
        and re.match(
            r"^(?:what|why|how|when|where|which|who|explain|describe|define|compare|can|could|would|should|is|are|do|does)\b",
            parts[-1],
            re.I,
        )
    ):
        target_norm = normalize_query(parts[-1])
        fp = fingerprint_question(parts[-1])

    concept, qualifiers = _definition_concept(target_norm)
    # Tighten well-known subjects so FTS/concept cover hit the right rows
    low = normalized
    if re.search(r"temporal\s+dead\s+zone|\btdz\b", low):
        concept = "temporal dead zone"
    elif re.search(r"\bindexes?\b", low) and re.search(
        r"database|query|performance|improve", low
    ):
        concept = "database indexes"
        if "SQL" not in qualifiers and re.search(r"\bsql\b", low):
            qualifiers.append("SQL")
    elif re.search(r"component state|manage.*state|props vs state", low):
        concept = "component state"
        if "React" not in qualifiers and re.search(r"\breact\b", low):
            qualifiers.append("React")
    elif re.search(r"concurrent requests", low):
        concept = "node.js concurrency"
        if "Node.js" not in qualifiers:
            qualifiers.append("Node.js")
    elif re.search(r"\bjwt\b", low) and re.search(
        r"authentication|login|authorization|secure", low
    ):
        concept = "jwt authentication"
    elif re.search(r"execute|synchronous|asynchronous", low) and re.search(
        r"javascript|js\b", low
    ):
        # Keep "execute" token for analyzer regressions / FTS
        concept = "javascript execute code"
        if "JavaScript" not in qualifiers:
            qualifiers.append("JavaScript")
    concepts = [concept] if concept else []
    return _make(
        intent="definition" if concepts else "general",
        concepts=concepts,
        qualifiers=qualifiers,
        needs_synthesis=False,
        reason="Single-concept / definition intent",
    )


def _scenario_concepts(q: str) -> list[str]:
    seeds = []
    mapping = [
        (r"notification", "notification service"),
        (r"retry|retries", "retries"),
        (r"delivery", "delivery tracking"),
        (r"idempoten", "idempotency"),
        (r"kafka", "Kafka"),
        (r"rabbit", "RabbitMQ"),
        (r"queue", "message queue"),
        (r"distributed\s+tracing|tracing\s+across", "distributed tracing"),
        (r"\bobservab", "observability"),
        (r"multi-?tenant", "multi-tenant"),
        (r"multi-?region|failover|zero data loss", "multi-region failover"),
        (r"payment|transactions?\s+per\s+second|one million", "payment processing"),
        (r"dead.?letter|dlq", "dead letter queue"),
        (r"rate.?limit", "rate limiting"),
        (r"load.?balanc", "load balancing"),
        (r"cache|caching|redis", "caching"),
        (r"kubernetes|pod\s+schedul|scheduler\s+implementation", "kubernetes scheduling"),
        (r"garbage\s*collect|v8", "garbage collection"),
        (r"microservices?", "microservices"),
    ]
    for pat, label in mapping:
        if re.search(pat, q, re.I):
            seeds.append(label)
    if not seeds:
        # Derive from question text — never inject universal "scalability" seeds
        concept, _ = _definition_concept(normalize_query(q))
        seeds = [concept] if concept else ["system design"]
    return _dedupe_keep(seeds)
