import { CURATED_ANSWERS, DEFAULT_ANSWER } from "./constants.js";

export function buildDefaultAnswer(question) {
  const curatedAnswer = CURATED_ANSWERS[question];
  if (curatedAnswer) {
    return curatedAnswer;
  }

  return DEFAULT_ANSWER;
}

export function toQuestionAnswer(item) {
  if (typeof item === "string") {
    return {
      id: undefined,
      question: item,
      answer: buildDefaultAnswer(item),
      answerIsCode: false,
      difficulty: undefined,
      tags: [],
      companies: [],
      references: [],
      code: undefined,
      codeExamples: [],
      followUpQuestions: [],
    };
  }

  if (item && typeof item === "object") {
    const question = item.question || "Untitled question";
    const answer = normalizeOptionalText(item.answer) || buildDefaultAnswer(question);
    const codeExamples = normalizeCodeExamples(item.codeExamples);
    const shouldAutoBuildCodeExample = !codeExamples.length && shouldTreatAnswerAsCode(item, answer);
    const normalizedCodeExamples = shouldAutoBuildCodeExample
      ? [
          {
            title: "Solution",
            language: inferCodeLanguage(item, answer),
            description: "",
            code: answer,
          },
        ]
      : codeExamples;

    return {
      id: normalizeOptionalText(item.id),
      question,
      answer: shouldAutoBuildCodeExample ? "See code example below." : answer,
      answerIsCode: shouldAutoBuildCodeExample,
      difficulty: normalizeOptionalText(item.difficulty),
      tags: normalizeTextList(item.tags),
      companies: normalizeTextList(item.companies),
      references: normalizeReferences(item.references),
      code: normalizeOptionalText(item.code),
      codeExamples: normalizedCodeExamples,
      followUpQuestions: normalizeFollowUps(item.followUpQuestions),
    };
  }

  return {
    id: undefined,
    question: "Untitled question",
    answer: "No answer available.",
    answerIsCode: false,
    difficulty: undefined,
    tags: [],
    companies: [],
    references: [],
    code: undefined,
    codeExamples: [],
    followUpQuestions: [],
  };
}

export function toLabel(value) {
  return value.replace(/_/g, " ");
}

export function resolveQuestionId(item, stack, category, index) {
  const qa = toQuestionAnswer(item);
  if (qa.id) {
    return qa.id;
  }

  return `${stack}::${category}::${index}`;
}

export function debounce(fn, waitMs) {
  let timerId;

  return (...args) => {
    window.clearTimeout(timerId);
    timerId = window.setTimeout(() => fn(...args), waitMs);
  };
}

export function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Always returns safe HTML. Matches on raw text, then escapes each piece, so tokens
// like "lt" or "amp" cannot split entities such as &lt;.
export function createHighlighter(tokens) {
  if (!tokens.length) {
    return (text) => escapeHtml(text);
  }

  const regex = new RegExp(`(${tokens.map(escapeRegex).join("|")})`, "gi");

  return (text) =>
    String(text)
      .split(regex)
      .map((part, i) => (i % 2 ? `<mark class="match-highlight">${escapeHtml(part)}</mark>` : escapeHtml(part)))
      .join("");
}

// Plain text without a search; highlighted (escaped) HTML with one.
export function setText(el, text, highlighter) {
  if (highlighter) {
    el.innerHTML = highlighter(text);
  } else {
    el.textContent = text;
  }
}

export function formatCodeForDisplay(code, language) {
  const raw = String(code || "")
    .replace(/\r\n/g, "\n")
    .trim();
  if (!raw) {
    return "";
  }

  if (raw.includes("\n")) {
    return raw;
  }

  const lang = String(language || "").toLowerCase();
  if (lang === "sql") {
    return formatSql(raw);
  }

  return formatJsLike(raw);
}

export function getItemTags(item) {
  return toQuestionAnswer(item).tags;
}

function normalizeOptionalText(value) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function shouldTreatAnswerAsCode(item, answer) {
  const topic = (normalizeOptionalText(item?.topic) || "").toLowerCase();

  if (topic !== "coding") {
    return false;
  }

  // Only promote when the answer itself looks like code — category alone is not enough
  // (step-by-step how-tos live in Coding categories too).
  return (
    /(^|\s)(function|const|let|var|class|SELECT|INSERT|UPDATE|DELETE|WITH|CREATE|return|export)\b/.test(answer) ||
    (answer.includes("{") && answer.includes("}")) ||
    /^\s*\/\//m.test(answer) ||
    answer.includes("=>")
  );
}

function inferCodeLanguage(item, answer) {
  const category = (normalizeOptionalText(item?.category) || "").toLowerCase();
  const topic = (normalizeOptionalText(item?.topic) || "").toLowerCase();

  if (category.includes("sql") || /^\s*select\b/i.test(answer)) {
    return "sql";
  }

  if (topic.includes("coding") || category.includes("javascript") || category.includes("utilities")) {
    return "javascript";
  }

  return "javascript";
}

function normalizeTextList(value) {
  if (Array.isArray(value)) {
    return value.filter((entry) => typeof entry === "string" && entry.trim()).map((entry) => entry.trim());
  }

  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }

  return [];
}

function normalizeReferences(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((entry) => {
    if (typeof entry === "string") {
      return entry.trim().length > 0;
    }

    if (entry && typeof entry === "object") {
      return true;
    }

    return false;
  });
}

function normalizeCodeExamples(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        return null;
      }

      const code = normalizeOptionalText(entry.code) || "";
      if (!code) {
        return null;
      }

      return {
        title: normalizeOptionalText(entry.title) || "Code Example",
        language: normalizeOptionalText(entry.language) || "javascript",
        description: normalizeOptionalText(entry.description) || "",
        code,
      };
    })
    .filter(Boolean);
}

function normalizeFollowUps(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entry) => {
      if (typeof entry === "string") {
        const question = normalizeOptionalText(entry);
        if (!question) {
          return null;
        }

        return {
          question,
          answer: "Answer not added yet.",
        };
      }

      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        return null;
      }

      const question = normalizeOptionalText(entry.question);
      const answer = normalizeOptionalText(entry.answer);
      if (!question || !answer) {
        return null;
      }

      return { question, answer };
    })
    .filter(Boolean);
}

function formatJsLike(input) {
  const normalized = input.replace(/\s+/g, " ").trim();
  let text = normalized;

  text = text
    .replace(/\s*\{\s*/g, " {\n")
    .replace(/\s*\}\s*/g, "\n}\n")
    .replace(/;\s*/g, ";\n")
    .replace(/\n\s*\n+/g, "\n")
    .trim();

  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  let indent = 0;

  const pretty = lines.map((line) => {
    if (line.startsWith("}")) {
      indent = Math.max(0, indent - 1);
    }

    const current = `${"  ".repeat(indent)}${line}`;

    if (line.endsWith("{") || (line.includes("{") && !line.includes("}"))) {
      indent += 1;
    }

    return current;
  });

  return pretty.join("\n");
}

function formatSql(input) {
  return input
    .replace(/\s+/g, " ")
    .replace(/\b(SELECT|FROM|WHERE|GROUP BY|HAVING|ORDER BY|LIMIT|JOIN|LEFT JOIN|RIGHT JOIN|INNER JOIN|WITH)\b/gi, "\n$1")
    .replace(/\n+/g, "\n")
    .trim();
}
