import type { KbItem, RetrievedHit } from "../../types";
import { morphVariants, normalizeQuery } from "./queryNormalize";

export { tokenize } from "./queryNormalize";

export function scoreMatch(query: string, item: KbItem): number {
  const nq = normalizeQuery(query);
  const qTokens = nq.tokens;
  if (!qTokens.length) return 0;

  const question = item.question.toLowerCase();
  const qNorm = nq.normalized;
  const qCanon = nq.canonical;
  const topic = `${item.topic} ${item.category} ${(item.tags || []).join(" ")}`.toLowerCase();
  // Prefer question/topic over answer body (answer bleed caused false hits)
  const answer = item.answer.toLowerCase().slice(0, 800);

  let score = 0;
  let questionHits = 0;
  for (const token of qTokens) {
    const variants = morphVariants(token);
    let hitQ = false;
    let hitTopic = false;
    let hitA = false;
    for (const v of variants) {
      if (question.includes(v)) hitQ = true;
      else if (topic.includes(v)) hitTopic = true;
      else if (answer.includes(v)) hitA = true;
    }
    if (hitQ) {
      score += 5;
      questionHits += 1;
    } else if (hitTopic) {
      score += 2;
    } else if (hitA) {
      score += 0.5;
    }
  }

  if (qTokens.length && questionHits === qTokens.length) score += 6;
  if (qCanon && question.includes(qCanon)) score += 12;
  if (qNorm && question.includes(qNorm)) score += 8;
  // Whole content key equality after prefix strip
  const itemCanon = normalizeQuery(item.question).canonical;
  if (itemCanon && qCanon && itemCanon === qCanon) score += 20;
  return score;
}

export function retrieve(kb: KbItem[], query: string, limit = 5): RetrievedHit[] {
  return kb
    .map((item) => ({
      id: item.id,
      question: item.question,
      answer: item.answer,
      topic: item.topic,
      category: item.category,
      score: scoreMatch(query, item),
    }))
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** High confidence keyword path → skip LLM (legacy API; prefer retrievePipeline) */
export function fastPathAnswer(
  kb: KbItem[],
  query: string,
  threshold = 12
): RetrievedHit | null {
  const [top] = retrieve(kb, query, 1);
  if (!top || top.score < threshold) return null;
  return top;
}
