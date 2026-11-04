import { fastPathAnswer, scoreMatch, tokenize } from "./fastPath";
import type { KbItem } from "../../types";

const sample: KbItem[] = [
  {
    id: "1",
    topic: "Node js",
    category: "Node Runtime",
    question: "Explain Event Loop.",
    answer: "The Event Loop moves ready callbacks to the call stack when empty.",
    tags: ["node"],
  },
  {
    id: "2",
    topic: "React",
    category: "Hooks",
    question: "Why useCallback?",
    answer: "useCallback keeps function identity stable across renders.",
    tags: ["react"],
  },
];

console.assert(tokenize("What is the Event Loop?").includes("event"), "tokenize event");
console.assert(scoreMatch("event loop", sample[0]) > scoreMatch("event loop", sample[1]), "score prefers event loop");
const hit = fastPathAnswer(sample, "Explain Event Loop", 8);
console.assert(hit?.id === "1", "fast path hits event loop");
console.log("fastPath.check: ok");
