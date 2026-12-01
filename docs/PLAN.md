# BreezeCast — Plan & Roadmap

| | |
|---|---|
| Status | Web app v0.1 built (`../app`): hymns + EasyWorship import, KJV scripture, service, Preview/Live, projector, backgrounds, cameras, recording. Tauri build waits on disk space. |
| Updated | 2026-12-01 |
| Owner | Jason |

BreezeCast is church projection (like EasyWorship) and live production (like OBS / vMix) in one light Windows app, sold to churches. Free projection tier; yearly Pro for cameras, streaming and audio. Launch: Nigeria, Windows only.

## Documents

| Doc | What it answers |
|---|---|
| [PRD](PRD.md) | What we're building, for whom, and every requirement with priority and tier |
| [TRD](TRD.md) | Technical requirements, performance budgets, file formats, component choices |
| [ARCHITECTURE](ARCHITECTURE.md) | How the parts fit: processes, state model, media pipeline, data, IPC, failure handling |
| [SECURITY](SECURITY.md) | Threats, mitigations, Tauri hardening, LAN remote, licence, privacy (NDPA) |
| [DESIGN](DESIGN.md) | Blue/yellow/white design system, light + dark tokens, layout, components, keyboard, outputs |

## Decisions so far

| Date | Decision |
|---|---|
| 2026-11-27 | One app for projection + studio; projector and stream show different things from one click |
| 2026-11-27 | Tauri 2 (Rust + WebView2) for a light install |
| 2026-11-27 | Product for other churches, not just one |
| 2026-11-27 | KJV + public-domain Bibles at launch; local languages later |
| 2026-11-27 | Reference PC = older laptop (i3/i5 2016+, 4–8 GB, Intel graphics); 720p stream default |
| 2026-11-27 | Free projection tier + yearly Pro; Paystack/Flutterwave in naira |
| 2026-11-27 | Windows only, Nigeria first, English |
| 2026-11-27 | Never ship copyrighted hymnals; churches import their own (`.ews` importer) |
| 2026-12-01 | Brand colours blue, yellow, white; dark (default) and light modes; red/green kept for Live/Preview |
| 2026-12-01 | Build a **web app first** (Svelte + Vite, runs in Edge/Chrome) with recording, hymns and backgrounds; same UI goes into Tauri later. Web shortcuts: IndexedDB instead of SQLite, MediaRecorder instead of WebCodecs + FFmpeg, 2D canvas compositor on a worker clock |

## Roadmap

Each stage ends with something a church can use. Durations are estimates for one developer with AI help.

| Stage | Goal | Main deliverables | Est. |
|---|---|---|---|
| **0 — Prove it is light** | Remove the biggest technical risks | 0a ✅ done (below). 0b: Tauri shell, binary IPC to Rust, FFmpeg to a real RTMP endpoint, real cameras | 1–2 wks |
| **1 — Projection (Free)** | Replace EasyWorship | Library + search, `.ews` import, KJV/ASV/WEB + quick entry, + Add, Schedule, Preview/Live/TAKE, media, Projector output, themes, autosave, installer | 6–8 wks |
| **2 — Studio (Pro)** | Cameras and graphics | Inputs (USB, capture, screen, phone via DroidCam/Iriun/NDI), layers, lower thirds, overlays, Program output, Multiview, recording | 5–6 wks |
| **3 — Audio + streaming (Pro)** | Replace OBS | Mixer, limiter, audio-follows-video, YouTube/Facebook/RTMP, stream health, reconnect, 1080p test | 4–5 wks |
| **4 — Extras (Pro)** | Nice to have | Stage display, phone remote, countdowns, PowerPoint/PDF import, built-in phone cameras | 4 wks |
| **5 — Launch** | Sell it | Licence server + Paystack/Flutterwave, signed installer + updates, website, help guides, 3 pilot churches × 4 Sundays | 4–6 wks |

Requirements per stage are tagged in the [PRD](PRD.md) (P0 = needed for that stage's release).

## Stage 0a results (2026-11-27)

Run on this laptop, which matches the reference PC (Core i3-10110U, 8 GB, Intel UHD), in a clean InPrivate Edge 158 (same engine as WebView2). Files: `../stage0/spike.html`, `../stage0/measure.ps1`.

| Scenario | CPU (whole machine) | Memory | Result |
|---|---|---|---|
| Idle, projector-style page | 0.8% | 436 MB | 30 fps |
| 3 inputs, 720p composite | 2.4% | 446 MB | 30 fps, 0.9 ms per frame |
| 3 inputs, 720p + H.264 encoder | 9.2% | 536 MB | encoder 13–28 fps (uneven pacing) |
| 3 inputs, 1080p + H.264 encoder | 12.6% | 629 MB | encoder 30 fps |
| Projector slide change | – | – | 0.3–1.5 ms |

- All capability checks passed (WebGL2, WebCodecs, hardware H.264 720p/1080p, AAC, screen capture, audio output choice, multi-screen).
- Hardware H.264 on Intel Quick Sync: Baseline/Main to 1080p @ 172 fps; no hardware High profile.
- CPU well under budget. Memory over the 300 MB target, partly Edge's own components; re-measure in WebView2.
- Design rules found are now in [ARCHITECTURE §10](ARCHITECTURE.md#10-stage-0-findings-built-into-this-design) and [TRD §3.5](TRD.md#35-rendering-and-compositing).

### Stage 0b — still to do

- [ ] Real USB/phone cameras (laptop webcam needs permission in the test window)
- [ ] Tauri shell: needs ~10 GB free on C: for Rust + Microsoft C++ Build Tools (only 2.4 GB now), or a cloud build
- [ ] Encoded chunks over Tauri binary IPC → FFmpeg → test RTMP server, measure IPC cost
- [ ] Memory inside WebView2 vs the 300 MB target
- [ ] Runs with the window visible (most 0a runs had it covered)

## Open questions

| # | Question | Needed by |
|---|---|---|
| 1 | Pro price in naira; small-church discount? | Stage 5 |
| 2 | Company name; who holds the code-signing certificate and Paystack/Flutterwave account | Stage 5 (cert by first public beta) |
| 3 | Free ~10 GB on C: or set up a cloud build (private GitHub repo + Actions) | Stage 0b |
| 4 | 3 pilot churches for the beta | Stage 3 |
| 5 | EasyWorship 6/7 database import at v1, or later? | Stage 1 |
| 6 | Trademark/domain check for "BreezeCast" | Before website |

## Next actions

1. Unblock Stage 0b (open question 3).
2. Review these documents; mark anything wrong or missing.
3. Then start Stage 0b, and after it passes, Stage 1.
