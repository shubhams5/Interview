// Curated order: topic -> category -> question, from data/sort-order.json.
// Shared by scripts/sort-questions-v2.js and scripts/validate-questions-v2.js.

function normalizeKey(value) {
  return String(value || "").replace(/\s+/g, " ").trim().toLowerCase();
}

function rankMap(list) {
  const map = new Map();
  (list || []).forEach((value, index) => map.set(normalizeKey(value), index));
  return map;
}

function rankOf(map, value) {
  const rank = map.get(normalizeKey(value));
  return rank === undefined ? Number.MAX_SAFE_INTEGER : rank;
}

function sortRecords(records, config) {
  const topicRanks = rankMap(config.topicOrder);
  const categoryRanks = new Map(Object.entries(config.categoryOrder || {}).map(([topic, list]) => [normalizeKey(topic), rankMap(list)]));
  const questionRanks = new Map((config.questionOrder || []).map((entry) => [`${normalizeKey(entry.topic)}||${normalizeKey(entry.category)}`, rankMap(entry.questions)]));

  // First-appearance order is the fallback for anything the config does not list.
  const topicFirstSeen = new Map();
  const categoryFirstSeen = new Map();
  records.forEach((record, index) => {
    const t = normalizeKey(record.topic);
    const c = `${t}||${normalizeKey(record.category)}`;
    if (!topicFirstSeen.has(t)) topicFirstSeen.set(t, index);
    if (!categoryFirstSeen.has(c)) categoryFirstSeen.set(c, index);
  });

  const unlisted = { topics: new Set(), categories: new Set(), questions: 0 };

  const decorated = records.map((record, index) => {
    const t = normalizeKey(record.topic);
    const cKey = `${t}||${normalizeKey(record.category)}`;

    const topicRank = rankOf(topicRanks, record.topic);
    if (topicRank === Number.MAX_SAFE_INTEGER) unlisted.topics.add(record.topic);

    const catMap = categoryRanks.get(t);
    const categoryRank = catMap ? rankOf(catMap, record.category) : Number.MAX_SAFE_INTEGER;
    // Categories not in the config: keep first-appearance order within the topic.
    const categoryFallback = categoryFirstSeen.get(cKey);
    if (catMap && categoryRank === Number.MAX_SAFE_INTEGER) unlisted.categories.add(`${record.topic} / ${record.category}`);

    const qMap = questionRanks.get(cKey);
    const questionRank = qMap ? rankOf(qMap, record.question) : Number.MAX_SAFE_INTEGER;
    if (qMap && questionRank === Number.MAX_SAFE_INTEGER) unlisted.questions += 1;

    return {
      record,
      index,
      keys: [topicRank, topicFirstSeen.get(t), categoryRank, categoryFallback, questionRank, index],
    };
  });

  decorated.sort((a, b) => {
    for (let i = 0; i < a.keys.length; i += 1) {
      if (a.keys[i] !== b.keys[i]) return a.keys[i] - b.keys[i];
    }
    return 0;
  });

  return { sorted: decorated.map((entry) => entry.record), unlisted };
}

module.exports = { sortRecords, normalizeKey };
