"""
Hermetic backend launcher for CI smoke (RAG_E2E_FAKE=1).

Prints one READY line on stdout, then serves until killed:
  E2E_READY base_url=http://127.0.0.1:PORT token=... data_dir=...
"""

from __future__ import annotations

import os
import socket
import tempfile
from pathlib import Path


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def main() -> None:
    port = int(os.environ.get("RAG_PORT") or _free_port())
    token = (os.environ.get("RAG_TOKEN") or "").strip() or "e2e-hermetic-token"
    data = (os.environ.get("RAG_DATA_DIR") or "").strip()
    if not data:
        data = tempfile.mkdtemp(prefix="rag-e2e-")
    Path(data).mkdir(parents=True, exist_ok=True)

    os.environ["RAG_HOST"] = "127.0.0.1"
    os.environ["RAG_PORT"] = str(port)
    os.environ["RAG_TOKEN"] = token
    os.environ["RAG_DATA_DIR"] = data
    os.environ["RAG_ALLOW_REMOTE"] = "0"
    os.environ["RAG_STT_PRELOAD"] = "0"
    os.environ["RAG_EMBED_ENABLED"] = "0"
    os.environ["RAG_RERANK_ENABLED"] = "0"
    os.environ["RAG_E2E_FAKE"] = "1"

    base = f"http://127.0.0.1:{port}"
    # READY before bind so parent can race-wait; uvicorn follows
    print(f"E2E_READY base_url={base} token={token} data_dir={data}", flush=True)

    import uvicorn

    uvicorn.run(
        "app.main:app",
        host="127.0.0.1",
        port=port,
        reload=False,
        log_level="warning",
    )


if __name__ == "__main__":
    main()
