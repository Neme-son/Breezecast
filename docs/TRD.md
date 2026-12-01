# BreezeCast — Technical Requirements (TRD)

| | |
|---|---|
| Status | Draft 1, 2026-12-01 |
| Related | [PRD](PRD.md) · [ARCHITECTURE](ARCHITECTURE.md) · [SECURITY](SECURITY.md) · [DESIGN](DESIGN.md) · [PLAN](PLAN.md) |

This document says **what the software must do technically and how well**. How the parts fit together is in [ARCHITECTURE](ARCHITECTURE.md).

---

## 1. Platform

| Item | Requirement |
|---|---|
| OS | Windows 10 22H2 and Windows 11, x64 only |
| Runtime | Microsoft Edge WebView2 (Evergreen). The installer bootstraps it if it is missing. |
| App shell | Tauri 2.x (Rust stable) |
| UI | Svelte 5 + TypeScript, built with Vite |
| Storage | SQLite 3 with FTS5, through `rusqlite` in the Rust core |
| Video encode | WebCodecs `VideoEncoder`, H.264 Baseline/Main, hardware preferred |
| Audio encode | WebCodecs `AudioEncoder`, AAC-LC 48 kHz stereo |
| Mux / network | FFmpeg sidecar (LGPL build, no GPL parts), stream copy only |
| Min hardware | Reference PC: 6th-gen Core i3 or better, 4 GB RAM, Intel HD 520 or better, 1366×768 operator screen |
| Disk | 300 MB installed + library and recordings |

## 2. Performance budgets

Measured on the reference PC (Core i3-10110U, 8 GB, Intel UHD) with `measure.ps1 -NoGpu`. A build that misses a budget does not ship.

| Measure | Budget | Stage 0a result |
|---|---|---|
| Installer | ≤ 40 MB (FFmpeg included) | – |
| Cold start to usable | ≤ 3 s | – |
| Memory, projecting only | ≤ 300 MB (all app processes) | 436 MB in Edge (includes Edge extras; re-measure in WebView2) |
| Memory, 3 cameras + streaming | ≤ 700 MB | 629 MB (1080p) |
| CPU, idle, projector open | ≤ 3% | 0.8% |
| CPU, 3 inputs composited, 720p | ≤ 10% | 2.4% |
| CPU, 3 inputs + 720p stream | ≤ 35% | 9.2% |
| Program frame rate | 30 fps, ≤ 1 late frame per minute | 28–30 fps (pacing work needed) |
| Slide click → Projector drawn | ≤ 50 ms | 0.3–1.5 ms |
| Library search, 5,000 songs | ≤ 100 ms per keystroke | – |
| `.ews` import, 100 hymns | ≤ 2 s | – |

## 3. Functional technical requirements

### 3.1 Library storage

- One SQLite file: `%APPDATA%\BreezeCast\library.db`. WAL mode, `synchronous=NORMAL`.
- Tables (first cut): `songs`, `song_slides`, `books`, `bibles`, `verses`, `media`, `themes`, `schedules`, `settings`. Full schema in [ARCHITECTURE §6](ARCHITECTURE.md#6-data).
- FTS5 virtual table over song title + lyrics and over verse text; `unicode61 remove_diacritics 2` tokenizer.
- Schema migrations numbered and run at start-up inside a transaction; the DB is backed up before any migration.
- Media files are **referenced by path**, not copied, with an optional "Collect media into library folder" action.

### 3.2 EasyWorship `.ews` import (format v5)

Verified on `SDAH 001-100.ews`:

| Field | Value |
|---|---|
| Magic | ASCII `EasyWorship Schedule File Version    5` at offset 0 |
| Item count | `u32` little-endian at `0x38` |
| Records | Fixed 1,816-byte records; first title at `0x3E` |
| Title | Null-terminated, Windows-1252, e.g. `001 - Praise to the Lord` |
| Lyrics | zlib stream holding RTF (`{\rtf1…`) |

Requirements:
- Parse in Rust, never in the webview.
- Find each zlib stream by its header, inflate with a **10 MB output cap** per item (zip-bomb guard), reject the file if total output exceeds 200 MB.
- RTF → text: honour `\par` (new paragraph), `\line` (line break), `\'hh` (Windows-1252 byte), `\uN?` (Unicode); drop every control word and group starting `{\*`. No RTF feature may fetch files or run anything.
- Split into slides: a line holding only a number (`1`, `2`…) starts "Verse N"; lines like `Chorus`/`Refrain` start a chorus slide; the first line repeating the title is dropped.
- Parse `NNN - Title` into number + title; book name taken from the file name prefix (e.g. `SDAH`) and editable in the preview.
- Show a preview table (number, title, slide count, warnings) before anything is saved. Duplicates (same book + number) offer Skip / Replace / Keep both.
- Report mismatch: header count vs records parsed (e.g. "99 hymns found, file is named 001–100").
- Unit tests with the real file's structure and a corrupt-file fixture.

### 3.3 Scripture engine

- Bibles stored as rows `(bible_id, book, chapter, verse, text)`; book names + abbreviations table per language.
- Reference parser accepts: `jn 3:16`, `john 3 16`, `jn 3:16-18`, `jn 3:16-4:2`, `1 cor 13`, `1co13:4-7`, `ps 23`. Invalid references show an inline error, never a crash.
- Ship KJV, ASV, WEB from public-domain sources; record source + licence in the `bibles` table.

### 3.4 Schedule file

- Saved inside the library DB; also exportable as `*.bcs` (zip with `schedule.json` + referenced media optional) for moving between PCs.
- JSON schema versioned (`"format": 1`). Unknown fields ignored, missing fields defaulted.
- Autosave on every change (debounced 500 ms); last 20 versions kept.

### 3.5 Rendering and compositing

- **Program** renders in a **Web Worker with OffscreenCanvas + WebGL2** (Stage 0 finding: main-thread pacing is uneven).
- Frame clock is a worker timer at the output rate. **Never** `requestAnimationFrame` or main-thread timers for output (hidden windows stop rAF and throttle timers to ~1/min).
- WebGL context: `antialias:false`, alpha **on** (alpha off + antialias off breaks `VideoFrame` capture in Chromium 158); blend so output alpha stays 1.
- Layers per output: Background → Text → Overlay 1 → Overlay 2. Text and overlays are rasterised to a texture **only when they change**.
- Transitions: Cut, Fade (0.2–2 s). Old frame snapshot crossfades with the new live frame.
- Inputs not visible in any output or the Multiview are **not uploaded** to the GPU.
- Output resolutions: 1280×720, 1920×1080; frame rate 25 or 30.

### 3.6 Outputs

| Output | Implementation | Requirement |
|---|---|---|
| Projector | Separate Tauri window, borderless full screen on a chosen monitor | Draws itself from state events; no video piped in; survives the main window being covered |
| Program | Worker canvas in the main webview | Feeds encoder, recording and Multiview |
| Multiview | Part of main window | Max 1 frame behind Program |
| Stage display | Separate window **or** local web page for a tablet | Text only, from state events |

- Monitor choice persisted by monitor ID; if that monitor is missing at start, the projector waits and appears when it is connected.

### 3.7 Inputs

- Cameras: `getUserMedia` with exact `deviceId`, ideal 1280×720@30. Each device opened **once**, in the main webview only.
- Screen: `getDisplayMedia`.
- Watchdog: no new frame for 2 s → mark input lost, show black in outputs, retry every 3 s.
- Device hot-plug through `devicechange`; new devices appear in Inputs without restart.

### 3.8 Encoding, streaming, recording

- One `VideoEncoder` per active Program resolution. Config: `avc1.42001f` (720p) / `avc1.4d0028` (1080p), `latencyMode:'realtime'`, `hardwareAcceleration:'prefer-hardware'`, keyframe every 2 s, CBR 3 Mbps (720p) / 6 Mbps (1080p) defaults.
- If `encodeQueueSize > 4`, drop the frame and count it (shown in stream health).
- Encoded chunks (H.264 Annex B + AAC ADTS) go to the Rust core over Tauri binary IPC; Rust writes them to FFmpeg through one named pipe per track (video, audio).
- FFmpeg runs with `-c copy` only: `flv` to RTMP(S) for streams, fragmented MP4 or MKV for recordings. **No re-encoding** in FFmpeg.
- Stream and recording can share one encoder output (same resolution) — the core fans out chunks to two FFmpeg processes.
- Auto-reconnect: exponential backoff 2 s → 30 s; recording continues while the stream reconnects.
- First-run hardware test: encode 10 s of 1080p30; offer 1080p only if the encoder sustains ≥ 30 fps with < 1% drops.

### 3.9 Audio

- Web Audio graph in the main webview: per-source `MediaStreamAudioSourceNode` → `GainNode` (fader) → `DelayNode` (sync) → `AnalyserNode` (meter) → buses.
- Two buses: **Stream** (→ `DynamicsCompressorNode` limiter → `MediaStreamDestination` → `AudioEncoder`) and **Hall** (→ `AudioContext` output device chosen by `setSinkId`).
- Meters update at 20 Hz from the analysers; peak-hold 1.5 s.
- Audio-follows-video ramps gain over 150 ms to avoid clicks.

### 3.10 Remote and stage display (LAN)

- Rust core runs a small HTTP + WebSocket server (`axum`) bound to the LAN interface, **off by default**.
- Pairing with a 6-digit PIN shown on the operator screen; session token afterwards (details in SECURITY).
- Messages are JSON state updates / commands, same schema as internal state events.

### 3.11 Licensing and updates

- Licence: Ed25519-signed licence token from the licence server; verified offline in the app with an embedded public key; refreshed every 7 days online, valid 30 days offline.
- Updates: Tauri updater, signed manifests; checks at start-up and every 6 h; **never installs while any output or the stream is live**; installs on exit or on request.

### 3.12 Logging and diagnostics

- Rolling log files in `%LOCALAPPDATA%\BreezeCast\logs` (5 × 5 MB), no lyrics or keys in logs.
- "Send log to support" zips the logs + system info after the user sees what is included.
- Crash reports (opt-in) via minidump + Sentry-compatible endpoint, scrubbed.

## 4. Quality requirements

| Area | Requirement |
|---|---|
| Tests | Rust unit tests for import, scripture parser, licence verify, state reducer. TS unit tests for UI state. Playwright end-to-end for the core workflow. |
| Performance tests | `measure.ps1` scenarios run on the reference PC before every release; results stored in the repo |
| Soak test | 3-hour run: 3 inputs, stream to a local RTMP server, recording on; no leaks above 10% memory growth, no frame-rate drop |
| Crash safety | Kill the app mid-service → reopen → schedule and settings restored |
| Accessibility | Keyboard-only walkthrough of the core workflow; contrast checks per DESIGN |
| Localisation | All UI strings in message files; no strings concatenated in code |

## 5. Third-party components

| Component | Licence | Use |
|---|---|---|
| Tauri, rusqlite, axum, serde, tokio | MIT / Apache-2.0 | Core |
| Svelte, Vite | MIT | UI |
| FFmpeg (LGPL build, sidecar process) | LGPL-2.1 | Mux + network |
| Lucide icons | ISC | UI icons |
| Bundled fonts (e.g. Montserrat, Noto Sans) | SIL OFL 1.1 | Output text |
| KJV, ASV, WEB texts | Public domain | Scripture |

No GPL-only or copyleft-incompatible code in the app. Licence notices shipped in the About screen.

## 6. Constraints and assumptions

- WebView2 (Chromium 158+) keeps WebCodecs, OffscreenCanvas in workers and WebGL2. Pin a minimum WebView2 version at start-up and warn if older.
- Intel Quick Sync offers H.264 Baseline/Main but not High on the reference class; never request High by default.
- Camera devices on Windows can be exclusive; one open per device per app.
- Internet is slow and expensive for many churches: updates are delta-sized where possible and never forced mid-service.
