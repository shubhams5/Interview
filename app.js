import { DEFAULT_STACK, SEARCH_DEBOUNCE_MS } from "./js/constants.js";
import { loadQuestionData } from "./js/data-loader.js";
import { getCategories, getScopedQuestionPool, getTopics } from "./js/filtering.js";
import { renderStacks, renderCategories, renderQuestions, renderLoadError } from "./js/rendering.js";
import { buildSearchIndex, normalizeQuery, searchRecords } from "./js/search.js";
import { clearViewState, getFavoriteIds, saveViewState, toggleFavorite, touchQuestionsLastViewed } from "./js/storage.js";
import { debounce, resolveQuestionId, toLabel, toQuestionAnswer } from "./js/utils.js";

const dom = {
  stackButtons: document.getElementById("stackButtons"),
  categoryButtons: document.getElementById("categoryButtons"),
  questionContainer: document.getElementById("questionContainer"),
  title: document.getElementById("title"),
  clearBtn: document.getElementById("clearBtn"),
  searchInput: document.getElementById("searchInput"),
  toggleCategoriesBtn: document.getElementById("toggleCategoriesBtn"),
  favoriteOnlyToggle: document.getElementById("favoriteOnlyToggle"),
  favoriteCount: document.getElementById("favoriteCount"),
  currentScope: document.getElementById("currentScope"),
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
  favoritesOnly: false,
  favoriteIds: new Set(),
};

function refreshFavoriteIds() {
  state.favoriteIds = new Set(getFavoriteIds());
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

  const searchResult = searchRecords(state.searchIndex, state.searchQuery);
  const allQuestionPool = state.questionData.map((item, itemIndex) => ({
    item,
    topic: item.topic,
    category: item.category,
    itemIndex,
    id: item.id,
  }));
  const scopedPool = getScopedQuestionPool(state.questionData, state.selectedStack, state.selectedCategory);
  const poolToRenderRaw = normalizeQuery(state.searchQuery) ? searchResult.records : state.favoritesOnly ? allQuestionPool : scopedPool;
  const poolToRender = state.favoritesOnly
    ? poolToRenderRaw.filter(({ id, item, topic, category, itemIndex }) => {
        const questionId = id || resolveQuestionId(item, topic, category, itemIndex ?? 0);
        return state.favoriteIds.has(questionId);
      })
    : poolToRenderRaw;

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

  renderQuestions({
    container: dom.questionContainer,
    titleEl: dom.title,
    selectedStack: state.selectedStack,
    selectedCategory: state.selectedCategory,
    searchQuery: state.searchQuery,
    favoritesOnly: state.favoritesOnly,
    scopedPool: state.favoritesOnly ? poolToRender : scopedPool,
    searchResult: state.favoritesOnly
      ? {
          ...searchResult,
          records: poolToRender,
        }
      : searchResult,
    toLabel,
    toQuestionAnswer,
    isFavorite: (questionId) => state.favoriteIds.has(questionId),
    onToggleFavorite: (questionId) => {
      toggleFavorite(questionId);
      refreshFavoriteIds();
      renderAll();
    },
  });

  const viewedIds = poolToRender.map(({ id, item, topic, category, itemIndex }) => id || resolveQuestionId(item, topic, category, itemIndex ?? 0));
  touchQuestionsLastViewed(viewedIds);

  dom.categoryButtons.classList.toggle("collapsed", !state.categoriesExpanded);
  dom.toggleCategoriesBtn.setAttribute("aria-expanded", String(state.categoriesExpanded));
  dom.toggleCategoriesBtn.textContent = state.categoriesExpanded ? "Collapse" : "Expand";

  dom.favoriteCount.textContent = String(state.favoriteIds.size);
  dom.favoriteOnlyToggle.checked = state.favoritesOnly;
  dom.currentScope.textContent = `Topic - ${state.selectedStack || "None"} | Category - ${state.selectedCategory || "All"}`;
}

function resetFilters() {
  state.selectedStack = DEFAULT_STACK;
  state.selectedCategory = "";
  state.searchQuery = "";
  dom.searchInput.value = "";
  state.favoritesOnly = false;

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
    refreshFavoriteIds();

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
  renderAll();
}, SEARCH_DEBOUNCE_MS);

dom.searchInput.addEventListener("input", (event) => {
  handleSearchInput(event.target.value);
});

dom.toggleCategoriesBtn.addEventListener("click", () => {
  state.categoriesExpanded = !state.categoriesExpanded;
  renderAll();
});

dom.favoriteOnlyToggle.addEventListener("change", (event) => {
  state.favoritesOnly = event.target.checked;
  renderAll();
});

dom.sidebarToggleBtn.addEventListener("click", () => {
  const isExpanded = dom.sidebarToggleBtn.getAttribute("aria-expanded") === "true";
  const nextExpanded = !isExpanded;
  dom.sidebarToggleBtn.setAttribute("aria-expanded", String(nextExpanded));
  document.body.classList.toggle("sidebar-collapsed", !nextExpanded);
});

initialize();
