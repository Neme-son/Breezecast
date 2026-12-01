# BreezeCast — Architecture

| | |
|---|---|
| Status | Draft 1, 2026-12-01 |
| Related | [PRD](PRD.md) · [TRD](TRD.md) · [SECURITY](SECURITY.md) · [DESIGN](DESIGN.md) · [PLAN](PLAN.md) |

---

## 1. Shape of the system

BreezeCast is one Tauri app made of a **Rust core** and several **WebView2 windows**, plus an **FFmpeg sidecar** process started only while streaming or recording.

```mermaid
flowchart LR
  subgraph Core["Rust core (one process)"]
    STATE["Show state<br/>(single source of truth)"]
    DB[("SQLite<br/>library.db")]
    IMP["Importers<br/>(.ews, Bibles)"]
    MUX["Stream / record<br/>manager"]
    LAN["LAN server<br/>(remote, stage)<br/>off by default"]
    LIC["Licence + updater"]
  end

  subgraph Main["Main window (WebView2)"]
    UI["Operator UI<br/>(Svelte)"]
    CAP["Inputs<br/>cameras · screen · media"]
    WK["Compositor worker<br/>OffscreenCanvas + WebGL2"]
    ENC["WebCodecs encoders<br/>H.264 + AAC"]
    AUD["Web Audio mixer"]
  end

  PROJ["Projector window<br/>(WebView2)"]
  STAGE["Stage display window<br/>(WebView2)"]
  FF["FFmpeg sidecar<br/>-c copy"]
  NET(("YouTube / Facebook<br/>RTMP"))
  DISK[("Recording<br/>MP4 / MKV")]
  PHONE["Phone / tablet<br/>browser"]

  UI -- commands --> STATE
  STATE -- state events --> UI
  STATE -- state events --> PROJ
  STATE -- state events --> STAGE
  STATE <--> DB
  IMP --> DB
  CAP --> WK
  WK --> ENC
  AUD --> ENC
  ENC -- encoded chunks<br/>binary IPC --> MUX
  MUX --> FF
  FF --> NET
  FF --> DISK
  LAN <--> PHONE
  LAN <--> STATE
```

## 2. Key decisions

| # | Decision | Why |
|---|---|---|
| D1 | **Tauri 2 + WebView2**, not Electron | ~10 MB shell instead of ~150 MB; WebView2 is already on Windows 10/11 |
| D2 | **Rust core owns the show state**; windows send commands and render from events | Every window (projector, stage, phone remote) shows the same truth; a crashed window can reload and resync |
| D3 | **Video stays in the main webview** | Windows cameras can be exclusive, so each device opens once; WebCodecs encoders live where the frames are |
| D4 | **Text-only outputs render themselves** (projector, stage) | No video piping between windows; projector keeps working even if the main window stalls |
| D5 | **Compositor in a worker** with OffscreenCanvas + WebGL2 and a worker clock | Stage 0: main-thread pacing was uneven; rAF and timers stop or throttle when a window is covered |
| D6 | **Encode once in the webview (hardware H.264), FFmpeg only repackages** | Keeps CPU low on Intel laptops; FFmpeg needs no codecs, so an LGPL build is enough |
| D7 | **SQLite in the core, not IndexedDB** | One file to back up; FTS5 search; importers in Rust can write directly |
| D8 | **LAN server off by default** | Smaller attack surface; churches turn it on when they use a remote or tablet |

## 3. Processes and threads

| Process | Threads / parts | Lifetime |
|---|---|---|
| `breezecast.exe` (Rust core) | Tokio runtime: state actor, DB worker, IPC handlers, mux manager, LAN server (optional), updater | Whole session |
| WebView2 browser + GPU + renderer processes (shared by all windows) | Main renderer: UI thread, compositor worker, audio thread | Whole session |
| Projector window renderer | Draws text/background from events | While a projector display is assigned |
| Stage display window renderer | Same as projector | Optional |
| `ffmpeg.exe` sidecar (×1–2) | One per destination (stream, record) | Only while streaming/recording |

## 4. State model

The **show state** is a plain serialisable struct held by a single state actor in the core. All changes go through commands; the core applies them in order and broadcasts the new state (or a diff) to every subscriber.

```text
ShowState {
  schedule_id, selected_item, selected_slide
  preview:  Scene
  live:     Scene              // what Program shows
  projector: OutputConfig      // which layers, theme, monitor
  stage:    OutputConfig
  transition: { kind: Cut|Fade, ms }
  black, logo_on
  stream: { state, bitrate, dropped, since }
  record: { state, path, since }
  inputs: [ { id, kind, name, status: ok|lost } ]
}

Scene {
  background: InputRef | MediaRef | Colour | None
  text:       { item_id, slide_index, style: Full|LowerThird } | None
  overlays:   [ OverlayRef ]
}
```

Commands (examples): `Cue{item, slide}`, `Take`, `Step{+1|-1}`, `SetBackground{ref}`, `ToggleBlack`, `ClearText`, `StartStream{dest}`, `StopStream`, `AddItem{…}`, `ReorderItems{…}`.

Rules:
- Commands are validated in the core (see SECURITY); invalid ones are rejected with a reason.
- The UI never assumes a command worked; it renders the next state event.
- State events carry a monotonic `seq`; a window that misses one requests a full snapshot.
- Undo keeps the last 20 `live` scenes.

## 5. Media pipeline

```mermaid
sequenceDiagram
  participant Cam as Camera / screen / media
  participant W as Compositor worker
  participant E as VideoEncoder (HW)
  participant C as Rust core
  participant F as FFmpeg (-c copy)
  Cam->>W: VideoFrame (via MediaStreamTrackProcessor)
  Note over W: worker clock tick (30 fps)<br/>draw layers to OffscreenCanvas
  W->>E: new VideoFrame(canvas) then encode()
  W-->>Main UI: ImageBitmap for Program monitor
  E->>C: H.264 Annex B chunk (binary IPC)
  C->>F: write to stdin
  F->>F: mux to FLV (RTMP) / fMP4 (record)
```

- Inputs reach the worker as `VideoFrame`s through `MediaStreamTrackProcessor`, so no `<video>` element or main-thread work is needed per frame.
- Only inputs visible in Program, Preview or Multiview are uploaded to the GPU each tick.
- Preview and Multiview are drawn by the same worker at lower resolution.
- Audio: Web Audio graph → Stream bus → `AudioEncoder` (AAC) → same IPC path; timestamps from one shared clock so FFmpeg keeps sync.
- Backpressure: if the core's FFmpeg write queue exceeds 2 s of data, the core tells the worker to drop to keyframe-only until it recovers, and the stream health turns amber.

## 6. Data

`%APPDATA%\BreezeCast\library.db` (SQLite, WAL):

```text
books        (id, name, abbrev)                                  -- e.g. SDAH
songs        (id, book_id?, number?, title, author?, copyright?, ccli?, created, updated)
song_slides  (song_id, idx, label, text)
songs_fts    FTS5(title, lyrics)                                  -- kept in sync by triggers
bibles       (id, name, abbrev, language, licence, source)
verses       (bible_id, book, chapter, verse, text)   PK(bible_id, book, chapter, verse)
verses_fts   FTS5(text)
media        (id, kind, path, name, duration?, width?, height?, hash)
themes       (id, name, json)
schedules    (id, name, date?, json, updated)                     -- items + overrides
schedule_history (schedule_id, version, json, saved)              -- last 20
settings     (key, value_json)
schema_version (version)
```

Other files:
| Path | Contents |
|---|---|
| `%APPDATA%\BreezeCast\licence.json` | Signed licence token (no secrets) |
| Windows Credential Manager | Stream keys, LAN pairing secret |
| `%LOCALAPPDATA%\BreezeCast\logs\` | Rolling logs |
| User-chosen folder (default `Videos\BreezeCast`) | Recordings |

## 7. IPC

| Direction | Mechanism | Payload |
|---|---|---|
| UI → core | Tauri `invoke` commands | Small JSON commands |
| Core → windows | Tauri events (`state`, `state-diff`, `toast`) | JSON |
| Main webview → core | Tauri 2 raw-body `invoke` (ArrayBuffer) | Encoded media chunks with a 16-byte header: stream id, kind, timestamp, flags |
| Core → FFmpeg | Child process stdin | Annex B / ADTS byte streams via named pipes (one per track) |
| Core ↔ phone/tablet | HTTP + WebSocket on LAN (optional) | Same JSON as state events + a small command subset |

Capabilities (Tauri permission system) give each window only what it needs: the projector and stage windows can only **listen** to state; only the main window can send commands, open files or start streams.

## 8. Repository layout

```text
breezecast/
  src-tauri/
    src/
      main.rs            app setup, windows, capabilities
      state/             ShowState, commands, reducer, undo
      db/                schema, migrations, queries
      import/            ews.rs, rtf.rs, bible.rs
      scripture/         reference parser
      media/             mux manager, FFmpeg control, pipes
      lan/               axum server, pairing (feature-gated)
      licence/           token verify, refresh
      update/            updater wrapper (live-safe)
    binaries/ffmpeg-x86_64-pc-windows-msvc.exe
    capabilities/        per-window permission files
    tests/               import fixtures, parser tests
  src/                   Svelte UI
    lib/state/           state store fed by events
    lib/compositor/      worker, WebGL2 renderer, text raster
    lib/encode/          WebCodecs wrappers, chunk sender
    lib/audio/           mixer graph, meters
    lib/components/      DESIGN components
    windows/main/  windows/projector/  windows/stage/
  docs/                  these documents
  stage0/                performance spike + measure.ps1
```

## 9. Failure handling

| Failure | Behaviour |
|---|---|
| Camera unplugged / stops | Watchdog marks it lost after 2 s; outputs show black or the next layer; operator sees a red badge; auto-retry every 3 s |
| Compositor worker crash | Main restarts it within 1 s from the current state; projector unaffected (renders itself) |
| Main window reload/crash | Core keeps state, stream manager keeps FFmpeg alive for 5 s waiting for chunks; projector keeps last slide |
| FFmpeg exits | Stream manager restarts it with backoff; recording reopens a new file part (`…-part2.mp4`) |
| Network loss | Stream reconnects with backoff; recording continues |
| Projector monitor unplugged | Projector window hides; reappears when the monitor returns |
| DB error | Writes retried; on corruption, open last automatic backup and tell the user |
| Update available during service | Downloaded quietly, installed only after outputs and stream stop |

## 10. Stage 0 findings built into this design

1. Worker clock, not rAF/timers (D5).
2. Program in OffscreenCanvas; capture `VideoFrame` before handing the bitmap to the screen.
3. WebGL: never `alpha:false` with `antialias:false`.
4. H.264 Baseline/Main only on Intel (no hardware High).
5. Projector renders from messages without waiting for paint.
6. Measure CPU without GPU counters on Intel.
