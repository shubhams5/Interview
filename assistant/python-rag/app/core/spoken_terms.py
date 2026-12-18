"""Table-driven spoken technology name normalization."""

from __future__ import annotations

import re

# Stopwords that must never act as identifier halves for spoken punctuation ("dot", "dash", "underscore")
_PUNCT_STOPWORDS = frozenset(
    {
        "a",
        "an",
        "the",
        "is",
        "are",
        "was",
        "were",
        "be",
        "been",
        "of",
        "to",
        "and",
        "or",
        "in",
        "for",
        "on",
        "at",
        "by",
        "with",
        "from",
        "into",
        "as",
        "that",
        "this",
        "it",
        "its",
        "we",
        "you",
        "i",
        "they",
        "he",
        "she",
        "my",
        "your",
        "our",
        "make",
        "made",
        "quick",
        "big",
        "small",
        "what",
        "how",
        "why",
        "when",
        "where",
        "which",
        "who",
    }
)

# Unambiguous spoken-to-canonical technology rules (most specific first).
# Whole-word boundaries keep ordinary English ("next step", "note", "know", "dot",
# "react to load", "express an idea") untouched.
TECH_SPOKEN_RULES: list[tuple[re.Pattern[str], str]] = [
    # Dotted JS / framework names
    (re.compile(r"\bnext\s+(?:dot\s+)?(?:j\.?\s*s\.?|j's|js)(?!\w)", re.I), "Next.js"),
    (re.compile(r"\bnext\.js(?!\w)|\bnextjs\b", re.I), "Next.js"),
    (re.compile(r"\bnode\s+(?:dot\s+)?(?:j\.?\s*s\.?|j's|js)(?!\w)", re.I), "Node.js"),
    (re.compile(r"\bnode\.js(?!\w)|\bnodejs\b", re.I), "Node.js"),
    (re.compile(r"\bexpress\s+(?:dot\s+)?(?:j\.?\s*s\.?|j's|js)(?!\w)", re.I), "Express.js"),
    (re.compile(r"\bexpress\.js(?!\w)|\bexpressjs\b", re.I), "Express.js"),
    (re.compile(r"\bnest\s+(?:dot\s+)?(?:j\.?\s*s\.?|j's|js)(?!\w)", re.I), "NestJS"),
    (re.compile(r"\bnest\.js(?!\w)|\bnestjs\b", re.I), "NestJS"),
    (re.compile(r"\breact\s+dot\s+memo\b|\breact\.memo\b", re.I), "React.memo"),
    (re.compile(r"\breact\s+dot\s+lazy\b|\breact\.lazy\b", re.I), "React.lazy"),
    (re.compile(r"\breact\s+(?:dot\s+)?(?:j\.?\s*s\.?|j's|js)(?!\w)", re.I), "React"),
    (re.compile(r"\breact\.js(?!\w)|\breactjs\b", re.I), "React"),
    (re.compile(r"\bvue\s+(?:dot\s+)?(?:j\.?\s*s\.?|j's|js)(?!\w)", re.I), "Vue.js"),
    (re.compile(r"\bvue\.js(?!\w)|\bvuejs\b", re.I), "Vue.js"),
    (re.compile(r"\bnuxt\s+(?:dot\s+)?(?:j\.?\s*s\.?|j's|js)(?!\w)", re.I), "Nuxt.js"),
    (re.compile(r"\bnuxt\.js(?!\w)|\bnuxtjs\b", re.I), "Nuxt.js"),
    # Common Next.js App/Page Router APIs & STT slips
    (re.compile(r"\bgenerate\s+static\s+(?:perms|params)\b|\bgeneratestaticparams\b", re.I), "generateStaticParams"),
    (re.compile(r"\bget\s+static\s+props\b|\bgetstaticprops\b", re.I), "getStaticProps"),
    (re.compile(r"\bget\s+static\s+paths\b|\bgetstaticpaths\b", re.I), "getStaticPaths"),
    (re.compile(r"\bget\s+server\s+side\s+props\b|\bgetserversideprops\b", re.I), "getServerSideProps"),
    (re.compile(r"\bapp\s+router\b", re.I), "App Router"),
    (re.compile(r"\bpages?\s+router\b", re.I), "Page Router"),
    # Languages, databases, runtimes, platforms, protocols
    (re.compile(r"\btype\s*[-]?\s*script\b", re.I), "TypeScript"),
    (re.compile(r"\bjava\s*[-]?\s*script\b", re.I), "JavaScript"),
    (re.compile(r"\bmongo\s*d\s*b\b|\bmongodb\b", re.I), "MongoDB"),
    (re.compile(r"\bpost[\s-]*gress?\s*q\s*l\b|\bpostgresql\b|\bpost[\s-]*gress?\b", re.I), "PostgreSQL"),
    (re.compile(r"\bmy\s*sequel\b|\bmy\s*s\s*q\s*l\b|\bmysql\b", re.I), "MySQL"),
    (re.compile(r"\bk\s*(?:eight|8)\s*s\b|\bk8s\b|\bkubernetes\b", re.I), "Kubernetes"),
    (re.compile(r"\bdocker\b", re.I), "Docker"),
    (re.compile(r"\bredis\b", re.I), "Redis"),
    (re.compile(r"\bo\s*auth\b|\boauth\b", re.I), "OAuth"),
    (re.compile(r"\bgraph\s*q\s*l\b|\bgraphql\b", re.I), "GraphQL"),
    (re.compile(r"\bg\s*r\s*p\s*c\b|\bgrpc\b", re.I), "gRPC"),
    (re.compile(r"\bweb\s*sockets?\b", re.I), "WebSocket"),
    (re.compile(r"\brest\s+a\s*p\s*i\b|\brestful\b", re.I), "REST API"),
    (re.compile(r"\ba\s+w\s+s\b|\baws\b", re.I), "AWS"),
    (re.compile(r"\bno\s*s\s*q\s*l\b|\bnosql\b", re.I), "NoSQL"),
    (re.compile(r"\bs\s*q\s*lite\b|\bsqlite\b", re.I), "SQLite"),
    (re.compile(r"\bfast\s*a\s*p\s*i\b|\bfastapi\b", re.I), "FastAPI"),
    (re.compile(r"\bweb\s*assembly\b", re.I), "WebAssembly"),
    (re.compile(r"\bprocess\s+dot\s+next\s*tick\b|\bprocess\.nexttick\b", re.I), "process.nextTick"),
    (re.compile(r"\bnext\s+tick\b|\bnexttick\b", re.I), "nextTick"),
    (re.compile(r"\bset\s+immediate\b|\bsetimmediate\b", re.I), "setImmediate"),
    (re.compile(r"\bc\s+plus\s+plus\b", re.I), "C++"),
    (re.compile(r"\bc\s+sharp\b", re.I), "C#"),
    (re.compile(r"\basp\s+dot\s+net\b|\basp\.net\b", re.I), "ASP.NET"),
    (re.compile(r"\bdot\s+net\b|\bdotnet\b", re.I), ".NET"),
    (re.compile(r"\basync\s+slash\s+await\b", re.I), "async/await"),
    (re.compile(r"\bc\s*i\s*(?:slash|/|-)?\s*c\s*d\b", re.I), "CI/CD"),
    (re.compile(r"\bend\s+(?:dash|hyphen)\s+to\s+(?:dash|hyphen)\s+end\b", re.I), "end-to-end"),
    # Spaced single-letter acronyms
    (re.compile(r"\bs\s+s\s+r\b", re.I), "SSR"),
    (re.compile(r"\bs\s+s\s+g\b", re.I), "SSG"),
    (re.compile(r"\bi\s+s\s+r\b", re.I), "ISR"),
    (re.compile(r"\bc\s+s\s+r\b", re.I), "CSR"),
    (re.compile(r"\bj\s+w\s+t\b", re.I), "JWT"),
    (re.compile(r"\ba\s+p\s+i\b", re.I), "API"),
    (re.compile(r"\bs\s+q\s+l\b", re.I), "SQL"),
    (re.compile(r"\bh\s+t\s+t\s+p\s+s\b", re.I), "HTTPS"),
    (re.compile(r"\bh\s+t\s+t\s+p\b", re.I), "HTTP"),
    (re.compile(r"\bc\s+s\s+s\b", re.I), "CSS"),
    (re.compile(r"\bh\s+t\s+m\s+l\b", re.I), "HTML"),
    (re.compile(r"\bj\s+s\s+o\s+n\b", re.I), "JSON"),
    (re.compile(r"\bt\s+d\s+z\b", re.I), "TDZ"),
    (re.compile(r"\bc\s+o\s+r\s+s\b", re.I), "CORS"),
    (re.compile(r"\bo\s+r\s+m\b", re.I), "ORM"),
    (re.compile(r"\bs\s+e\s+o\b", re.I), "SEO"),
    (re.compile(r"\bd\s+o\s+m\b", re.I), "DOM"),
]

# Ambiguous sound-alikes separated from TECH_SPOKEN_RULES because converting
# "no js" unconditionally corrupts valid English ("there is no js bundle", "no, js works").
# Require an adjacent technical question word or Node/runtime context.
_NO_JS_CORE = r"no\s+(?:dot\s+)?(?:j\.?\s*s\.?|j's|js)(?!\w)"
_TECH_Q_BEFORE = r"(?:what\s+is|explain|describe|define|compare|how\s+does|why\s+use|versus|vs\.?)"
_TECH_CTX_AFTER = (
    r"(?:event\s+loop|runtime|server|backend|api|streams?|cluster|worker|async|"
    r"concurrency|libuv|npm|express|nest|framework|modules?|vs\.?|versus)"
)
AMBIGUOUS_TECH_SPOKEN_RULES: list[tuple[re.Pattern[str], str]] = [
    (
        re.compile(rf"\b({_TECH_Q_BEFORE}\s+)({_NO_JS_CORE})", re.I),
        "Node.js",
    ),
    (
        re.compile(rf"()({_NO_JS_CORE})(?=\s+{_TECH_CTX_AFTER}\b)", re.I),
        "Node.js",
    ),
]

_DOT_FILE_EXT_RE = re.compile(
    r"\b([a-zA-Z][a-zA-Z0-9_-]*)\s+dot\s+(tsx|jsx|ts|js|json|py|sql|css|html|md|yaml|yml)\b",
    re.I,
)
_NEXT_SLASH_MOD_RE = re.compile(
    r"\bnext\s+slash\s+(image|font|link|dynamic|navigation|headers|server|cache|router)\b",
    re.I,
)
_DASH_COMPOUND_RE = re.compile(
    r"\b(server|client|code|non|single|multi|zero|end|not|global|kebab|re|rate|load|high|fault|read|write)"
    r"\s+(?:dash|hyphen)\s+"
    r"(side|split|splitting|blocking|spa|tenant|region|downtime|to|found|error|case|render|rendering|limit|limiting|balanc(?:er|ing)|availability|tolerant|only|through)\b",
    re.I,
)
_UNDERSCORE_RE = re.compile(r"\b([a-zA-Z0-9]+)\s+underscore\s+([a-zA-Z0-9]+)\b", re.I)


def apply_spoken_term_rules(text: str) -> tuple[str, list[str]]:
    """Apply unambiguous, contextual-ambiguous, and spoken-punctuation rules."""
    s = re.sub(r"\s+", " ", text or "").strip()
    if not s:
        return "", []

    matched: list[str] = []
    seen_matches: set[str] = set()

    def _record(raw: str, repl: str) -> None:
        if raw.lower() == repl.lower():
            return
        entry = f"{raw} -> {repl}"
        if entry not in seen_matches:
            seen_matches.add(entry)
            matched.append(entry)

    for pat, canon in TECH_SPOKEN_RULES:
        def _repl(m: re.Match[str], _canon: str = canon) -> str:
            _record(m.group(0), _canon)
            return _canon

        s = pat.sub(_repl, s)

    for pat, canon in AMBIGUOUS_TECH_SPOKEN_RULES:
        def _amb_repl(m: re.Match[str], _canon: str = canon) -> str:
            _record(m.group(2), _canon)
            return f"{m.group(1)}{_canon}"

        s = pat.sub(_amb_repl, s)

    def _slash_repl(m: re.Match[str]) -> str:
        repl = f"next/{m.group(1).lower()}"
        _record(m.group(0), repl)
        return repl

    s = _NEXT_SLASH_MOD_RE.sub(_slash_repl, s)

    def _dot_ext_repl(m: re.Match[str]) -> str:
        left, ext = m.group(1), m.group(2).lower()
        if left.lower() in _PUNCT_STOPWORDS:
            return m.group(0)
        repl = f"{left}.{ext}"
        _record(m.group(0), repl)
        return repl

    s = _DOT_FILE_EXT_RE.sub(_dot_ext_repl, s)

    def _dash_repl(m: re.Match[str]) -> str:
        repl = f"{m.group(1).lower()}-{m.group(2).lower()}"
        _record(m.group(0), repl)
        return repl

    s = _DASH_COMPOUND_RE.sub(_dash_repl, s)

    for _ in range(5):
        changed = False

        def _under_repl(m: re.Match[str]) -> str:
            nonlocal changed
            left, right = m.group(1), m.group(2)
            if left.lower() in _PUNCT_STOPWORDS or right.lower() in _PUNCT_STOPWORDS:
                return m.group(0)
            changed = True
            repl = f"{left}_{right}"
            _record(m.group(0), repl)
            return repl

        s = _UNDERSCORE_RE.sub(_under_repl, s)
        if not changed:
            break

    s = re.sub(r"\s+", " ", s).strip()
    return s, matched


# Query-side expansion for well-known technical abbreviations <-> long forms.
ABBREVIATION_EXPANSIONS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\bserver[\s-]+side\s+rendering\b", re.I), "SSR"),
    (re.compile(r"\bstatic\s+site\s+generation\b", re.I), "SSG"),
    (re.compile(r"\bclient[\s-]+side\s+rendering\b", re.I), "CSR"),
    (re.compile(r"\bincremental\s+static\s+regeneration\b", re.I), "ISR"),
    (re.compile(r"\bjson\s+web\s+tokens?\b", re.I), "JWT"),
    (re.compile(r"\bcross[\s-]+origin\s+resource\s+sharing\b", re.I), "CORS"),
    (
        re.compile(
            r"\bcontinuous\s+integration(?:\s+(?:and|/|&)\s+continuous\s+(?:delivery|deployment))?\b",
            re.I,
        ),
        "CI/CD",
    ),
    (re.compile(r"\bobject[\s-]+relational\s+mapping\b", re.I), "ORM"),
    (re.compile(r"\bsingle[\s-]+page\s+applications?\b", re.I), "SPA"),
    (re.compile(r"\btemporal\s+dead\s+zone\b", re.I), "TDZ"),
    (re.compile(r"\bdocument\s+object\s+model\b", re.I), "DOM"),
    (re.compile(r"\bsearch\s+engine\s+optimization\b", re.I), "SEO"),
]


def expand_query_abbreviations(text: str) -> str:
    """Replace spelled-out technical phrases with canonical abbreviations for retrieval."""
    s = re.sub(r"\s+", " ", text or "").strip()
    for pat, abbr in ABBREVIATION_EXPANSIONS:
        s = pat.sub(abbr, s)
    return s


def abbreviation_variants(text: str) -> list[str]:
    """Return [original] plus abbreviation-expanded variant when different."""
    base = re.sub(r"\s+", " ", text or "").strip()
    if not base:
        return []
    expanded = expand_query_abbreviations(base)
    if expanded.lower() != base.lower():
        return [base, expanded]
    return [base]
