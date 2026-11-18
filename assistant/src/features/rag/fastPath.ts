import type { KbItem, RetrievedHit } from "../../types";

const STOP = new Set([
  "a",
  "an",
  "the",
  "is",
  "are",
  "what",
  "why",
  "how",
  "do",
  "does",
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
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP.has(t));
}

export function scoreMatch(query: string, item: KbItem): number {
  const qTokens = tokenize(query);
  if (!qTokens.length) return 0;

  const question = item.question.toLowerCase();
  const answer = item.answer.toLowerCase();
  const hay = `${question} ${answer} ${item.topic} ${item.category} ${(item.tags || []).join(" ")}`.toLowerCase();

  let score = 0;
  let hits = 0;
  for (const token of qTokens) {
    if (question.includes(token)) {
      score += 4;
      hits += 1;
    } else if (hay.includes(token)) {
      score += 1;
      hits += 1;
    }
  }

  if (hits === qTokens.length) score += 3;
  if (question.includes(query.trim().toLowerCase())) score += 10;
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
