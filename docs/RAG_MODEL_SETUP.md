# Model setup (local RAG)

## Defaults (no download)

| Piece | Default | Download |
|-------|---------|----------|
| FTS5 / BM25 | SQLite built-in | none |
| Embeddings | off | ~130MB BGE-small when enabled |
| Reranker | off | ~80MB MiniLM when enabled |
| LLM | Ollama/llama.cpp HTTP | your model (e.g. qwen2.5:3b) |

## Enable neural channels

```bash
pip install sentence-transformers
set RAG_EMBED_ENABLED=1
set RAG_RERANK_ENABLED=1
```

Then `POST /api/v1/models/activate` with `{"embed":true,"rerank":true}` (Bearer token).

First load downloads HuggingFace weights — user must consent.

Index vectors (incremental):

```http
POST /api/v1/knowledge/reindex-embeddings
Authorization: Bearer …
{"force": false}
```

Imports auto-index changed records when embedder ready. `force: true` rebuilds all.

## LLM

```bash
set RAG_LLM_BASE_URL=http://127.0.0.1:11434/v1
set RAG_LLM_MODEL=qwen2.5:3b
```

Works with Ollama OpenAI shim or llama.cpp server. No cloud key required for local path.
