# BreezeCast — Product Requirements (PRD)

| | |
|---|---|
| Status | Draft 1, 2026-12-01 |
| Owner | Jason |
| Related | [PLAN](PLAN.md) · [TRD](TRD.md) · [ARCHITECTURE](ARCHITECTURE.md) · [SECURITY](SECURITY.md) · [DESIGN](DESIGN.md) |

---

## 1. Summary

BreezeCast is a light Windows app that lets one church volunteer run the whole service visual: lyrics, hymns, scripture and notices on the hall projector, **and** cameras, lower thirds and audio for the livestream, from one screen.

Today a church needs EasyWorship (or similar) for the projector, OBS or vMix for the stream, often two PCs and two operators, and a lot of glue. BreezeCast replaces that with one app that runs on the old laptop the church already owns.

## 2. Problem

| Today | Pain |
|---|---|
| EasyWorship for projection, OBS/vMix for the stream | Two apps, two operators or constant Alt-Tab during a live service |
| Lyrics on the stream need a second copy of every song, or capturing the projector screen | Double work, ugly results, out of sync |
| OBS/vMix are heavy | Old church laptops overheat, freeze or crash mid-service |
| Professional tools assume a trained operator | Church volunteers rotate weekly and have little training |
| Paid tools priced in dollars | Expensive for Nigerian churches; card payments often fail |
| Hymnals already typed into EasyWorship | Churches don't want to retype 695 hymns |

## 3. Goals and non-goals

### Goals
1. One operator can run projection and the livestream from one app on one laptop.
2. A volunteer who has seen EasyWorship or OBS runs a full service after 10 minutes with the app.
3. Runs smoothly on the reference PC: a 2016+ Core i3/i5 laptop, 4–8 GB RAM, Intel graphics.
4. Works fully offline (except streaming and licence renewal).
5. Churches bring their existing EasyWorship songs and hymns in with one import.
6. Affordable: projection free forever; Pro priced in naira, paid with local methods.

### Non-goals (for v1)
- Mac or Linux.
- Being a full broadcast suite (no replays, no scoreboards, no 3D virtual sets).
- Hosting video or running a streaming platform; we send to YouTube/Facebook/RTMP.
- Church management (members, giving, attendance).
- Shipping copyrighted hymnals or Bibles (see §9).

## 4. Users

| Persona | Who | Needs most |
|---|---|---|
| **Volunteer operator** (primary) | Youth or worker on the media desk, changes weekly, mixed skill | Obvious controls, keyboard shortcuts, can't break it, clear "what is live" |
| **Media director** | Runs the media team, sets up cameras and the stream | Camera switching, lower thirds, stream health, audio mix, templates for operators |
| **Pastor / worship leader** | Not at the desk | Right verse at the right time, stage display showing next slide, phone remote |
| **Church admin** (buyer) | Pays for software | Price in naira, easy payment, licence that survives poor internet |

## 5. Core workflow (a Sunday service)

1. **Before Sunday:** the media director builds the **Schedule**: welcome notice, hymns, scripture readings, sermon slides, announcements video, offering countdown.
2. **Setup:** open BreezeCast, projector output goes full screen on the second display, cameras appear as **Inputs**, stream key is already saved.
3. **During service:** the operator clicks an item in the Schedule, clicks a slide to **Preview**, presses **Space/TAKE** to send it **Live**. Arrow keys move through verses. Cameras switch with one click. Lyrics appear full screen on the projector and as a lower third on the stream at the same time.
4. **After service:** stop stream and recording; the recording is already on disk as one file.

## 6. Requirements

Priority: **P0** = needed for the stage's release, **P1** = should have, **P2** = later.
Tier: **Free** or **Pro**.

### 6.1 Library and content

| ID | Requirement | Pri | Tier |
|---|---|---|---|
| LIB-1 | Songs/hymns with title, number, book, author, copyright, CCLI number, and ordered slides (Verse 1, Chorus, Bridge…) | P0 | Free |
| LIB-2 | Search by number, title or any words in the lyrics; results as you type (< 100 ms with 5,000 songs) | P0 | Free |
| LIB-3 | Song editor: one text box, blank line = new slide, optional `[Chorus]` labels | P0 | Free |
| LIB-4 | **Import EasyWorship schedule files (`.ews`, format v5)** with a preview of every song and its slide count before saving | P0 | Free |
| LIB-5 | Import EasyWorship 6/7 song database | P1 | Free |
| LIB-6 | Import plain text, OpenLyrics XML, ProPresenter later | P2 | Free |
| LIB-7 | Export/backup the whole library to one file; restore it | P0 | Free |
| LIB-8 | Hymn books as collections (e.g. "SDAH"), so "SDAH 100" finds the hymn | P1 | Free |

### 6.2 Scripture

| ID | Requirement | Pri | Tier |
|---|---|---|---|
| BIB-1 | KJV, ASV and WEB built in, fully offline | P0 | Free |
| BIB-2 | Quick entry: `jn 3:16`, `john 3 16-18`, `1 cor 13`, `ps 23` | P0 | Free |
| BIB-3 | One verse per slide, or auto-fit several verses per slide | P0 | Free |
| BIB-4 | Show two versions side by side | P2 | Free |
| BIB-5 | Licensed versions (NIV, NKJV…) and local languages (Yoruba, Igbo, Hausa) as add-ons once licensed | P2 | Pro |

### 6.3 Schedule and "+ Add"

| ID | Requirement | Pri | Tier |
|---|---|---|---|
| SCH-1 | **+ Add** opens a picker: Song/Hymn · Scripture · Text/Notice · Image · Video · Camera · Screen · Audio · Countdown | P0 | Free (Camera/Screen/Audio: Pro) |
| SCH-2 | Text-type items go into the Schedule; Camera/Screen/Audio go into Inputs | P0 | Free |
| SCH-3 | Drag to reorder; delete; duplicate | P0 | Free |
| SCH-4 | Save/open schedules; recent schedules list; autosave on every change | P0 | Free |
| SCH-5 | Per-item overrides: theme, background, text position | P1 | Free |
| SCH-6 | Service templates (e.g. "Sunday Worship" with fixed items) | P2 | Pro |

### 6.4 Preview / Live control

| ID | Requirement | Pri | Tier |
|---|---|---|---|
| CTL-1 | Click slide or input = Preview; double-click = straight to Live | P0 | Free |
| CTL-2 | TAKE (Space/Enter) with Cut or Fade (duration 0.2–2 s) | P0 | Free |
| CTL-3 | ← / → step through live slides; next slide waits in Preview | P0 | Free |
| CTL-4 | B = black, Esc = clear text (camera stays), L = logo | P0 | Free |
| CTL-5 | Always clear what is live: red LIVE border, green PREVIEW border (see DESIGN) | P0 | Free |
| CTL-6 | Undo last TAKE (back to previous Live state) | P1 | Free |

### 6.5 Media

| ID | Requirement | Pri | Tier |
|---|---|---|---|
| MED-1 | Images (JPG, PNG, WebP) and videos (MP4/H.264, WebM) as items or backgrounds | P0 | Free |
| MED-2 | Video controls: play, pause, loop, volume, "play to end then return" | P0 | Free |
| MED-3 | Background library with a starter pack of free motion backgrounds | P1 | Free |
| MED-4 | PowerPoint/PDF import as slides | P2 | Pro |

### 6.6 Outputs

| ID | Requirement | Pri | Tier |
|---|---|---|---|
| OUT-1 | **Projector** output full screen on a chosen display, remembers the display | P0 | Free |
| OUT-2 | **Program** output (camera + lower third + overlays) for stream and recording | P0 | Pro |
| OUT-3 | Projector and Program show different things from the same click | P0 | Pro |
| OUT-4 | **Multiview** of all inputs + Preview + Program | P1 | Pro |
| OUT-5 | **Stage display**: current slide, next slide, clock, message to stage | P1 | Pro |
| OUT-6 | Output to NDI for other systems | P2 | Pro |

### 6.7 Inputs (studio)

| ID | Requirement | Pri | Tier |
|---|---|---|---|
| INP-1 | USB webcams and HDMI capture cards | P0 | Pro |
| INP-2 | Phone cameras via DroidCam / Iriun / NDI (appear as webcams) | P0 | Pro |
| INP-3 | Screen and window capture | P0 | Pro |
| INP-4 | Built-in phone camera: scan a QR code, phone streams over Wi-Fi | P2 | Pro |
| INP-5 | Lost input shows "camera lost" to the operator only, reconnects by itself, never freezes Live | P0 | Pro |

### 6.8 Layers and graphics

| ID | Requirement | Pri | Tier |
|---|---|---|---|
| GFX-1 | Live picture = Background (camera/video/image) + Text (slide) + Overlays | P0 | Pro |
| GFX-2 | Text styles: full screen, lower third; per-output default | P0 | Free (lower third on Program: Pro) |
| GFX-3 | Overlays: logo, name tag (speaker name + title), "LIVE" bug | P1 | Pro |
| GFX-4 | Themes: font, size, colour, shadow, position, safe area | P0 | Free |

### 6.9 Audio

| ID | Requirement | Pri | Tier |
|---|---|---|---|
| AUD-1 | Mixer: one channel per audio source (mic/desk feed, camera audio, video, music, PC sound) | P0 | Pro |
| AUD-2 | Per channel: fader, mute, level meter, Stream/Hall routing | P0 | Pro |
| AUD-3 | Audio follows video (channel opens only when its input is Live) | P1 | Pro |
| AUD-4 | Sync delay per channel (0–500 ms) | P1 | Pro |
| AUD-5 | Master limiter on the stream mix, on by default | P0 | Pro |
| AUD-6 | Background music playlist with fade in/out | P2 | Pro |

### 6.10 Stream and record

| ID | Requirement | Pri | Tier |
|---|---|---|---|
| STR-1 | Stream to YouTube, Facebook, custom RTMP(S) | P0 | Pro |
| STR-2 | Stream keys saved securely, never shown in full after saving | P0 | Pro |
| STR-3 | Stream health: bitrate, dropped frames, connection state, auto-reconnect | P0 | Pro |
| STR-4 | Record Program to MP4/MKV on disk while streaming or alone | P0 | Pro |
| STR-5 | 720p30 default; 1080p30 offered only if the PC passes a first-run test | P0 | Pro |

### 6.11 Remote and extras

| ID | Requirement | Pri | Tier |
|---|---|---|---|
| REM-1 | Phone remote: next/previous slide, black, over local Wi-Fi with a PIN | P1 | Pro |
| REM-2 | Countdown timers ("Service starts in 5:00") | P1 | Free |
| REM-3 | Sermon notes / pastor's points as slides | P2 | Free |

### 6.12 Product and account

| ID | Requirement | Pri | Tier |
|---|---|---|---|
| ACC-1 | Free tier needs no account | P0 | Free |
| ACC-2 | Pro licence key, activates online, works offline for 30 days | P0 | Pro |
| ACC-3 | Buy Pro in-app via Paystack / Flutterwave (naira) | P0 | Pro |
| ACC-4 | Signed installer and automatic updates, never during a live service | P0 | All |
| ACC-5 | Opt-in crash reports; "Send log to support" button | P1 | All |

## 7. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | Targets in [TRD §2](TRD.md#2-performance-budgets) (e.g. under 35% CPU for 3 cameras + 720p stream on the reference PC) |
| Reliability | No single failure (camera, network, file) stops Projector or Program output. Schedule autosaves every change. |
| Usability | Every live action has a keyboard shortcut. Nothing destructive happens on a single click while live. |
| Offline | All Free features and all local Pro features work without internet. |
| Accessibility | WCAG 2.2 AA contrast, full keyboard use, visible focus (see DESIGN). |
| Install | Under 40 MB download; installs without admin rights where possible. |
| Language | English at launch; all strings ready for translation. |

## 8. Pricing and packaging

| | Free | Pro (yearly, naira) |
|---|---|---|
| Songs, hymns, scripture, notices, media | ✓ | ✓ |
| EasyWorship import | ✓ | ✓ |
| Projector output | ✓ | ✓ |
| Cameras, screen capture, layers, overlays | | ✓ |
| Program output, Multiview, stage display | | ✓ |
| Audio mixer | | ✓ |
| Stream + record | | ✓ |
| Phone remote | | ✓ |
| Support | Help centre | WhatsApp + email |

Price to be set (see PLAN open questions). Launch market: Nigeria, Windows only.

## 9. Content and licensing rules

- Ship only public-domain content: KJV, ASV, WEB, and public-domain hymn texts.
- **Never ship the SDA Hymnal or other hymnbooks.** Churches import their own files.
- Store copyright and CCLI number per song and show it on the last slide when set.
- "EasyWorship" is used only descriptively ("Import from EasyWorship"), never in branding.

## 10. Success metrics

| Metric | Target (first 6 months after launch) |
|---|---|
| Churches with the app installed | 500 |
| Weekly active churches (used on a Sunday) | 60% of installs |
| Free → Pro conversion | 8% |
| Crash-free services | 99.5% |
| Time to first service for a new user | under 15 minutes |
| Support tickets per 100 churches per month | under 5 |

## 11. Release criteria (v1.0)

- All P0 requirements in Stages 1–3 pass acceptance tests.
- Performance budgets met on the reference PC with real cameras.
- 4 consecutive real Sunday services at 3 pilot churches without a live failure.
- Installer signed; update channel tested; licence purchase tested end to end in naira.

## 12. Open questions

1. Pro price in naira; small-church discount?
2. Company name, code-signing certificate, Paystack/Flutterwave account owner.
3. Pilot churches for beta (at least 3).
4. Is EasyWorship 6/7 import needed at v1 or can it follow?
