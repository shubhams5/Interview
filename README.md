# Interview Navigator

A lightweight interview question navigator and dataset workspace.

This project includes:

- A browser UI for browsing and searching interview questions
- Structured question datasets (v1 and v2 JSON)
- Utility scripts for building, migrating, importing, and syncing question data
- Source markdown interview notes grouped under a dedicated docs folder

## Project Structure

- `index.html`: Main UI entry page
- `app.js`: App bootstrap and UI wiring
- `styles.css`: UI styles
- `js/`: Frontend modules (filtering, rendering, search, storage, helpers)
- `data/`: Question datasets and schema files
- `docs/`: Interview markdown source documents
- `scripts/`: Node.js utility scripts
- `ponytail-main/`: Separate embedded project (left untouched)
- `assistant/`: Interview Assistant MVP (Vite React; Tauri shell when Rust installed)

## Quick Start

### 1) Serve the app locally

From project root:

```powershell
node scripts/serve.js
```

Open:

- http://localhost:4173

### 2) App data loading

The UI loads data from:

- `data/questions-v2-data.js` (window global)
- fallback fetch: `data/questions.v2.json`

## Scripts

Run all commands from project root.

### Build `questions.json` from markdown docs

```powershell
node scripts/build-qa-json.js
```

Input:

- `docs/*.md`

Output:

- `data/questions.json`

### Source of truth

`data/questions.v2.json` is the single source of truth. `data/questions-v2-data.js` is a generated mirror of it. Never edit the mirror by hand. `data/sort-order.json` defines the curated order. Every topic and category used in the data must be listed there, or the validator fails.

### Recommended order of commands

1. Add questions: `node scripts/importQuestions.js ...` (see below), or migrate from legacy JSON (rare).
2. Sort and sync the mirror: `node scripts/sort-questions-v2.js`
3. Validate: `node scripts/validate-questions-v2.js` (add `--json` for machine-readable output). Exits 1 on errors. Warnings never fail. CI runs it on every push and pull request (`.github/workflows/validate.yml`).

### Difficulty

Levels are `Easy`, `Medium` and `Hard`. Stored in the data only; the app does not show, filter or sort by difficulty. `data/difficulty-proposal.json` is the reviewed proposal, applied to the data with `node scripts/apply-difficulty.js` (`--dry-run` to preview). It refuses unknown ids, duplicate ids and values outside the three levels, writes nothing on error, backs up first, and re-syncs the mirror. It matches the 378-record baseline, so it errors on unknown ids after later deletions.

### Ids are frozen

A question's `id` is an opaque key. It is never recomputed when a question is moved, renamed or recategorised, so it can differ from the current topic/category. When two questions are merged, the deleted id goes into `data/id-aliases.json` as `{ "deletedId": "survivingId" }`. The app does not read this file (nothing is saved per question in the browser any more); it is a record of merges. The validator requires every alias target to exist and every alias source to be gone.

### Migrate v1 nested JSON to v2 flat records

```powershell
node scripts/migrate-questions-v2.js [--force]
```

Inputs/Outputs:

- Reads: `data/questions.json` (legacy, 130 questions. Not the full bank)
- Writes: `data/questions.v2.json`
- Writes: `data/questions-v2-data.js`

Safety:

- If `data/questions.v2.json` has more records than migrate would write, migrate refuses and exits with code 1.
- `--force` overrides that refusal. Nothing else changes.
- Before any overwrite, the existing file is copied to `data/backup/questions.v2.<timestamp>.json`.
- After a successful migrate, run `node scripts/sort-questions-v2.js`.

### Sync browser data file from v2 JSON

```powershell
node scripts/sync-questions-v2-data.js
```

Inputs/Outputs:

- Reads: `data/questions.v2.json`
- Writes: `data/questions-v2-data.js`

### Import additional question/answer pairs

```powershell
node scripts/importQuestions.js <input-file> [--topic=Topic_Name] [--category=Category_Name] [--dry-run]
```

Supported input formats:

- `.txt`
- `.md`
- `.pdf` (requires `pdf-parse`)
- `.docx` (requires `mammoth`)

Before writing, the merged data must pass the validator, except for the mirror and curated-order checks, which the sort step fixes. An import into an unlisted topic or category is refused with nothing written, so add it to `data/sort-order.json` first. Writes to `data/questions.v2.json` only (not the mirror). Before each write, the existing file is copied to `data/backup/`. `--dry-run` writes nothing. After an import, run `node scripts/sort-questions-v2.js`.

If needed:

```powershell
npm install pdf-parse mammoth
```

## Git Setup

If Git is installed:

```powershell
git init
git add .
git commit -m "Initial project structure"
```

A root `.gitignore` is already included.

## Notes

- The server script intentionally serves the project root so UI assets under `data/` and `js/` resolve correctly.
- Keep interview notes in `docs/` and generated datasets in `data/`.
