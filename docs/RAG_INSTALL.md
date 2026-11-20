# Install local RAG sidecar

```bash
cd assistant/python-rag
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
pip install pytest   # optional
set RAG_TOKEN=ia-000000000000498c18e988a9a8325618
set RAG_DATA_DIR=%LOCALAPPDATA%\interview-assistant\rag
python -m app.main
```

Tauri: KB UI **Start sidecar** (needs Python; set `RAG_PYTHON` if not on PATH).

Tests:

```bash
cd assistant/python-rag
pytest -q
```

Prefer Python Ask: checkbox on RAG & Indexes tab (`ia.usePythonRag=1`).
