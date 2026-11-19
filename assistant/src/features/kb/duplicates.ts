/**
 * Exact / near-duplicate detection for KB import + cleanup.
 * Conservative: uncertain pairs → review, never auto-merge.
 */

import { fingerprintQuestion, normalizeQuestion } from "./normalize";
import {
  questionIntent,
  stripQuestionPrefixes,
  tokenize,
} from "../rag/queryNormalize";
import { canonicalizeTopic } from "./topicNormalize";
import type { KbRecord, KbSource } from "./types";

export type DuplicateKind = "exact" | "near" | "related" | "none";

export interface DuplicateMatch {
  kind: DuplicateKind;
  existing: KbRecord;
  incoming: KbRecord;
  reason: string;
}

export interface DuplicateGroup {
  fingerprint: string;
  records: KbRecord[];
  kind: DuplicateKind;
}

function tokenSet(q: string): Set<string> {
  const raw = normalizeQuestion(q)
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2);
  const out = new Set<string>(raw);
  const fp = fingerprintQuestion(q);
  if (fp) for (const t of fp.split(/\s+/)) if (t.length > 2) out.add(t);
  return out;
}

/** Conservative singularize for dupe keys (avoid bad -es stems like closur). */
function canonicalToken(t: string): string {
  const s = t.toLowerCase();
  if (s.endsWith("ies") && s.length > 5) return `${s.slice(0, -3)}y`;
  if (s.endsWith("s") && !s.endsWith("ss") && !s.endsWith("us") && s.length > 4) {
    return s.slice(0, -1);
  }
  return s;
}

/** Topic words only (no interrogative) — for near-dup of Explain vs What. */
function contentStemCore(q: string): string {
  const tokens = tokenize(stripQuestionPrefixes(q) || q);
  return tokens.map(canonicalToken).filter(Boolean).sort().join(" ");
}

/** Compact morph-aware content key after prefix strip. */
function contentStemKey(q: string): string {
  const core = contentStemCore(q);
  const tokens = tokenize(stripQuestionPrefixes(q) || q);
  // Preserve intent for short keys so What≠Why on same topic word
  if (tokens.length <= 2) {
    const intent = questionIntent(q);
    if (intent) return `${intent} ${core}`.trim();
  }
  return core;
}

/** Content fingerprint overlap (ignores lead-in phrasing). */
function fingerprintOverlap(a: string, b: string): number {
  const ka = contentStemKey(a);
  const kb = contentStemKey(b);
  if (ka && kb && ka === kb) return 1;
  const sa = new Set(ka.split(/\s+/).filter(Boolean));
  const sb = new Set(kb.split(/\s+/).filter(Boolean));
  return jaccard(sa, sb);
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size && !b.size) return 1;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter += 1;
  const union = a.size + b.size - inter;
  return union ? inter / union : 0;
}

/** Distinct follow-up patterns that must stay separate. */
function looksDistinctIntent(a: string, b: string): boolean {
  const markers = [
    /\buses?\b/i,
    /\badvantage/i,
    /\bdisadvantage/i,
    /\bhow\b.*\bhelp\b/i,
    /\bimplement\b/i,
    /\bvs\.?\b/i,
    /\bdifference\b/i,
    /\bexample\b/i,
    /\bprivacy\b/i,
    /\blexical scope\b/i,
  ];
  const am = markers.filter((re) => re.test(a)).map(String);
  const bm = markers.filter((re) => re.test(b)).map(String);
  if (!am.length && !bm.length) return false;
  if (am.join() !== bm.join()) return true;
  return false;
}

export function classifyDuplicate(existing: KbRecord, incoming: KbRecord): DuplicateMatch {
  const fpA = fingerprintQuestion(existing.question);
  const fpB = fingerprintQuestion(incoming.question);
  if (fpA && fpA === fpB) {
    return {
      kind: "exact",
      existing,
      incoming,
      reason: "Identical normalized fingerprint",
    };
  }
  const stemA = contentStemKey(existing.question);
  const stemB = contentStemKey(incoming.question);
  if (stemA && stemA === stemB) {
    return {
      kind: "exact",
      existing,
      incoming,
      reason: "Identical morph-aware content key",
    };
  }
  const na = normalizeQuestion(existing.question);
  const nb = normalizeQuestion(incoming.question);
  if (na === nb) {
    return { kind: "exact", existing, incoming, reason: "Identical normalized question" };
  }

  if (looksDistinctIntent(existing.question, incoming.question)) {
    return {
      kind: "related",
      existing,
      incoming,
      reason: "Similar topic but distinct intent — keep separate",
    };
  }

  const sameTopic =
    canonicalizeTopic(existing.topic).key === canonicalizeTopic(incoming.topic).key;
  const coreA = contentStemCore(existing.question);
  const coreB = contentStemCore(incoming.question);
  // Same stem + synonymous intents (what/explain/define) → near
  // Different intents (what vs why) → related, keep both active
  const SYNONYM_INTENT = new Set(["what", "explain", "describe", "define", "tell"]);
  if (sameTopic && coreA && coreA === coreB && stemA !== stemB) {
    const ia = questionIntent(existing.question);
    const ib = questionIntent(incoming.question);
    if (ia && ib && ia !== ib && SYNONYM_INTENT.has(ia) && SYNONYM_INTENT.has(ib)) {
      return {
        kind: "near",
        existing,
        incoming,
        reason: "Same topic stem, synonymous intent wording — review",
      };
    }
    if (ia && ib && ia !== ib) {
      return {
        kind: "related",
        existing,
        incoming,
        reason: `Distinct intent (${ia} vs ${ib}) — keep separate`,
      };
    }
  }

  const sim = jaccard(tokenSet(existing.question), tokenSet(incoming.question));
  const fpSim = fingerprintOverlap(existing.question, incoming.question);

  // Fingerprint-equal after morph → treat as exact (closure ≈ closures, same intent)
  if (fpSim >= 0.99 && sameTopic) {
    return {
      kind: "exact",
      existing,
      incoming,
      reason: "Identical content fingerprint (morph-aware)",
    };
  }

  if ((sim >= 0.85 || fpSim >= 0.85) && sameTopic) {
    return {
      kind: "near",
      existing,
      incoming,
      reason: `Near-duplicate (token ${sim.toFixed(2)} / fp ${fpSim.toFixed(2)}) — review`,
    };
  }
  if ((sim >= 0.7 || fpSim >= 0.7) && sameTopic) {
    return {
      kind: "related",
      existing,
      incoming,
      reason: `Related wording (token ${sim.toFixed(2)} / fp ${fpSim.toFixed(2)}) — keep separate`,
    };
  }
  return { kind: "none", existing, incoming, reason: "Not a duplicate" };
}

export function findDuplicateInStore(
  incoming: KbRecord,
  store: KbRecord[]
): DuplicateMatch | null {
  const fp = fingerprintQuestion(incoming.question);
  for (const existing of store) {
    if (fingerprintQuestion(existing.question) === fp) {
      return classifyDuplicate(existing, incoming);
    }
  }
  let best: DuplicateMatch | null = null;
  for (const existing of store) {
    const m = classifyDuplicate(existing, incoming);
    if (m.kind === "exact") return m;
    if (m.kind === "near" && (!best || best.kind === "none")) best = m;
  }
  return best?.kind === "near" || best?.kind === "exact" ? best : null;
}

export function mergeProvenance(canonical: KbRecord, other: KbRecord): KbRecord {
  const sources: KbSource[] = [];
  const seen = new Set<string>();
  const push = (s?: KbSource) => {
    if (!s) return;
    const key = `${s.repository || ""}|${s.file || ""}|${s.url || ""}|${s.title || ""}`;
    if (seen.has(key)) return;
    seen.add(key);
    sources.push(s);
  };
  for (const s of canonical.sources || []) push(s);
  push(canonical.source);
  for (const s of other.sources || []) push(s);
  push(other.source);

  const aliases = [...new Set([...(canonical.aliases || []), ...(other.aliases || []), other.question])];
  const tags = [...new Set([...(canonical.tags || []), ...(other.tags || [])])];
  const codeExamples = [
    ...(canonical.codeExamples || []),
    ...(other.codeExamples || []).filter(
      (c) => !(canonical.codeExamples || []).some((x) => x.code === c.code)
    ),
  ];

  let answer = canonical.answer;
  if (
    other.answer.trim() &&
    other.answer.trim() !== canonical.answer.trim() &&
    other.answer.length > canonical.answer.length * 1.15
  ) {
    // Keep longer complementary answer flagged via short note only if clearly longer
    answer = canonical.answer;
  }

  return {
    ...canonical,
    aliases: aliases.filter((a) => fingerprintQuestion(a) !== fingerprintQuestion(canonical.question)),
    tags,
    codeExamples: codeExamples.length ? codeExamples : canonical.codeExamples,
    answer,
    sources: sources.length ? sources : canonical.sources,
    source: canonical.source || other.source,
    updatedAt: new Date().toISOString(),
  };
}

export function groupExactDuplicates(records: KbRecord[]): DuplicateGroup[] {
  const map = new Map<string, KbRecord[]>();
  for (const r of records) {
    const fp = fingerprintQuestion(r.question);
    if (!fp) continue;
    const list = map.get(fp) || [];
    list.push(r);
    map.set(fp, list);
  }
  return [...map.entries()]
    .filter(([, list]) => list.length > 1)
    .map(([fingerprint, list]) => ({ fingerprint, records: list, kind: "exact" as const }));
}

/** Merge exact duplicate groups; returns canonical list + merge count. */
export function mergeExactDuplicateGroups(records: KbRecord[]): {
  records: KbRecord[];
  merged: number;
  report: Array<{ keptId: string; removedIds: string[]; question: string }>;
} {
  const groups = groupExactDuplicates(records);
  const remove = new Set<string>();
  const report: Array<{ keptId: string; removedIds: string[]; question: string }> = [];
  let merged = 0;
  const byId = new Map(records.map((r) => [r.id, r]));

  for (const g of groups) {
    const sorted = [...g.records].sort((a, b) => {
      // Prefer bundled / older stable id
      const ao = a.origin === "bundled" ? 0 : 1;
      const bo = b.origin === "bundled" ? 0 : 1;
      if (ao !== bo) return ao - bo;
      return (a.createdAt || "").localeCompare(b.createdAt || "");
    });
    let canonical = sorted[0]!;
    const removedIds: string[] = [];
    for (let i = 1; i < sorted.length; i += 1) {
      const other = sorted[i]!;
      canonical = mergeProvenance(canonical, other);
      remove.add(other.id);
      removedIds.push(other.id);
      merged += 1;
    }
    byId.set(canonical.id, canonical);
    report.push({ keptId: canonical.id, removedIds, question: canonical.question });
  }

  const out = [...byId.values()].filter((r) => !remove.has(r.id));
  // Apply merged canonicals
  for (const g of report) {
    const c = byId.get(g.keptId);
    if (c) {
      const i = out.findIndex((r) => r.id === g.keptId);
      if (i >= 0) out[i] = c;
    }
  }
  return { records: out, merged, report };
}
