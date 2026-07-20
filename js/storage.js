import { FAVORITES_STORAGE_KEY, QUESTION_META_STORAGE_KEY, STORAGE_KEY } from "./constants.js";

function readFavorites() {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((id) => typeof id === "string" && id.trim());
  } catch {
    return [];
  }
}

function writeFavorites(favoriteIds) {
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favoriteIds));
  } catch {
    // Ignore storage failures.
  }
}

export function getFavoriteIds() {
  return readFavorites();
}

export function isFavorite(questionId) {
  if (!questionId) {
    return false;
  }

  return readFavorites().includes(questionId);
}

export function toggleFavorite(questionId) {
  if (!questionId) {
    return false;
  }

  const favorites = new Set(readFavorites());
  let nextState = true;

  if (favorites.has(questionId)) {
    favorites.delete(questionId);
    nextState = false;
  } else {
    favorites.add(questionId);
  }

  writeFavorites([...favorites]);
  return nextState;
}

function readQuestionMetaStore() {
  try {
    const raw = localStorage.getItem(QUESTION_META_STORAGE_KEY);
    if (!raw) {
      return {};
    }

    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeQuestionMetaStore(store) {
  try {
    localStorage.setItem(QUESTION_META_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage failures.
  }
}

function normalizeMetaPatch(patch) {
  const normalized = {};

  if (typeof patch.favorite === "boolean") {
    normalized.favorite = patch.favorite;
  }

  if (typeof patch.note === "string") {
    normalized.note = patch.note;
  }

  if (typeof patch.revisionStatus === "string") {
    normalized.revisionStatus = patch.revisionStatus;
  }

  if (typeof patch.lastViewed === "string") {
    normalized.lastViewed = patch.lastViewed;
  }

  if (typeof patch.lastReviewed === "string") {
    normalized.lastReviewed = patch.lastReviewed;
  }

  return normalized;
}

export function getQuestionMeta(questionId) {
  if (!questionId) {
    return undefined;
  }

  const store = readQuestionMetaStore();
  return store[questionId];
}

export function updateQuestionMeta(questionId, patch) {
  if (!questionId) {
    return;
  }

  const store = readQuestionMetaStore();
  const previous = store[questionId] || {};
  const next = {
    ...previous,
    ...normalizeMetaPatch(patch),
  };

  store[questionId] = next;
  writeQuestionMetaStore(store);
}

export function setFavorite(questionId, favorite) {
  updateQuestionMeta(questionId, { favorite: Boolean(favorite) });
}

export function setNote(questionId, note) {
  updateQuestionMeta(questionId, { note: typeof note === "string" ? note : "" });
}

export function setRevisionStatus(questionId, revisionStatus) {
  updateQuestionMeta(questionId, {
    revisionStatus: typeof revisionStatus === "string" ? revisionStatus : "",
    lastReviewed: new Date().toISOString(),
  });
}

export function touchQuestionLastReviewed(questionId, at = new Date().toISOString()) {
  updateQuestionMeta(questionId, { lastReviewed: at });
}

export function touchQuestionsLastViewed(questionIds, at = new Date().toISOString()) {
  if (!Array.isArray(questionIds) || questionIds.length === 0) {
    return;
  }

  const uniqueIds = [...new Set(questionIds.filter(Boolean))];
  if (!uniqueIds.length) {
    return;
  }

  const store = readQuestionMetaStore();

  uniqueIds.forEach((questionId) => {
    const previous = store[questionId] || {};
    store[questionId] = {
      ...previous,
      lastViewed: at,
    };
  });

  writeQuestionMetaStore(store);
}

export function getAllQuestionMeta() {
  return readQuestionMetaStore();
}

export function saveViewState({ selectedStack, selectedCategory, searchQuery }) {
  try {
    const serialized = JSON.stringify({
      selectedStack,
      selectedCategory,
      searchQuery,
    });

    localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage failures (private mode/quota), UI must keep working.
  }
}

export function clearViewState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
}
