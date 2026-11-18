import type {
  ContextDocKind,
  ContextDocument,
  ContextProvider,
  PersonalContextSummary,
} from "./types";

const KEY = "interview-assistant:personal-context-v1";

function load(): ContextDocument[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ContextDocument[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function save(docs: ContextDocument[]): void {
  localStorage.setItem(KEY, JSON.stringify(docs));
}

function id(): string {
  return `ctx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Local-only personal context. Never auto-uploads. */
export class LocalContextProvider implements ContextProvider {
  list(): ContextDocument[] {
    return load();
  }

  getSummary(maxChars = 4000): PersonalContextSummary {
    const docs = load();
    const parts: string[] = [];
    const docIds: string[] = [];
    let used = 0;
    for (const d of docs) {
      const header = `[${d.kind}] ${d.title}\n`;
      const room = maxChars - used - header.length;
      if (room <= 0) break;
      const slice = d.text.slice(0, room);
      parts.push(header + slice);
      docIds.push(d.id);
      used += header.length + slice.length + 2;
    }
    return {
      text: parts.join("\n\n"),
      docIds,
      willSendToExternalLlm: false,
    };
  }

  addText(input: {
    kind: ContextDocKind;
    title: string;
    text: string;
    sourceName?: string;
  }): ContextDocument {
    const text = input.text.trim();
    if (!text) throw new Error("Empty document text");
    const doc: ContextDocument = {
      id: id(),
      kind: input.kind,
      title: input.title.trim() || input.kind,
      text,
      sourceName: input.sourceName || "paste",
      importedAt: new Date().toISOString(),
      charCount: text.length,
    };
    const docs = load();
    docs.push(doc);
    save(docs);
    return doc;
  }

  remove(idToRemove: string): void {
    save(load().filter((d) => d.id !== idToRemove));
  }

  clear(): void {
    save([]);
  }
}

export const personalContext = new LocalContextProvider();

/** Best-effort text extract from File. PDF binary not decoded without a PDF library. */
export async function extractTextFromFile(file: File): Promise<{ text: string; note?: string }> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".txt") || name.endsWith(".md") || name.endsWith(".csv")) {
    return { text: await file.text() };
  }
  if (name.endsWith(".pdf")) {
    // ponytail: no pdf.js dep. Ceiling = text/md import + paste. Upgrade: pdf.js extract.
    return {
      text: "",
      note: "PDF binary import not bundled. Paste PDF text, or save as .txt/.md and import.",
    };
  }
  // Try UTF-8 text anyway
  const text = await file.text();
  const head = text.slice(0, 200);
  let binary = false;
  for (let i = 0; i < head.length; i += 1) {
    const code = head.charCodeAt(i);
    if (code <= 8) {
      binary = true;
      break;
    }
  }
  if (binary) {
    return { text: "", note: "Binary file not supported. Use .txt/.md or paste text." };
  }
  return { text };
}
