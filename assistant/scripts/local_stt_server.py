#!/usr/bin/env python3
"""
DEPRECATED — STT now lives in the unified FastAPI backend.

  cd assistant/python-rag
  pip install faster-whisper
  set RAG_TOKEN=<your-secret>   # required; no default
  python -m app.main

Flask-compatible routes on http://127.0.0.1:8787 :
  GET  /health
  GET  /ready
  POST /warmup
  POST /session/<id>/audio
  POST /session/<id>/end

This script no longer starts a separate Flask process.
Set Settings → Local STT URL to http://127.0.0.1:8787 (default).
"""

from __future__ import annotations

import sys


def main() -> int:
    print(__doc__, file=sys.stderr)
    print(
        "Exiting: use `python -m app.main` in assistant/python-rag instead.",
        file=sys.stderr,
    )
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
