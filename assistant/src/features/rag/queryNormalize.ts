/**
 * Deterministic query / question normalization for retrieval.
 * No LLM rewriting.
 */

const STOP = new Set([
  "a",
  "an",
  "the",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "am",
  "do",
  "does",
  "did",
  "what",
  "whats",
  "why",
  "how",
  "when",
  "where",
  "which",
  "who",
  "whom",
  "whose",
  "in",
  "of",
  "to",
  "for",
  "and",
  "or",
  "with",
  "your",
  "you",
  "me",
  "i",
  "we",
  "they",
  "it",
  "its",
  "this",
  "that",
  "these",
  "those",
  "can",
  "could",
  "would",
  "should",
  "please",
  "tell",
  "about",
  "from",
  "into",
  "on",
  "at",
  "by",
  "as",
  "if",
  "than",
  "then",
  "so",
  "such",
  "some",
  "any",
  "also",
  "just",
  "like",
  "vs",
  "versus",
  "between",
  "difference",
  "differences",
  "differ",
  "work",
  "works",
  "working",
  "function",
  "functions",
  "method",
  "methods",
]);

/** Phrases stripped from the front (interview phrasing). */
const LEAD_PREFIXES = [
  /^what\s+are\s+/i,
  /^what\s+is\s+(?:a|an|the)\s+/i,
  /^what\s+is\s+/i,
  /^what'?s\s+(?:a|an|the)\s+/i,
  /^what'?s\s+/i,
  /^explain\s+(?:how\s+)?(?:a|an|the\s+)?/i,
  /^describe\s+(?:how\s+)?(?:a|an|the\s+)?/i,
  /^define\s+(?:a|an|the\s+)?/i,
  /^how\s+does\s+(?:a|an|the\s+)?/i,
  /^how\s+do\s+(?:a|an|the\s+)?/i,
  /^how\s+would\s+you\s+/i,
  /^can\s+you\s+(?:please\s+)?(?:explain|describe|define|tell)\s+/i,
  /^could\s+you\s+(?:please\s+)?(?:explain|describe|define|tell)\s+/i,
  /^please\s+(?:explain|describe|define)\s+/i,
  /^tell\s+me\s+(?:about\s+)?/i,
  /^do\s+you\s+know\s+(?:what\s+)?/i,
];

export function stripMarkdownNoise(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[_#]+/g, " ");
}

/**
 * Light morphological variants — keep original + conservative stems.
 * Never emit stems shorter than 4 chars (avoids mar⊂summarize, rol⊂controlled).
 */
export function morphVariants(token: string): string[] {
  const t = token.toLowerCase();
  const out = new Set<string>([t]);
  if (t.length < 4) return [...out];

  const add = (v: string) => {
    if (v.length >= 4 && v !== t) out.add(v);
  };

  if (t.endsWith("ies") && t.length > 5) add(`${t.slice(0, -3)}y`);
  if (t.endsWith("ing") && t.length > 6) {
    const base = t.slice(0, -3);
    add(base);
    add(`${base}e`); // debouncing → debounce
  }
  if (t.endsWith("ers") && t.length > 5) add(t.slice(0, -1));
  if (t.endsWith("es") && t.length > 5 && !t.endsWith("sses")) add(t.slice(0, -2));
  if (t.endsWith("s") && !t.endsWith("ss") && !t.endsWith("us") && t.length > 4) {
    add(t.slice(0, -1)); // closures → closure; mars → mar blocked
  }
  if (t.endsWith("ed") && t.length > 5) {
    add(t.slice(0, -2));
    add(t.slice(0, -1));
  }
  return [...out];
}

/** Distinctive content tokens (len≥5) that must appear in a hit question for high confidence. */
export function keyContentTokens(tokens: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tokens) {
    if (t.length < 5) continue;
    // Prefer the longest form only (skip aggressive stems already in token list)
    if (seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
}

export function questionTokenCoverage(tokens: string[], question: string): number {
  const originals = [...new Set(tokens.filter((t) => t.length >= 4))];
  if (!originals.length) return 0;
  const q = question.toLowerCase();
  let hit = 0;
  for (const t of originals) {
    if (morphVariants(t).some((v) => q.includes(v))) hit += 1;
  }
  return hit / originals.length;
}

export function tokenizeRaw(text: string): string[] {
  return stripMarkdownNoise(text)
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

/** Content tokens only (no stem expansion — stems applied at match time). */
export function tokenize(text: string): string[] {
  const raw = tokenizeRaw(text);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const tok of raw) {
    if (STOP.has(tok) || tok.length < 2 || seen.has(tok)) continue;
    seen.add(tok);
    out.push(tok);
  }
  return out;
}

/** Strip interview lead-ins; keep technical content. */
export function stripQuestionPrefixes(text: string): string {
  let s = stripMarkdownNoise(text).replace(/\s+/g, " ").trim();
  for (let i = 0; i < 4; i += 1) {
    let changed = false;
    for (const re of LEAD_PREFIXES) {
      const next = s.replace(re, "");
      if (next !== s) {
        s = next.trim();
        changed = true;
        break;
      }
    }
    if (!changed) break;
  }
  return s.replace(/[?.!,;:]+$/g, "").trim();
}

export function normalizeQuestion(q: string): string {
  return stripMarkdownNoise(q)
    .toLowerCase()
    .replace(/[?.!,;:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Canonical form for exact / near-exact matching after prefix strip. */
export function canonicalQuery(q: string): string {
  const stripped = stripQuestionPrefixes(q);
  const tokens = tokenize(stripped);
  return tokens.join(" ");
}

const INTENT_WORD =
  /^(what|why|how|when|where|which|who|whom|whose|explain|describe|define|compare|list|tell|discuss)\b/i;

/** Leading interrogative — keeps "What is React?" ≠ "Why React?" for short topics. */
export function questionIntent(q: string): string {
  const m = normalizeQuestion(q).match(INTENT_WORD);
  return m?.[1]?.toLowerCase() || "";
}

export function fingerprintQuestion(q: string): string {
  // Include conservative stems so "closure" ≈ "closures" for dedupe / alias
  const tokens = tokenize(stripQuestionPrefixes(q) || q);
  const expanded = new Set<string>();
  for (const t of tokens) {
    for (const v of morphVariants(t)) expanded.add(v);
  }
  let core = [...expanded].sort().join(" ").replace(/[^a-z0-9+#.\s-]/g, "");
  // Short content keys collide across intents without this (react/what vs react/why)
  if (tokens.length <= 2) {
    const intent = questionIntent(q);
    if (intent) core = `${intent} ${core}`.trim();
  }
  return core;
}

export interface NormalizedQuery {
  original: string;
  normalized: string;
  canonical: string;
  tokens: string[];
  contentKey: string;
}

export function normalizeQuery(q: string): NormalizedQuery {
  const original = q;
  const normalized = normalizeQuestion(q);
  const stripped = stripQuestionPrefixes(q);
  const tokens = tokenize(stripped.length ? stripped : q);
  const canonical = tokens.join(" ");
  return {
    original,
    normalized,
    canonical,
    tokens,
    contentKey: canonical,
  };
}

/** Text used for n-gram hash vectors — prefix-stripped so "What is X" ≈ "X". */
export function canonicalizeEmbedText(text: string): string {
  const stripped = stripQuestionPrefixes(text);
  return stripped || normalizeQuestion(text);
}
