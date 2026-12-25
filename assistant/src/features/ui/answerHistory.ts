/**
 * Pure Q&A history store helpers (max 20 entries, session-only by default).
 * Only explicitly allow-listed fields are ever kept or persisted — never keys or tokens.
 */

export const HISTORY_LIMIT = 20;
export const HISTORY_STORAGE_KEY = "interview-assistant:answer-history";

export interface AnswerHistoryEntry {
  id: string;
  question: string;
  answer: string;
  mode?: string;
  llmProvider?: string;
  llmModel?: string;
  createdAt: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

function sanitizeEntry(raw: unknown): AnswerHistoryEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const question = typeof r.question === "string" ? r.question.trim() : "";
  const answer = typeof r.answer === "string" ? r.answer.trim() : "";
  if (!question || !answer) return null;
  return {
    id: typeof r.id === "string" && r.id ? r.id : String(r.createdAt ?? Date.now()),
    question,
    answer,
    ...(typeof r.mode === "string" && r.mode ? { mode: r.mode } : {}),
    ...(typeof r.llmProvider === "string" && r.llmProvider
      ? { llmProvider: r.llmProvider }
      : {}),
    ...(typeof r.llmModel === "string" && r.llmModel ? { llmModel: r.llmModel } : {}),
    createdAt:
      typeof r.createdAt === "number" && Number.isFinite(r.createdAt)
        ? r.createdAt
        : Date.now(),
  };
}

export function appendHistory(
  current: AnswerHistoryEntry[],
  entry: AnswerHistoryEntry,
  limit = HISTORY_LIMIT
): AnswerHistoryEntry[] {
  const clean = sanitizeEntry(entry);
  if (!clean) return current.slice(0, limit);
  const head = current[0];
  if (head && head.question === clean.question && head.answer === clean.answer) {
    return current.slice(0, limit);
  }
  return [clean, ...current].slice(0, limit);
}

export function loadHistory(
  persist: boolean,
  storage: StorageLike | null = defaultStorage()
): AnswerHistoryEntry[] {
  if (!persist || !storage) return [];
  try {
    const raw = storage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: AnswerHistoryEntry[] = [];
    for (const item of parsed) {
      const clean = sanitizeEntry(item);
      if (clean) out.push(clean);
      if (out.length >= HISTORY_LIMIT) break;
    }
    return out;
  } catch {
    return [];
  }
}

export function syncHistoryPersistence(
  items: AnswerHistoryEntry[],
  persist: boolean,
  storage: StorageLike | null = defaultStorage()
): void {
  if (!storage) return;
  try {
    if (!persist) {
      storage.removeItem(HISTORY_STORAGE_KEY);
      return;
    }
    const clean = items
      .map(sanitizeEntry)
      .filter((x): x is AnswerHistoryEntry => x !== null)
      .slice(0, HISTORY_LIMIT);
    storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    /* ignore storage quota / privacy mode errors */
  }
}

export function clearHistoryStorage(
  storage: StorageLike | null = defaultStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(HISTORY_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
