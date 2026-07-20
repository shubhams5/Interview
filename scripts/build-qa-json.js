const fs = require("fs");
const path = require("path");

const PROJECT_ROOT = path.resolve(__dirname, "..");
const DOCS_DIR = path.join(PROJECT_ROOT, "docs");
const DATA_DIR = path.join(PROJECT_ROOT, "data");

const fileToStack = {
  "0_First_Round_Interview_Stratergy.md": "First_Round_Strategy",
  "1_First_Round_Intro.md": "First_Round_Intro",
  "2_Current_Project.md": "Current_Project",
  "3_AI_Experience.md": "AI_Experience",
  "4_Node_Javascript.md": "Node_JavaScript",
  "5_Node_Backend_Design.md": "Node_Backend_Design",
  "6_Nest_Typescript.md": "Nest_TypeScript",
  "7_React_Next.md": "React_Next",
  "8_System_Design.md": "System_Design",
  "9_Docker.md": "Docker_DevOps",
  "10_SQL_MongoDB.md": "SQL_MongoDB",
  "11_Coding.md": "Coding",
  "12_HR_Round.md": "HR_Behavioral",
};

function cleanLine(line) {
  return line.replace(/\u2714|\u274c|⭐|✅/g, "").trim();
}

function sanitizeKey(value) {
  return (
    value
      .replace(/[`"']/g, "")
      .replace(/\([^)]*\)/g, "")
      .replace(/[^A-Za-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .replace(/_+/g, "_") || "General"
  );
}

function isHeading(line) {
  return /^#{1,6}\s+/.test(line.trim());
}

function nextNonEmpty(lines, fromIdx) {
  for (let i = fromIdx; i < lines.length; i++) {
    const text = lines[i].trim();
    if (!text || text === "---") continue;
    return { idx: i, text };
  }
  return null;
}

function looksLikeQuestion(text) {
  if (!text) return false;
  const value = cleanLine(text).replace(/^"|"$/g, "").trim();
  if (!value) return false;
  if (value.length < 8 || value.length > 220) return false;
  if (/^[↓\-–—>]+$/.test(value)) return false;
  if (!/[A-Za-z]/.test(value)) return false;

  if (value.endsWith("?")) return true;
  return /^(Explain|Tell|Why|What|How|When|Where|Which|Difference|Design|Implement|Reverse|Check|Find|Do you|Have you|Can you)\b/i.test(value);
}

function isQuestionMarker(text) {
  return /^Question$/i.test(text) || /^##\s*Question$/i.test(text);
}

function isFollowUpMarker(text) {
  return /^Follow-up$/i.test(text);
}

function isAnswerMarker(text) {
  return /^(Expected Answer|Answer|Good Answer|Best Answer|Correct Answer|Senior Answer)$/i.test(text);
}

function extractAnswerBody(lines, startIdx) {
  const stopMarkerRe = /^(Question|Follow-up|Interviewer|Interviewer Wants To Know|Interview Tip|Remember|Benefits|Use Cases|Examples|Flow|Types)$/i;
  const parts = [];
  let inCode = false;

  for (let i = startIdx; i < lines.length; i++) {
    const raw = lines[i];
    const text = raw.trim();

    if (text === "---") {
      if (parts.length) break;
      continue;
    }

    if (text.startsWith("```")) {
      inCode = !inCode;
      parts.push(raw);
      continue;
    }

    if (!inCode) {
      if (isHeading(text) && parts.length > 0) break;
      if (isQuestionMarker(text) || isFollowUpMarker(text)) {
        if (parts.length > 0) break;
      }
      if (stopMarkerRe.test(text) && parts.length > 0) break;
    }

    if (!text) {
      if (parts.length > 0 && parts[parts.length - 1] !== "") {
        parts.push("");
      }
      continue;
    }

    parts.push(cleanLine(raw));
  }

  const answer = parts
    .join("\n")
    .replace(/^"|"$/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return answer;
}

function extractCodeBlockNear(lines, fromIdx) {
  for (let i = fromIdx; i < Math.min(lines.length, fromIdx + 25); i++) {
    if (lines[i].trim().startsWith("```")) {
      return extractAnswerBody(lines, i);
    }
  }
  return "";
}

function appendQA(store, category, question, answer) {
  if (!question || !answer) return;
  const key = sanitizeKey(category || "General");
  store[key] = store[key] || [];
  if (store[key].some((entry) => entry.question === question)) return;
  store[key].push({ question, answer });
}

function parseFile(content) {
  const lines = content.split(/\r?\n/);
  const categories = {};
  let currentCategory = "General";

  for (let i = 0; i < lines.length; i++) {
    const text = lines[i].trim();

    if (!text || text === "---") continue;

    if (isHeading(text)) {
      const heading = text.replace(/^#{1,6}\s+/, "").trim();
      if (!/^(Question|Follow-up)$/i.test(heading)) {
        currentCategory = heading;
      }
      continue;
    }

    if (isQuestionMarker(text) || isFollowUpMarker(text)) {
      const qNode = nextNonEmpty(lines, i + 1);
      if (!qNode) continue;
      const rawQuestion = qNode.text.replace(/^"|"$/g, "").trim();
      if (!looksLikeQuestion(rawQuestion)) continue;

      let question = rawQuestion;
      if (isFollowUpMarker(text) && !question.endsWith("?")) {
        question += "?";
      }

      let answer = "";
      let markerIdx = -1;
      for (let j = qNode.idx + 1; j < Math.min(lines.length, qNode.idx + 40); j++) {
        const nextText = lines[j].trim();
        if (isAnswerMarker(nextText)) {
          markerIdx = j;
          break;
        }
        if ((isQuestionMarker(nextText) || isFollowUpMarker(nextText) || isHeading(nextText) || nextText === "---") && j > qNode.idx + 1) {
          break;
        }
      }

      if (markerIdx !== -1) {
        answer = extractAnswerBody(lines, markerIdx + 1);
      }

      if (!answer) {
        const codeAnswer = extractCodeBlockNear(lines, qNode.idx + 1);
        if (codeAnswer) answer = codeAnswer;
      }

      if (!answer) {
        answer = "Refer to the corresponding section in the markdown handbook for detailed expected answer points.";
      }

      appendQA(categories, currentCategory, question, answer);
      continue;
    }

    if (/^Interviewer$/i.test(text)) {
      const qNode = nextNonEmpty(lines, i + 1);
      if (!qNode) continue;
      const question = qNode.text.replace(/^"|"$/g, "").trim();
      if (!looksLikeQuestion(question)) continue;

      let answer = "";
      for (let j = qNode.idx + 1; j < Math.min(lines.length, qNode.idx + 35); j++) {
        const nextText = lines[j].trim();
        if (isAnswerMarker(nextText)) {
          answer = extractAnswerBody(lines, j + 1);
          break;
        }
        if ((isQuestionMarker(nextText) || isFollowUpMarker(nextText) || isHeading(nextText) || nextText === "---") && j > qNode.idx + 1) {
          break;
        }
      }

      if (!answer) {
        answer = "Use the structured answer format shown in this section: Problem -> Approach -> Result.";
      }

      appendQA(categories, currentCategory, question, answer);
    }
  }

  return categories;
}

const result = {};

for (const [file, stack] of Object.entries(fileToStack)) {
  const content = fs.readFileSync(path.join(DOCS_DIR, file), "utf8");
  const categories = parseFile(content);

  if (Object.keys(categories).length > 0) {
    result[stack] = categories;
  }
}

fs.writeFileSync(path.join(DATA_DIR, "questions.json"), JSON.stringify(result, null, 2) + "\n");
console.log("Generated questions.json", Object.keys(result).length, "stacks");
