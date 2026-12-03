import { STORAGE_KEY } from "./constants.js";

export function saveViewState({ selectedStack, selectedCategory, searchQuery, categoriesExpanded }) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ selectedStack, selectedCategory, searchQuery, categoriesExpanded }));
  } catch {
    // Ignore storage failures (private mode/quota), UI must keep working.
  }
}

// Returns saved view state with defaults for missing/wrong-typed fields, or null if unusable.
// Extra fields from older versions are ignored.
export function loadViewState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }

    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== "object" || Array.isArray(saved) || typeof saved.selectedStack !== "string") {
      return null;
    }

    return {
      selectedStack: saved.selectedStack,
      selectedCategory: typeof saved.selectedCategory === "string" ? saved.selectedCategory : "",
      searchQuery: typeof saved.searchQuery === "string" ? saved.searchQuery : "",
      categoriesExpanded: typeof saved.categoriesExpanded === "boolean" ? saved.categoriesExpanded : true,
    };
  } catch {
    return null;
  }
}

export function clearViewState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
}
