/**
 * Pure helper for polite aria-live announcements while an answer streams.
 * Announces at sentence boundaries and on completion — never token-by-token.
 */

export interface AnnouncementResult {
  announcement: string;
  announcedLength: number;
}

const MIN_SENTENCE_CHARS = 24;
const SENTENCE_END_RE = /[.!?](?:\s|$)|\n+/g;

export function nextLiveAnnouncement(
  text: string,
  status: string,
  prevAnnouncedLength: number
): AnnouncementResult {
  const raw = text || "";
  if (status === "finalizing" && !raw.trim()) {
    return { announcement: "Finalizing transcript.", announcedLength: 0 };
  }
  if (status === "searching" && !raw.trim()) {
    return { announcement: "Searching knowledge base.", announcedLength: 0 };
  }
  if (status === "idle" && !raw.trim()) {
    return { announcement: "", announcedLength: 0 };
  }
  if (status === "error") {
    return { announcement: raw.trim() ? `Error: ${raw.trim()}` : "Error.", announcedLength: raw.length };
  }
  if (status === "complete") {
    const start = Math.min(prevAnnouncedLength, raw.length);
    const tail = raw.slice(start).trim();
    if (tail) {
      return { announcement: tail, announcedLength: raw.length };
    }
    if (raw.trim() && prevAnnouncedLength > 0) {
      return { announcement: "Answer complete.", announcedLength: raw.length };
    }
    return { announcement: raw.trim(), announcedLength: raw.length };
  }
  if (status === "streaming") {
    const start = Math.min(prevAnnouncedLength, raw.length);
    if (raw.length - start < MIN_SENTENCE_CHARS) {
      return { announcement: "", announcedLength: prevAnnouncedLength };
    }
    const slice = raw.slice(start);
    let lastEnd = -1;
    SENTENCE_END_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = SENTENCE_END_RE.exec(slice)) !== null) {
      lastEnd = m.index + m[0].length;
    }
    if (lastEnd < MIN_SENTENCE_CHARS) {
      return { announcement: "", announcedLength: prevAnnouncedLength };
    }
    const chunk = slice.slice(0, lastEnd).trim();
    if (!chunk) {
      return { announcement: "", announcedLength: prevAnnouncedLength };
    }
    return { announcement: chunk, announcedLength: start + lastEnd };
  }
  return { announcement: "", announcedLength: prevAnnouncedLength };
}
