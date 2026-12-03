# Data Review

**Status: approved and applied.** Decisions: 378 records are the baseline (the 137 `First Round Intro / Opening` records in `HEAD` are not restored). Ids are frozen. All section 1 moves, pairs 1, 2, 4, 5, 10, and all three splits are applied. 376 records now. Merged-away ids are in `data/id-aliases.json`. The text below is the original proposal.


## Baseline

- Source: working copy of `data/questions.v2.json`, 378 records, 17 topics, 50 topic/category groups.
- **Open discrepancy:** the committed `HEAD` version has 515 records. 137 of them are missing from the working copy, all under `First Round Intro / Opening (first 5 minutes)` (for example "Tell me about yourself."). This review covers the 378 records only. Decide whether those 137 are restored before acting on this report.
- Review method: every question was read by category, plus the validator's near-duplicate warnings and a manual pass for placement and overlap.

## 1. Misplaced questions

| Question | Current | Proposed | Why |
|---|---|---|---|
| How should you explain a coding solution in an interview? | Coding / JavaScript Coding | First Round Strategy / Interview Behavior | Interview technique, not a coding question. |
| Which coding problems should you prepare? | Coding / JavaScript Coding | First Round Strategy / Interview Behavior | Preparation advice. |
| Which systems should you prepare to design? | System Design / Design Framework | First Round Strategy / Interview Behavior | Preparation advice, same kind as the coding one above. Keep in Design Framework if you prefer. |
| How would you build a React JSON Table with Context API? | Coding / Utilities | Coding / UI Exercises (new, see section 3) | React exercise, not a utility. |
| Context API vs Redux? | React / Hooks and Optimization | React / State Management | A state-management comparison. |
| How do you handle errors and logging in Node.js? | Node js / Authentication and Operations | Node js / Node Backend Core | Not authentication. |
| How do you handle sudden production API slowdown? | Node js / Authentication and Operations | Node js / Node Backend Core | Operations, not authentication. |
| REST vs GraphQL? | System Design / Architecture Scenarios | Node js / API Design and Security | API style, not a design scenario. |
| What are Query, Mutation and Subscription in GraphQL? | System Design / Architecture Scenarios | Node js / API Design and Security | Same as above. |
| What is Apollo used for? | System Design / Architecture Scenarios | Node js / API Design and Security | Same as above. |
| Docker vs Kubernetes? | Docker / Docker Basics | DevOps / Kubernetes Core | Compares two tools; the answer is about orchestration. Medium confidence. |
| How do you use Redis for caching? | System Design / Scalability and Reliability | Node js / Caching | Caching implementation. Medium confidence. |

Lower confidence, not proposed for move: "What are callbacks in Node.js?" (Node js / Node Runtime) reads like a JavaScript concept. Leave it unless you want it moved.

**Approve:** all items in this table. Items with "Medium confidence" can be skipped.

## 2. Near-duplicate pairs

Pairs 1, 2 and 4 come from the brief. Pairs 3, 5, 6, 7, 8 and 9 come from the validator's `near-duplicate` warnings. Pair 10 was found in review. The validator flags a pair when token overlap is at least 0.8, or one question contains the other. It misses pairs with lower overlap.

| # | Pair | Recommendation | Reason |
|---|---|---|---|
| 1 | SSR vs SSG? / SSR vs CSR vs SSG vs ISR? | Rewrite "SSR vs SSG?" to "When would you choose SSR over SSG?" | The longer question covers the pair. Rewording keeps the two distinct. |
| 2 | Find second highest salary. / Find the second highest salary using a window function. | Rewrite the first to "Find the second highest salary with a subquery." | Different techniques for the same task. Keeping both is useful. |
| 3 | Reverse a string. / Reverse a string without reverse(). | Keep both | The second is a constrained variant. |
| 4 | What is rolling update? (CI/CD) / Rolling update vs recreate? (Kubernetes) | Merge: move the CI/CD answer into the Kubernetes item and delete the CI/CD item | The CI/CD item is a definition the Kubernetes item already covers. |
| 5 | ConfigMap vs Secret? / ConfigMap vs Secret vs Ingress? | Rewrite the second to "Ingress vs Service?" | Ingress is not a config store, so the three-way comparison is confused. |
| 6 | Implement debounce. / Implement debounced search that calls an API after 500ms. | Keep both | Utility function vs a search feature. |
| 7 | Why microservices for this system? / Why Microservices? | Keep both | Project-specific vs general. Validator false positive. |
| 8 | What is useEffect used for? / What is useEffect cleanup used for? | Keep both | Purpose vs cleanup. Validator false positive. |
| 9 | What is Redux? / What is Redux middleware? | Keep both | Concept vs subtopic. Validator false positive. |
| 10 | What are streams in Node.js? (Node Backend Core) / What are Streams and Buffers? (Node Runtime) | Merge: keep "Streams and Buffers", delete the other | Same question, found in review. The validator missed it (token overlap 0.43). |

**Approve:** pairs 1, 2, 4, 5 and 10. Pairs 3, 6, 7, 8 and 9 stay as they are.

Note: rewording a question changes the normalized text. Under the current id scheme that could change the id. See section 4.

## 3. Oversized categories (more than 15 questions)

Three categories are over 15. Two were named in the brief. The third, `Coding / React Coding` (17), was found by the scan.

### 3a. React / Hooks and Optimization (37, split into 5 new categories and 2 existing)

| New category | Count | Questions |
|---|---|---|
| React / Hooks Fundamentals | 10 | What are React Hooks? · Rules of Hooks · Can you call Hooks conditionally? · Why useState? · useState lazy initial state · Update object or array in useState immutably · useState vs useReducer · When should you use useReducer? · useId · useImperativeHandle |
| React / Effects | 8 | What is useEffect used for? · Dependency array · Omit a dependency · Cleanup · Avoid infinite loops · setState in useEffect without deps · Fetch data correctly with useEffect · useEffect vs useLayoutEffect |
| React / Refs | 4 | Why useRef? · useRef vs useState · Store a previous value with useRef · useRef(null) vs createRef() |
| React / Custom Hooks | 5 | What is a custom Hook? · Write useToggle · Write useLocalStorage · Write useDebounce · Share logic between class and function components |
| React / Optimization | 7 | Why useMemo? · Why useCallback? · useMemo vs useCallback · Do you need them everywhere? · React.memo · Optimize React performance · Core Web Vitals |
| React / State and Props (existing) | +2 | What is useContext? · When should you avoid useContext? |
| React / State Management (existing) | +1 | Context API vs Redux? |

### 3b. Node js / Authentication and Operations (23, split into 4 categories)

| New category | Count | Questions |
|---|---|---|
| Node js / Sessions and Cookies | 8 | Authentication vs Authorization? · Authentication vs session vs token · HTTP cookies · Secure, HttpOnly, SameSite · Cookies vs localStorage · Session-based login · Typical login API · Remember me |
| Node js / Security (existing) | +2 | CSRF · XSS |
| Node js / JWT and OAuth | 11 | JWT structure · JWT flow · JWT end-to-end · JWT claims · Where to store JWT · Access vs refresh token · Revoke JWTs · alg:none risk · JWT vs session cookies · Bearer authentication · OAuth2 |
| Node js / Node Backend Core (existing) | +2 | Errors and logging in Node.js · Sudden production API slowdown |

### 3c. Coding / React Coding (17, split into 2 new categories)

| New category | Count | Questions |
|---|---|---|
| Coding / Data Fetching Exercises | 8 | Fetch an API and display in a table · Fetch with Context and render a table · Why Context for API data · Prevent multiple API calls in useEffect · Fetch with Redux Toolkit · Fetch with Zustand · Debounced search · Write useFetch |
| Coding / UI Exercises | 9 | Search filter over a table · Sort a table · Client vs server pagination · Infinite scroll · Theme switching with Context · Todo CRUD in React · Modal · Dynamic form from JSON schema · How would you build a React JSON Table with Context API? (moved from Utilities) |
| Coding / Utilities (existing) | +1 | Convert a flat JSON list into a nested tree (moved from React Coding) |

**Approve:** all three splits, or name the ones you want changed.

### 3d. New `data/sort-order.json` entries

Applied only after approval. The `categoryOrder` lists change as follows. Every other entry is unchanged.

```json
"React": ["React Core", "State and Props", "State Management", "Hooks Fundamentals", "Effects", "Refs", "Custom Hooks", "Optimization"],
"Node js": ["Node Runtime", "Node Backend Core", "HTTP Fundamentals", "API Design and Security", "Sessions and Cookies", "Security", "JWT and OAuth", "Caching"],
"Coding": ["JavaScript Coding", "Utilities", "Data Fetching Exercises", "UI Exercises", "Redux Coding", "Zustand Coding", "Node Coding", "SQL Coding", "Debugging"]
```

Removed: `React / Hooks and Optimization`, `Node js / Authentication and Operations`, `Coding / React Coding`.

Also needed in the same change:

- `questionOrder` has two entries for the removed categories: `Node js / Authentication and Operations` (23 questions) and `React / Hooks and Optimization` (37 questions). Each list must be split across the new categories, keeping the order. The validator will flag any missing entries.
- Misplaced moves in section 1 target categories that already have `categoryOrder` entries (`First Round Strategy / Interview Behavior`, `Node js / API Design and Security`, `DevOps / Kubernetes Core`, `Node js / Caching`). No new entries needed for them.

## 4. Id impact

Ids are generated from topic slug, category slug and a hash of topic, category and normalized question text (`buildStableId` in `scripts/migrate-questions-v2.js` and `scripts/importQuestions.js`). Consequences:

- **Moving a question to another category changes its id.** The category slug and hash both change.
- **Splitting a category changes the id of every question in it**, even when only the category name differs.
- **Rewording a question changes its hash.** The id changes only if it is regenerated. Stored ids do not change on edit.
- Changes to ids break localStorage: favorites, notes, revision status and last-viewed are all keyed by id.

Affected by the proposals above, counting each record once:

- 87 records change category (section 1 single moves, plus every record in the three split categories, including the React JSON table question moved from Utilities and the nested-tree question moved out of React Coding).
- 3 questions rewritten (pairs 1, 2 and 5). Their ids change only if they are regenerated.
- 2 questions deleted by merge (pairs 4 and 10). Each needs an alias to its survivor.

Total: 92 ids affected under regeneration. Under "freeze ids" none change.

Evidence already in the data: one record, "What questions do you have for the interviewer?", sits in `HR Behavioral / Questions for Interviewer` but its id still carries the old slug `hr-behavioral-motivation-and-fit-1t0s2vw`. It was moved without regenerating the id. Every other record's id matches its current category. This is a small example of the drift that the freeze-ids approach avoids.

### Recommended approach: freeze ids

Do not regenerate ids on move, split or rename. Keep the stored `id` as an opaque key. The slugs inside it are labels only. This avoids every migration below and keeps the existing localStorage data valid.

Enforce it with a validator rule: ids must be unique, and must not be recomputed by any script.

### Alternative: `idAliases` (only needed for merges and deletions)

If ids must change, or if records are merged or deleted:

1. Add `data/id-aliases.json`: a map `{ "old-id": "new-id" }`. For a merge, map the deleted id to the surviving id.
2. Resolve chains at load time, so `A -> B` and `B -> C` give `A -> C`. Reject cycles. The validator can check this.
3. On startup, before the first render, run a one-time migration keyed by a version marker in localStorage (for example `interview-handbook:id-migration = 1`):
   - **Favorites** (`interview-handbook:favorites`, an array of ids): map each id, dedupe, write back.
   - **Question meta** (`interview-handbook:question-meta`, keyed by id): for each old key, move its entry to the new key. If both exist, keep the entry with the newer `lastViewed` and keep any non-empty note. Revision status and `lastReviewed` come along with the entry.
   - **View state**: no ids stored, nothing to do.
4. Orphans (ids with no alias and no matching record) stay in storage but are not shown. Do not delete them silently.
5. Unit-test the migration with a fake localStorage, as in the existing tests.

**Approve:** nothing yet. Choose between "freeze ids" (recommended) and "idAliases" before any data move.

## 5. Decisions needed

- [ ] Restore the 137 records in `HEAD` that are missing from the working copy?
- [ ] Section 1: approve the misplaced moves (or name the ones to skip).
- [ ] Section 2: approve merges and rewrites for pairs 1, 2, 4, 5, 10.
- [ ] Section 3: approve the three splits.
- [ ] Section 4: choose "freeze ids" or "idAliases".
