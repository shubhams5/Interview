export type ContextDocKind =
  | "resume"
  | "job_description"
  | "company"
  | "project"
  | "skills"
  | "notes"
  | "other";

export interface ContextDocument {
  id: string;
  kind: ContextDocKind;
  title: string;
  /** Extracted plain text only — never uploaded automatically */
  text: string;
  sourceName: string;
  importedAt: string;
  charCount: number;
}

export interface PersonalContextSummary {
  /** Concatenated local context for prompts */
  text: string;
  docIds: string[];
  /** UI must show this when sending to external LLM */
  willSendToExternalLlm: boolean;
}

export interface ContextProvider {
  list(): ContextDocument[];
  getSummary(maxChars?: number): PersonalContextSummary;
  addText(input: {
    kind: ContextDocKind;
    title: string;
    text: string;
    sourceName?: string;
  }): ContextDocument;
  remove(id: string): void;
  clear(): void;
}
