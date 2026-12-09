import { NAV_GROUPS, NAV_ICONS, NAV_ICON_FALLBACK, NAV_LOGOS } from "./constants.js";
import { renderInline, renderMarkdown } from "./markdown.js";
import { normalizeQuery } from "./search.js";
import { createHighlighter, formatCodeForDisplay, setText } from "./utils.js";

async function copyWithFeedback(button, text, label) {
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = "Copied";
  } catch {
    button.textContent = "Copy failed";
  }
  window.setTimeout(() => {
    button.textContent = label;
  }, 1200);
}

// Copy buttons inside markdown code blocks (markdown.js emits the markup, no handlers).
function wireCopyButtons(root) {
  root.querySelectorAll(".md-copy-btn").forEach((button) => {
    button.addEventListener("click", () => copyWithFeedback(button, button.closest(".md-code").querySelector("code").textContent, "Copy"));
  });
}

function createFilterButton(value, text, isActive, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `filter-btn${isActive ? " active" : ""}`;
  button.dataset.value = value;
  button.textContent = text;
  button.setAttribute("aria-pressed", String(isActive));
  button.addEventListener("click", onClick);
  return button;
}

const NAV_GROUP_OF = new Map(NAV_GROUPS.flatMap((group, index) => group.map((topic) => [topic, index])));

export function renderStacks({ container, topics, selectedStack, toLabel, onSelectStack }) {
  container.innerHTML = "";

  let previousGroup = null;
  topics.forEach((stack) => {
    const group = NAV_GROUP_OF.get(stack) ?? NAV_GROUPS.length;
    if (previousGroup !== null && group !== previousGroup) {
      const divider = document.createElement("div");
      divider.className = "nav-divider";
      container.appendChild(divider);
    }
    previousGroup = group;

    const isActive = selectedStack === stack;
    const button = document.createElement("button");
    button.type = "button";
    button.className = `nav-item${isActive ? " active" : ""}`;
    button.dataset.value = stack;
    button.title = toLabel(stack);
    button.setAttribute("aria-pressed", String(isActive));
    const icon = NAV_LOGOS[stack] || `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NAV_ICONS[stack] || NAV_ICON_FALLBACK}</svg>`;
    button.innerHTML = `<span class="nav-icon">${icon}</span><span class="nav-label"></span>`;
    button.querySelector(".nav-label").textContent = toLabel(stack);
    button.addEventListener("click", () => onSelectStack(stack));
    container.appendChild(button);
  });
}

export function renderCategories({ container, categories, selectedCategory, toLabel, onSelectCategory }) {
  container.innerHTML = "";

  if (!categories.length) {
    const disabledButton = createFilterButton("", "No categories", false, () => {});
    disabledButton.disabled = true;
    container.appendChild(disabledButton);
    return;
  }

  const allButton = createFilterButton("", "All", selectedCategory === "", () => onSelectCategory(""));
  container.appendChild(allButton);

  categories.forEach((category) => {
    const button = createFilterButton(category, toLabel(category), selectedCategory === category, () => onSelectCategory(category));
    container.appendChild(button);
  });
}

// Masonry in row order: each card goes to the shorter column, so Q3 sits under Q1 when Q1 is shorter than Q2.
// ponytail: placed once at render; expanding a follow-up later does not rebalance columns.
const narrowScreen = window.matchMedia("(max-width: 900px)");
let laidOut = null;

function layoutCards(container, cards) {
  const cols = Array.from({ length: narrowScreen.matches ? 1 : 2 }, () => {
    const col = document.createElement("div");
    col.className = "question-col";
    return col;
  });
  container.replaceChildren(...cols);
  if (cols.length === 1) {
    cols[0].append(...cards);
  } else {
    // Batch-measure in one reflow instead of reading offsetHeight per card (avoids N forced layouts).
    cols[0].append(...cards);
    const heights = cards.map((card) => card.offsetHeight);
    const frags = cols.map(() => document.createDocumentFragment());
    const colHeights = [0, 0];
    cards.forEach((card, i) => {
      const target = colHeights[1] < colHeights[0] ? 1 : 0;
      frags[target].appendChild(card);
      colHeights[target] += heights[i];
    });
    cols.forEach((col, i) => col.replaceChildren(frags[i]));
  }
  laidOut = { container, cards };
}

const SEARCH_RENDER_LIMIT = 40;

narrowScreen.addEventListener("change", () => laidOut && layoutCards(laidOut.container, laidOut.cards));

export function renderQuestions({ container, titleEl, selectedStack, selectedCategory, searchQuery, pool, searchTokens, toLabel, toQuestionAnswer }) {
  laidOut = null;
  container.innerHTML = "";

  if (!selectedStack) {
    titleEl.textContent = "Choose a stack to begin";
    container.innerHTML = '<div class="empty-state">Pick a tech stack from the sidebar to load interview questions.</div>';
    return;
  }

  const normalizedSearch = normalizeQuery(searchQuery);
  const highlightTokens = (searchTokens || []).filter((token) => token.length >= 2);
  const highlighter = normalizedSearch && highlightTokens.length ? createHighlighter(highlightTokens) : null;

  const isCapped = Boolean(normalizedSearch) && pool.length > SEARCH_RENDER_LIMIT;
  const poolToRender = isCapped ? pool.slice(0, SEARCH_RENDER_LIMIT) : pool;

  titleEl.textContent = normalizedSearch
    ? isCapped
      ? `Search Results - top ${SEARCH_RENDER_LIMIT} of ${pool.length} matches (type more to narrow)`
      : `Search Results - ${pool.length} match(es)`
    : selectedCategory
      ? `${toLabel(selectedStack)} - ${toLabel(selectedCategory)}`
      : `${toLabel(selectedStack)} - All Categories`;

  if (!pool.length) {
    container.innerHTML = normalizedSearch ? '<div class="empty-state">No matching results for your search.</div>' : '<div class="empty-state">No questions available for this filter.</div>';
    return;
  }

  // Flat list in curated order (pool is already sorted); no category headings.
  const cards = [];
  poolToRender.forEach(({ item, topic, category, id }, index) => {
    const qa = toQuestionAnswer(item);
    const questionId = id || qa.id;

    const card = document.createElement("article");
    card.className = "question-card";

    const cardTop = document.createElement("div");
    cardTop.className = "card-top-row";

    const questionLabel = document.createElement("p");
    questionLabel.className = "question-label";
    questionLabel.textContent = `Question ${index + 1}`;

    cardTop.appendChild(questionLabel);

    const questionText = document.createElement("p");
    questionText.className = "question-text";
    questionText.innerHTML = renderInline(qa.question, highlighter);

    // Topic and category only in search mode (results span topics); otherwise the title and headings carry them.
    const metadataLine = document.createElement("p");
    metadataLine.className = "question-metadata";
    setText(metadataLine, `${toLabel(topic)} • ${toLabel(category)}`, highlighter);

    const companyLine = document.createElement("p");
    companyLine.className = "company-metadata";
    setText(companyLine, qa.companies.join(" • "), highlighter);

    const detailsWrap = document.createElement("div");
    detailsWrap.className = "card-details";

    card.appendChild(cardTop);
    card.appendChild(questionText);
    if (normalizedSearch) {
      card.appendChild(metadataLine);
    }
    if (qa.companies.length) {
      card.appendChild(companyLine);
    }

    const shouldRenderAnswer = !(qa.answerIsCode && qa.codeExamples.length);
    if (shouldRenderAnswer) {
      const answerLabel = document.createElement("p");
      answerLabel.className = "answer-label";
      answerLabel.textContent = "Answer";

      const answerText = document.createElement("div");
      answerText.className = "answer-text md";
      answerText.innerHTML = renderMarkdown(qa.answer, highlighter);
      wireCopyButtons(answerText);

      detailsWrap.appendChild(answerLabel);
      detailsWrap.appendChild(answerText);
    }

    if (qa.codeExamples.length) {
      const codeSection = document.createElement("section");
      codeSection.className = "card-section";

      const codeTitle = document.createElement("p");
      codeTitle.className = "answer-label";
      codeTitle.textContent = `Code Examples (${qa.codeExamples.length})`;

      const codeBody = document.createElement("div");
      codeBody.className = "code-list";

      qa.codeExamples.forEach((example, codeIndex) => {
        const codeItem = document.createElement("article");
        codeItem.className = "code-example";

        const codeTitleRow = document.createElement("div");
        codeTitleRow.className = "code-title-row";

        const codeIndexBadge = document.createElement("span");
        codeIndexBadge.className = "code-index-badge";
        codeIndexBadge.textContent = `Example ${codeIndex + 1}`;

        const codeTitle = document.createElement("p");
        codeTitle.className = "code-title";
        codeTitle.textContent = example.title;

        const codeHeader = document.createElement("div");
        codeHeader.className = "code-header";

        const codeLang = document.createElement("span");
        codeLang.className = "code-language";
        codeLang.textContent = example.language;

        const codeDesc = document.createElement("p");
        codeDesc.className = "code-description";
        codeDesc.textContent = example.description;

        const pre = document.createElement("pre");
        pre.className = "code-block";
        const code = document.createElement("code");
        const formattedCode = formatCodeForDisplay(example.code, example.language);
        code.textContent = formattedCode;
        pre.appendChild(code);

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "copy-code-btn";
        copyBtn.textContent = "Copy Code";
        copyBtn.addEventListener("click", () => copyWithFeedback(copyBtn, formattedCode, "Copy Code"));

        codeTitleRow.appendChild(codeIndexBadge);
        codeTitleRow.appendChild(codeTitle);
        codeItem.appendChild(codeTitleRow);
        codeHeader.appendChild(codeLang);
        codeHeader.appendChild(copyBtn);

        codeItem.appendChild(codeHeader);
        codeItem.appendChild(pre);
        if (example.description) {
          codeItem.appendChild(codeDesc);
        }
        codeBody.appendChild(codeItem);
      });

      codeSection.appendChild(codeTitle);
      codeSection.appendChild(codeBody);
      detailsWrap.appendChild(codeSection);
    }

    if (qa.followUpQuestions.length) {
      const followSection = document.createElement("section");
      followSection.className = "card-section";

      const followTitle = document.createElement("button");
      followTitle.type = "button";
      followTitle.className = "section-toggle-btn";
      followTitle.setAttribute("aria-expanded", "false");
      followTitle.textContent = `Follow-up Questions (${qa.followUpQuestions.length})`;

      const followBody = document.createElement("div");
      followBody.className = "section-body";

      qa.followUpQuestions.forEach((follow) => {
        const itemWrap = document.createElement("article");
        itemWrap.className = "followup-item";

        const qBtn = document.createElement("button");
        qBtn.type = "button";
        qBtn.className = "followup-toggle";
        qBtn.setAttribute("aria-expanded", "false");
        qBtn.textContent = `▶ ${follow.question}`;

        const answer = document.createElement("div");
        answer.className = "followup-answer";
        answer.textContent = follow.answer;

        qBtn.addEventListener("click", () => {
          const expanded = qBtn.getAttribute("aria-expanded") === "true";
          qBtn.setAttribute("aria-expanded", String(!expanded));
          qBtn.textContent = `${expanded ? "▶" : "▼"} ${follow.question}`;
          answer.classList.toggle("open", !expanded);
        });

        itemWrap.appendChild(qBtn);
        itemWrap.appendChild(answer);
        followBody.appendChild(itemWrap);
      });

      followTitle.addEventListener("click", () => {
        const expanded = followTitle.getAttribute("aria-expanded") === "true";
        followTitle.setAttribute("aria-expanded", String(!expanded));
        followBody.classList.toggle("open", !expanded);
      });

      followSection.appendChild(followTitle);
      followSection.appendChild(followBody);
      detailsWrap.appendChild(followSection);
    }

    card.appendChild(detailsWrap);
    cards.push(card);
  });
  layoutCards(container, cards);
}

export function renderLoadError({ titleEl, container, error }) {
  titleEl.textContent = "Unable to load question bank";
  const message = document.createElement("div");
  message.className = "empty-state";
  message.textContent = error.message;
  container.replaceChildren(message);
}
