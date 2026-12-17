# Install local RAG sidecar

```bash
cd assistant/python-rag
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
pip install pytest   # optional
set RAG_TOKEN=<your-secret>   # required; sidecar refuses empty token
set RAG_DATA_DIR=%LOCALAPPDATA%\interview-assistant\rag
python -m app.main
```

`RAG_TOKEN` required. Desktop app generates per-install token under app data. Old hard-coded default is compromised — never reuse.

Tauri: KB UI **Start sidecar** (needs Python; set `RAG_PYTHON` if not on PATH).

Tests:

```bash
cd assistant/python-rag
pytest -q
```

Prefer Python Ask: checkbox on RAG & Indexes tab (`ia.usePythonRag=1`).
