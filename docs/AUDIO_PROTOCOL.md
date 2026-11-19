# Audio capture protocol (Phase 4)

Canonical PCM for STT: **mono `f32` little-endian @ 16_000 Hz**.

## Sources

| Source | Capture | Event / path | Notes |
|--------|---------|--------------|-------|
| System | Rust WASAPI loopback (`cpal` output) | `assistant-system-audio` | Windows-only |
| Mic | Rust CPAL input | `assistant-mic-audio` | Prefer on Tauri/Windows |
| Mic fallback | Browser `getUserMedia` + ScriptProcessor | — | Kept until CPAL verified |

Both Rust paths emit chunk payloads:

```json
{
  "source": "mic" | "system",
  "sample_rate": 16000,
  "samples": [/* f32 */],
  "rms": 0.0,
  "device_name": "…"
}
```

## FE → FastAPI

`PcmHttpSession` POSTs raw `application/octet-stream` float32 frames to  
`/session/<id>/audio` with header `X-Sample-Rate: 16000` (unified backend `:8787`).

## Tauri commands

- `list_audio_devices` — `in:…` / `out:…`
- `start_system_capture` / `stop_system_capture` / `system_capture_status`
- `start_mic_capture` / `stop_mic_capture` / `mic_capture_status`

Device id: empty/`default` → host default; else exact name or `in:Name` / `out:Name`.

## MultiSource

Mode `microphone` | `system` | `both`. Separate STT sessions per source.  
Mic: try Rust first; on failure fall back to getUserMedia (log warning).
