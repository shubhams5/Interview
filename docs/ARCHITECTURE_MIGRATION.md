# JobCopilot — Architecture audit & migration map

**Date:** 2026-11-19  
**Status:** Phase 9 done (packaging resources + E2E smoke). Migration map complete; field verification remains.

## Current layers (as inspected)

| Layer | Location | Owns today |
|-------|----------|------------|
| React UI | `assistant/src/` | Overlay, settings, KB page, Ask UI, STT display |
| TS RAG client | `assistant/src/features/rag/localSidecar.ts` | Thin Python HTTP client only (engine deleted Phase 8) |
| TS LLM UI | `assistant/src/features/llm/*` | Credentials + Ollama probe + settings types (no stream) |
| TS KB | `assistant/src/features/kb/store.ts` + `persist.ts` | IndexedDB / Tauri JSON (~1350 records historically) |
| Tauri | `assistant/src-tauri/` | Window, tray, shortcuts, WASAPI loopback, CPAL mic, `kb_persist`, `rag_sidecar` |
| Python RAG | `assistant/python-rag/` | FastAPI SQLite FTS + hybrid RAG + local LLM HTTP |
| Flask STT | `assistant/scripts/local_stt_server.py` | **Deprecated** — exits with pointer to FastAPI |
| FastAPI STT | `assistant/python-rag/app/speech/stt/` | Faster-Whisper on same `:8787` process |

## Ask path (pre–Phase 1)

1. Optional: if `ia.usePythonRag=1` + health → `sidecarAsk` → done.
2. Else silent fallthrough → `retrievePipeline` (TS) + `streamAnswerProvider` (TS LLM).

## STT path (Phase 2)

Mic / WASAPI PCM → HTTP float32 → FastAPI `/session/<id>/audio` on `:8787`.  
Flask script deprecated. Desktop does not silently fall back to Web Speech.

## KB duality (Phase 5)

- Frontend store: IDB / `kb-store.json` — **backup until reconcile verified**.
- Python: SQLite under `RAG_DATA_DIR` — **canonical**.
- See `docs/KB_CANONICAL.md`. CRUD + export APIs live; FE thin client `kbApi.ts`.

## Target (acceptance)

React UI · Rust desktop/audio · **one** FastAPI process (STT + RAG + LLM + KB).

## Phase order

1. **Python-only RAG Ask** + unify `ask`/`stream` — done
2. **STT into FastAPI** — done (Flask deprecated)
3. **LLM providers in Python** — done (OpenRouter primary + Ollama fallback)
4. **Rust CPAL mic** (keep WASAPI) — done; browser mic fallback until verified in field
5. **KB canonical in Python + reconcile counts** — done (store not deleted yet)
6. **Lifecycle/security** — supervisor auto-start, per-install token, watchdog backoff, CORS restrict, health split — done
7. **React thin clients** — Overview/Browse prefer Python APIs; local store backup fallback — done
8. **Delete obsolete TS modules** — BM25/pipeline/embeddings/fastPath + TS LLM stream stack removed; keep localSidecar + thin LLM settings — done
9. **Packaging / E2E** — bundle `python-rag` + KB seed into Tauri resources; `package:prepare` / `e2e:smoke`; resolve paths + `RAG_BUNDLED_KB` — done

See `docs/AUDIO_PROTOCOL.md`, `docs/KB_CANONICAL.md`, `docs/BACKEND_LIFECYCLE.md`, `docs/PACKAGING.md`, `docs/TS_BACKEND_REMOVAL.md`.

## Remaining field work (not a map phase)

- Drop getUserMedia only after CPAL mic verified on real hardware.
- Do not wipe TS KB until FE≈Python counts verified + backups kept.
- Run `tauri:build` on a clean Windows box; install Python deps; walk `PACKAGING.md` checklist.
