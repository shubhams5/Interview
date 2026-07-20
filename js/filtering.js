export function getTopics(questionList) {
  if (!Array.isArray(questionList)) {
    return [];
  }

  const topicSet = new Set();
  questionList.forEach((item) => {
    if (item && typeof item.topic === "string" && item.topic.trim()) {
      topicSet.add(item.topic.trim());
    }
  });

  return [...topicSet];
}

export function getCategories(questionList, topic) {
  if (!topic || !Array.isArray(questionList)) {
    return [];
  }

  const categorySet = new Set();
  questionList.forEach((item) => {
    if (item && item.topic === topic && typeof item.category === "string" && item.category.trim()) {
      categorySet.add(item.category.trim());
    }
  });

  return [...categorySet];
}

export function getScopedQuestionPool(questionList, topic, category) {
  if (!topic || !Array.isArray(questionList)) {
    return [];
  }

  return questionList
    .map((item, itemIndex) => ({
      item,
      topic: item.topic,
      category: item.category,
      itemIndex,
      id: item.id,
    }))
    .filter((record) => {
      if (record.topic !== topic) {
        return false;
      }

      if (!category) {
        return true;
      }

      return record.category === category;
    });
}
