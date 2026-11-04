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

### Migrate v1 nested JSON to v2 flat records

```powershell
node scripts/migrate-questions-v2.js
```

Inputs/Outputs:

- Reads: `data/questions.json`
- Writes: `data/questions.v2.json`
- Writes: `data/questions-v2-data.js`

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
