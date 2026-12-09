import { DEFAULT_STACK, SEARCH_DEBOUNCE_MS } from "./js/constants.js";
import { loadQuestionData } from "./js/data-loader.js";
import { getCategories, getScopedQuestionPool, getTopics, resolveViewState } from "./js/filtering.js";
import { renderStacks, renderCategories, renderQuestions, renderLoadError } from "./js/rendering.js";
import { buildSearchIndex, normalizeQuery, searchRecords } from "./js/search.js";
import { clearViewState, loadViewState, saveViewState } from "./js/storage.js";
import { debounce, toLabel, toQuestionAnswer } from "./js/utils.js";

const dom = {
  stackButtons: document.getElementById("stackButtons"),
  categoryButtons: document.getElementById("categoryButtons"),
  questionContainer: document.getElementById("questionContainer"),
  title: document.getElementById("title"),
  clearBtn: document.getElementById("clearBtn"),
  searchInput: document.getElementById("searchInput"),
  toggleCategoriesBtn: document.getElementById("toggleCategoriesBtn"),
  searchBox: document.getElementById("searchBox"),
  sidebarToggleBtn: document.getElementById("sidebarToggleBtn"),
  sidebarPanel: document.getElementById("sidebarPanel"),
};

const state = {
  questionData: [],
  searchIndex: [],
  selectedStack: DEFAULT_STACK,
  selectedCategory: "",
  searchQuery: "",
  categoriesExpanded: true,
};

// Search is global (ignores stack/category); otherwise the selected stack/category.
function getPool() {
  const searchResult = searchRecords(state.searchIndex, state.searchQuery);
  const pool = normalizeQuery(state.searchQuery) ? searchResult.records : getScopedQuestionPool(state.questionData, state.selectedStack, state.selectedCategory);
  return { searchResult, pool };
}

function renderQuestionList() {
  const { searchResult, pool } = getPool();
  renderQuestions({
    container: dom.questionContainer,
    titleEl: dom.title,
    selectedStack: state.selectedStack,
    selectedCategory: state.selectedCategory,
    searchQuery: state.searchQuery,
    pool,
    searchTokens: searchResult.tokens,
    toLabel,
    toQuestionAnswer,
  });
}

function renderAll() {
  const topics = getTopics(state.questionData);

  if (!topics.includes(state.selectedStack)) {
    state.selectedStack = topics[0] || "";
    state.selectedCategory = "";
  }

  const categories = getCategories(state.questionData, state.selectedStack);
  if (state.selectedCategory && !categories.includes(state.selectedCategory)) {
    state.selectedCategory = "";
  }

  renderStacks({
    container: dom.stackButtons,
    topics,
    selectedStack: state.selectedStack,
    toLabel,
    onSelectStack: (stack) => {
      state.selectedStack = stack;
      state.selectedCategory = "";
      saveViewState(state);
      renderAll();
    },
  });

  renderCategories({
    container: dom.categoryButtons,
    categories,
    selectedCategory: state.selectedCategory,
    toLabel,
    onSelectCategory: (category) => {
      state.selectedCategory = category;
      saveViewState(state);
      renderAll();
    },
  });

  renderQuestionList();

  dom.categoryButtons.classList.toggle("collapsed", !state.categoriesExpanded);
  dom.toggleCategoriesBtn.setAttribute("aria-expanded", String(state.categoriesExpanded));
  dom.toggleCategoriesBtn.textContent = state.categoriesExpanded ? "Collapse" : "Expand";
}

function resetFilters() {
  state.selectedStack = DEFAULT_STACK;
  state.selectedCategory = "";
  state.searchQuery = "";
  dom.searchInput.value = "";
  state.categoriesExpanded = true;

  clearViewState();
  saveViewState(state);
  renderAll();
}

async function initialize() {
  try {
    state.questionData = await loadQuestionData();

    if (!Array.isArray(state.questionData)) {
      throw new Error("Question data must be an array in v2 schema.");
    }

    state.searchIndex = buildSearchIndex(state.questionData, toQuestionAnswer);
    Object.assign(state, resolveViewState(loadViewState(), state.questionData, DEFAULT_STACK));
    dom.searchInput.value = state.searchQuery;

    saveViewState(state);
    renderAll();
  } catch (error) {
    renderLoadError({
      titleEl: dom.title,
      container: dom.questionContainer,
      error,
    });
  }
}

dom.clearBtn.addEventListener("click", resetFilters);

const handleSearchInput = debounce((nextQuery) => {
  state.searchQuery = nextQuery;
  saveViewState(state);
  renderQuestionList();
}, SEARCH_DEBOUNCE_MS);

dom.searchInput.addEventListener("input", (event) => {
  handleSearchInput(event.target.value);
});

dom.toggleCategoriesBtn.addEventListener("click", () => {
  state.categoriesExpanded = !state.categoriesExpanded;
  saveViewState(state);
  renderAll();
});

const SIDEBAR_KEY = "interviewSidebarCollapsed";

function setSidebarCollapsed(collapsed) {
  document.body.classList.toggle("sidebar-collapsed", collapsed);
  dom.sidebarToggleBtn.setAttribute("aria-expanded", String(!collapsed));
  const label = collapsed ? "Expand sidebar" : "Collapse sidebar";
  dom.sidebarToggleBtn.querySelector(".nav-label").textContent = label;
  dom.sidebarToggleBtn.title = dom.sidebarToggleBtn.ariaLabel = label;
  try {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? "1" : "0");
  } catch {
    // storage unavailable: state just does not persist
  }
}

dom.sidebarToggleBtn.addEventListener("click", () => setSidebarCollapsed(!document.body.classList.contains("sidebar-collapsed")));

// Collapsed rail hides the input: clicking the search icon expands the sidebar and focuses it.
dom.searchBox.addEventListener("click", () => {
  if (document.body.classList.contains("sidebar-collapsed")) {
    setSidebarCollapsed(false);
    dom.searchInput.focus();
  }
});

try {
  if (localStorage.getItem(SIDEBAR_KEY) === "1") setSidebarCollapsed(true);
} catch {
  // storage unavailable: start expanded
}

initialize();
