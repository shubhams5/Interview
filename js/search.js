import { MAX_SEARCH_TOKENS } from "./constants.js";

export function normalizeQuery(query) {
  return query.trim().toLowerCase();
}

export function tokenizeQuery(query) {
  const normalized = normalizeQuery(query);
  if (!normalized) {
    return [];
  }

  return normalized.split(/\s+/).filter(Boolean).slice(0, MAX_SEARCH_TOKENS);
}

function normalizeLabel(value) {
  return String(value || "")
    .replace(/_/g, " ")
    .toLowerCase();
}

export function buildSearchIndex(questionList, toQuestionAnswer) {
  const records = [];

  questionList.forEach((item, index) => {
    const qa = toQuestionAnswer(item);
    const topic = typeof item?.topic === "string" ? item.topic : "";
    const category = typeof item?.category === "string" ? item.category : "";
    const tags = qa.tags;
    const companies = qa.companies;
    const referencesText = qa.references.map((reference) => (typeof reference === "string" ? reference : JSON.stringify(reference))).join(" ");
    const codeText = qa.code || "";
    const codeExamplesText = qa.codeExamples.map((example) => `${example.title} ${example.description} ${example.language} ${example.code}`).join(" ");
    const followUpText = qa.followUpQuestions.map((follow) => `${follow.question} ${follow.answer}`).join(" ");
    const questionLower = qa.question.toLowerCase();
    const answerLower = qa.answer.toLowerCase();
    const stackLower = normalizeLabel(topic);
    const categoryLower = normalizeLabel(category);
    const tagsLower = tags.join(" ").toLowerCase();
    const companiesLower = companies.join(" ").toLowerCase();
    const referencesLower = referencesText.toLowerCase();
    const codeLower = codeText.toLowerCase();
    const codeExamplesLower = codeExamplesText.toLowerCase();
    const followUpLower = followUpText.toLowerCase();
    const searchText = `${questionLower} ${answerLower} ${stackLower} ${categoryLower} ${tagsLower} ${companiesLower} ${referencesLower} ${codeLower} ${codeExamplesLower} ${followUpLower}`;

    records.push({
      id: qa.id || item?.id || `item-${index}`,
      item,
      topic,
      category,
      tags,
      companies,
      references: qa.references,
      code: qa.code,
      difficulty: qa.difficulty,
      question: qa.question,
      answer: qa.answer,
      questionLower,
      answerLower,
      stackLower,
      categoryLower,
      tagsLower,
      companiesLower,
      searchText,
      itemIndex: index,
    });
  });

  return records;
}

function scoreRecord(record, tokens) {
  let score = 0;

  tokens.forEach((token) => {
    if (record.questionLower.includes(token)) score += 5;
    if (record.answerLower.includes(token)) score += 3;
    if (record.stackLower.includes(token)) score += 2;
    if (record.categoryLower.includes(token)) score += 2;
    if (record.tagsLower.includes(token)) score += 2;
    if (record.companiesLower.includes(token)) score += 1;
  });

  return score;
}

export function searchRecords(index, query) {
  const tokens = tokenizeQuery(query);
  if (!tokens.length) {
    return { records: [], tokens };
  }

  const matches = [];

  for (const record of index) {
    const isMatch = tokens.every((token) => record.searchText.includes(token));
    if (!isMatch) {
      continue;
    }

    matches.push({
      ...record,
      score: scoreRecord(record, tokens),
    });
  }

  matches.sort((a, b) => b.score - a.score);
  return { records: matches, tokens };
}
