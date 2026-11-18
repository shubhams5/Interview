/** Canonical KB record (JSONL v3). Compatible with legacy KbItem via adapters. */

export const KB_FORMAT_VERSION = 3 as const;

export type KbDifficulty = "basic" | "intermediate" | "advanced" | string;
export type KbStatus = "active" | "disabled" | "draft" | "needs_licence_review";

export interface KbSource {
  repository?: string;
  url?: string;
  file?: string;
  license?: string;
  licenseVerified?: boolean;
  importedAt?: string;
  title?: string;
}

export interface KbCodeExample {
  language?: string;
  code: string;
  caption?: string;
}

export interface KbFollowUp {
  question: string;
  answer: string;
}

export interface KbRecord {
  id: string;
  question: string;
  answer: string;
  shortAnswer?: string;
  topic: string;
  subtopics?: string[];
  /** Legacy category kept for UI */
  category?: string;
  difficulty?: KbDifficulty;
  tags?: string[];
  aliases?: string[];
  codeExamples?: KbCodeExample[];
  /** Legacy single code field mirrored into codeExamples on migrate */
  code?: string;
  followUps?: KbFollowUp[];
  references?: Array<string | Record<string, unknown>>;
  source?: KbSource;
  version: number;
  status: KbStatus;
  companies?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ImportReport {
  ok: boolean;
  added: number;
  updated: number;
  skippedDuplicate: number;
  skippedMalformed: number;
  needsLicenceReview: number;
  errors: string[];
  preview: KbRecord[];
}
