export async function loadQuestionData() {
  if (Array.isArray(window.QUESTIONS_V2_DATA)) {
    return window.QUESTIONS_V2_DATA;
  }

  const response = await fetch("data/questions.v2.json");

  if (!response.ok) {
    throw new Error("Unable to load data/questions.v2.json");
  }

  const data = await response.json();
  if (!Array.isArray(data)) {
    throw new Error("questions.v2.json must be an array.");
  }

  return data;
}
