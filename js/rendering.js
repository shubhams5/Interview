import { normalizeQuery } from "./search.js";
import { createHighlighter, formatCodeForDisplay } from "./utils.js";

function createFilterButton(value, text, isActive, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `filter-btn${isActive ? " active" : ""}`;
  button.dataset.value = value;
  button.textContent = text;
  button.addEventListener("click", onClick);
  return button;
}

export function renderStacks({ container, topics, selectedStack, toLabel, onSelectStack }) {
  container.innerHTML = "";

  topics.forEach((stack) => {
    const button = createFilterButton(stack, toLabel(stack), selectedStack === stack, () => onSelectStack(stack));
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

export function renderQuestions({ container, titleEl, selectedStack, selectedCategory, searchQuery, favoritesOnly, scopedPool, searchResult, toLabel, toQuestionAnswer, isFavorite, onToggleFavorite }) {
  container.innerHTML = "";

  if (!selectedStack) {
    titleEl.textContent = "Choose a stack to begin";
    container.innerHTML = '<div class="empty-state">Pick a tech stack from the sidebar to load interview questions.</div>';
    return;
  }

  const normalizedSearch = normalizeQuery(searchQuery);
  const poolToRender = normalizedSearch ? searchResult.records : scopedPool;
  const highlighter = createHighlighter(searchResult.tokens || []);

  titleEl.textContent = normalizedSearch ? `Search Results - ${poolToRender.length} match(es)` : favoritesOnly ? `Starred Questions - ${poolToRender.length}` : selectedCategory ? `${toLabel(selectedStack)} - ${toLabel(selectedCategory)}` : `${toLabel(selectedStack)} - All Categories`;

  if (!poolToRender.length) {
    container.innerHTML = normalizedSearch ? '<div class="empty-state">No matching results for your search.</div>' : '<div class="empty-state">No questions available for this filter.</div>';
    return;
  }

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

    const topRight = document.createElement("div");
    topRight.className = "card-top-right";

    const difficultyBadge = document.createElement("span");
    const difficultyClass = getDifficultyClass(qa.difficulty);
    difficultyBadge.className = `difficulty-badge ${difficultyClass}`;
    difficultyBadge.textContent = getDifficultyLabel(qa.difficulty);

    const starBtn = document.createElement("button");
    starBtn.type = "button";
    starBtn.className = `star-btn${isFavorite(questionId) ? " active" : ""}`;
    starBtn.setAttribute("aria-label", isFavorite(questionId) ? "Unfavorite question" : "Favorite question");
    starBtn.textContent = isFavorite(questionId) ? "★" : "☆";
    starBtn.addEventListener("click", () => {
      onToggleFavorite(questionId);
    });

    topRight.appendChild(difficultyBadge);
    topRight.appendChild(starBtn);
    cardTop.appendChild(questionLabel);
    cardTop.appendChild(topRight);

    const questionText = document.createElement("p");
    questionText.className = "question-text";
    questionText.innerHTML = normalizedSearch ? highlighter(qa.question) : qa.question;

    const metadataLine = document.createElement("p");
    metadataLine.className = "question-metadata";
    const metadataBits = [toLabel(topic), toLabel(category)];
    if (qa.tags.length) {
      metadataBits.push(qa.tags.join(", "));
    }
    const metadataText = metadataBits.join(" • ");
    metadataLine.innerHTML = normalizedSearch ? highlighter(metadataText) : metadataText;

    const companyLine = document.createElement("p");
    companyLine.className = "company-metadata";
    companyLine.innerHTML = normalizedSearch ? highlighter(qa.companies.join(" • ")) : qa.companies.join(" • ");

    const detailsWrap = document.createElement("div");
    detailsWrap.className = "card-details";

    card.appendChild(cardTop);
    card.appendChild(questionText);
    card.appendChild(metadataLine);
    if (qa.companies.length) {
      card.appendChild(companyLine);
    }

    const shouldRenderAnswer = !(qa.answerIsCode && qa.codeExamples.length);
    if (shouldRenderAnswer) {
      const answerLabel = document.createElement("p");
      answerLabel.className = "answer-label";
      answerLabel.textContent = "Answer";

      const answerText = document.createElement("p");
      answerText.className = "answer-text";
      answerText.innerHTML = normalizedSearch ? highlighter(qa.answer) : qa.answer;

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
        copyBtn.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(formattedCode);
            copyBtn.textContent = "Copied";
            window.setTimeout(() => {
              copyBtn.textContent = "Copy Code";
            }, 1200);
          } catch {
            copyBtn.textContent = "Copy failed";
            window.setTimeout(() => {
              copyBtn.textContent = "Copy Code";
            }, 1200);
          }
        });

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

    container.appendChild(card);
  });
}

export function renderLoadError({ titleEl, container, error }) {
  titleEl.textContent = "Unable to load question bank";
  container.innerHTML = `<div class="empty-state">${error.message}</div>`;
}

function getDifficultyClass(value) {
  const normalized = String(value || "").toLowerCase();
  if (normalized === "easy" || normalized === "basic") {
    return "easy";
  }

  if (normalized === "medium" || normalized === "intermediate") {
    return "medium";
  }

  if (normalized === "hard" || normalized === "advanced") {
    return "hard";
  }

  return "unknown";
}

function getDifficultyLabel(value) {
  const normalized = String(value || "").toLowerCase();
  if (!normalized) {
    return "Unknown";
  }

  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}
