# Privacy review

**Scope:** tracked files that look employer-, customer-, or company-specific.  
**Constraints followed:** no git history rewrite; no file deletes without your OK.

Repo appears public and already contains product / employer interview material. This document inventories risk and recommended next actions. You decide what to move, redact, or history-scrub.

---

## Findings (tracked)

| File | Kind of content | Recommended action |
|------|-----------------|--------------------|
| `tensai-questions.json` | Employer product deep-dive Q&A (architecture, service names, ports, internal modules, vendors). High sensitivity. | Move to `private-data/` (or out of repo). Stop committing. After move, scrub history if repo stays public (see below). |
| `snr-questions.json` | Internal ServiceNow RAG project Q&A (repo paths, stack, “this repository” framing). High sensitivity. | Same as above. |
| `data/questions.v2.json` | Canonical KB. Mix of generic interview prep **and** employer/product answers (Tensai, Hexaware, ServiceNow RAG, resume walkthroughs, `snr-*` ids). High sensitivity. | Split: keep generic public rows; move employer rows into `private-data/*.json` and re-sync. Or make repo private. |
| `data/questions-v2-data.js` | Browser mirror of `questions.v2.json` (same payload). | Regenerate after split (`node scripts/sync-questions-v2-data.js`). Do not hand-edit. |
| `data/questions-data.js` | Older mirror of question data (likely overlaps sensitive rows). | Treat like v2 mirror; regenerate or remove from tracking once unused. |
| `data/questions.json` | Legacy question dump; may duplicate sensitive rows. | Audit; prefer single source (`questions.v2.json` + private packs). Untrack if obsolete. |
| `data/kb/records.jsonl` | Generated KB used by assistant. Contains same employer strings as v2. Tracked. | Keep as build artifact of public+private merge locally; consider untracking and generating in CI only, or ensure public clone only has redacted v2. |
| `assistant/public/kb/records.jsonl` | Vite copy of KB. Listed in `.gitignore` but **still tracked**. Same sensitive content. | `git rm --cached assistant/public/kb/records.jsonl` after you approve; rely on `kb:sync` to recreate locally. |
| `data/id-aliases.json` | Id remaps. Low direct sensitivity; may reference removed employer ids. | Keep; review if aliases leak old titles. |
| `data/sort-order.json` | Topic ordering. Low sensitivity unless topic labels are employer-specific. | Keep; skim labels. |
| `data/difficulty-proposal.json` | Editorial difficulty notes. Usually low. | Keep; skim. |
| `data/questions.schema.json` | Schema only. | Keep. |
| `docs/Melonleaf Backend Developer – Round 1 Interview Prep.md` | Named company interview prep. High. | Move to private storage or untrack; scrub history if public. |
| `docs/Melonleaf Round 1 – Coding Questions and Answers.md` | Named company coding prep. High. | Same. |
| `docs/13_301io_Interview_QA_Crash_Course.md` | Named company crash course. High. | Same. |
| `docs/1_First_Round_Intro.md` | Intro scripts including employer/product narrative. Medium–high. | Redact product/employer names or move private. |
| `docs/2_Current_Project.md` | Current-project interview deep dive (enterprise IT platform narrative). Medium–high even when product name omitted. | Redact identifying detail or move private. |
| `docs/12_HR_Round.md` | HR prep; may cite employers. Medium. | Redact personal/employer specifics. |
| `docs/0_First_Round_Interview_Stratergy.md` | Strategy; may reference employers. Medium. | Skim and redact. |
| `docs/DATA_REVIEW.md` | Internal KB editorial decisions (counts, id moves). Low–medium. | Keep or trim examples that quote sensitive Q text. |
| `assistant/python-rag/tests/fixtures/kb_frozen.jsonl` | Frozen KB fixture including Tensai / resume / `snr-*` rows. Medium (test-only). | Prefer synthetic fixtures without employer names over time. |
| Other `docs/*` tech notes (`4_Node_Javascript.md`, RAG docs, etc.) | Mostly generic. | No action unless a grepped name appears. |

**Not deleted / not history-rewritten by this step.** Sensitive files remain tracked until you choose an action.

---

## What Step 11 added (safe, forward-looking)

1. **`private-data/`** — gitignored. Drop optional `*.json` / `*.jsonl` question packs and `terms.txt` here.
2. **`assistant/scripts/kb_sync.mjs`** — merges `private-data` packs into `data/kb/records.jsonl` (and public copy). Works when folder absent.
3. **`scripts/sync-questions-v2-data.js`** — same optional merge into `questions-v2-data.js`.
4. **`scripts/privacy-scan.mjs`** — fails CI/local if tracked files contain terms from `private-data/terms.txt`. Skips when file missing.
5. **`docs/privacy-terms.example.txt`** — template for terms list (placeholders only).

### Local private pack

```bash
mkdir private-data
# Move or copy employer-only questions (v2-shaped array or { "questions": [...] } or jsonl)
# e.g. private-data/employer.json

cd assistant
npm run kb:sync
# navigator mirror:
node ../scripts/sync-questions-v2-data.js
```

### Local privacy scan

```bash
cp docs/privacy-terms.example.txt private-data/terms.txt
# edit real terms (employer, product, customer codenames)
node scripts/privacy-scan.mjs
```

CI runs the scan **only if** `private-data/terms.txt` is present (e.g. self-hosted runner with secrets checkout). Public GitHub clones skip it.

---

## Confirmed ignores

| Pattern | Status |
|---------|--------|
| `.env`, `.env.*` | Ignored (`.env.example` allowed) |
| `**/llm_secrets.json` | Ignored |
| `private-data/` | Ignored (this step) |
| `assistant/public/kb/records.jsonl` | In `.gitignore` but file may still be tracked — untrack when you approve |

---

## Instructions you may run later (not executed here)

### A. Make the GitHub repository private

1. GitHub → repo **Settings** → **General** → **Danger Zone** → **Change repository visibility** → **Private**.
2. Confirm collaborators still need access.
3. Optional: disable GitHub Pages / package publishing if enabled.

### B. Remove already-committed paths from history (`git filter-repo`)

**Warning:** rewrites history. Coordinate with anyone who cloned. Prefer making the repo private first if unsure.

1. Install: https://github.com/newren/git-filter-repo  
2. Fresh clone (backup):

```bash
git clone --mirror <YOUR_REPO_URL> interview-mirror.git
cd interview-mirror.git
```

3. Drop sensitive paths (examples — edit list to match your choices):

```bash
git filter-repo \
  --path tensai-questions.json \
  --path snr-questions.json \
  --path "docs/Melonleaf Backend Developer – Round 1 Interview Prep.md" \
  --path "docs/Melonleaf Round 1 – Coding Questions and Answers.md" \
  --path docs/13_301io_Interview_QA_Crash_Course.md \
  --invert-paths
```

4. For content still inside `data/questions.v2.json`, filter-repo path removal is not enough — redact the file in a normal commit **or** use `--replace-text` with a expressions file. Safer: rewrite v2 to generic-only in a new commit, then filter-repo remove old blobs if required.

5. Force-push mirror (only when intentional):

```bash
git push --force --all
git push --force --tags
```

6. Ask every collaborator to re-clone (no pull/rebase onto rewritten history).

### C. Untrack generated public KB (no history rewrite)

```bash
git rm --cached assistant/public/kb/records.jsonl
# commit when you approve
```

---

## Follow-ups (your call)

- Approve untracking `assistant/public/kb/records.jsonl`.
- Decide which of `tensai-questions.json`, `snr-questions.json`, Melonleaf/301io docs, and employer rows in `questions.v2.json` move to `private-data/` vs stay after repo is private.
- Whether to run `git filter-repo` at all.
