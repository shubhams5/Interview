export type UiIconName =
  | "assistant"
  | "kb"
  | "settings"
  | "audio"
  | "ghost"
  | "ghostOff"
  | "hide"
  | "mic"
  | "micOff"
  | "clear"
  | "send"
  | "detail"
  | "up"
  | "top"
  | "down"
  | "opacity"
  | "more"
  | "close"
  | "copy"
  | "check"
  | "refresh"
  | "history"
  | "stop";

export function UiIcon({ name }: { name: UiIconName }) {
  const paths: Record<UiIconName, string[]> = {
    assistant: ["M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"],
    kb: [
      "M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20",
    ],
    settings: [
      "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
      "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z",
    ],
    audio: [
      "M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3",
    ],
    ghost: [
      "M9 10h.01",
      "M15 10h.01",
      "M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8Z",
    ],
    ghostOff: [
      "M2 2l20 20",
      "M10.5 2.2A8 8 0 0 1 20 10v6",
      "M4 10v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19",
    ],
    hide: ["M5 12h14"],
    mic: [
      "M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z",
      "M19 10v2a7 7 0 0 1-14 0v-2",
      "M12 19v3",
    ],
    micOff: ["M6 6h12v12H6z"],
    clear: [
      "M3 6h18",
      "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6",
      "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2",
    ],
    send: ["M22 2 11 13", "M22 2 15 22 11 13 2 9z"],
    detail: [
      "M4 6h16",
      "M4 12h10",
      "M4 18h14",
      "M19 11v6",
      "M16 14h6",
    ],
    up: ["M18 15l-6-6-6 6"],
    top: ["M5 5h14", "M12 19V9", "M7 14l5-5 5 5"],
    down: ["M6 9l6 6 6-6"],
    opacity: [
      "M12 3a9 9 0 1 0 9 9",
      "M12 3v18",
      "M12 7l5 5",
      "M12 12l4 4",
    ],
    more: [
      "M12 5h.01",
      "M12 12h.01",
      "M12 19h.01",
    ],
    close: ["M18 6 6 18", "M6 6l12 12"],
    copy: [
      "M9 9h10v10H9z",
      "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1",
    ],
    check: ["M20 6 9 17l-5-5"],
    refresh: [
      "M3 12a9 9 0 1 0 3-6.7L3 8",
      "M3 3v5h5",
    ],
    history: [
      "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8",
      "M3 3v5h5",
      "M12 7v5l3 2",
    ],
    stop: ["M18 6 6 18", "M6 6l12 12"],
  };
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name].map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}
