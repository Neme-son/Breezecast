# BreezeCast — Full UI Generation Prompt

> Copy everything below the line into a UI generator (Claude, v0, Lovable, Figma Make…) or hand it to a developer.
> It is self-contained: product, layout, every screen, every state, and the end-to-end user flows.
> Layout is a **studio dock layout familiar to OBS / vMix users**, with BreezeCast's own brand — do not copy any other product's name, logo, icons or exact visuals.

---

## 0. Your task

Design and build the complete desktop UI for **BreezeCast**, a light Windows app that lets one church volunteer run the whole service visual from one screen:

- **Projection** (like EasyWorship): hymns, songs, Bible verses, notices, pictures and videos on the hall projector.
- **Live production** (like OBS / vMix): cameras, phones, screen capture, scenes, lower-thirds, audio mixer, recording and streaming.

Build every screen, dialog, panel and state listed here, wired with realistic sample data, so the full user flow in §8 can be clicked through end to end.

**Stack:** Svelte 5 + TypeScript + Vite, plain CSS with the tokens in §2 (no CSS framework), Lucide icons (`@lucide/svelte`). It runs in Microsoft Edge / WebView2 on Windows, fully offline: **no web fonts, no CDN, no remote images**. Use `Segoe UI Variable` / `Segoe UI` for the UI and the bundled Montserrat for slide text.

**Users:** church media volunteers who change every week, often in a dim booth, on an old laptop (Core i3, 8 GB, 1366×768 screen) with a projector as a second screen. Many have used OBS and EasyWorship before. They must never be unsure what is live.

---

## 1. Design principles

1. **Live is never in doubt.** Program is always framed red with "● LIVE"; Preview is framed green with "PREVIEW". State is never shown by colour alone — always a word or icon too.
2. **Dense but calm.** It is a tool, not a website: compact docks, small type, neutral dark surfaces. Colour only for state and the one action that matters most (TAKE).
3. **Familiar.** OBS users find Preview / Program, Scenes, Sources, Audio Mixer, Scene Transitions and Controls where they expect. EasyWorship users find their Service list, Songs, Bible and slide thumbnails.
4. **Keyboard first.** Every live action has a key (see §7) and a visible hint.
5. **Light on the machine.** No blur, no glass, no gradients in the UI chrome, no animated backgrounds, no shadows except menus and dialogs. Motion 80–150 ms, only for feedback.
6. **Nothing destructive on one click while live.** Deleting a live item, replacing the library or stopping a stream asks first.

---

## 2. Design tokens

**Brand:** blue (primary, interaction), yellow (accent: TAKE button, keyboard focus in dark mode), white. Dark mode is the default; light mode and "Follow Windows" are options. Red/green are reserved for Live/Preview (broadcast convention) and never used for decoration.

```css
:root {                     /* light */
  --bg:#F6F8FC; --surface:#FFFFFF; --surface-2:#EEF2F8; --surface-3:#E3E8F0; --border:#D5DCE8;
  --text:#0F172A; --text-dim:#4A5568;
  --primary:#1D4ED8; --primary-hover:#1A43BC; --primary-tint:#E3EBFD; --primary-text:#1D4ED8;
  --accent:#FFC21A; --on-accent:#1A1400; --focus:#1D4ED8;
  --live:#D92D20; --live-line:#D92D20; --preview:#15803D; --preview-line:#15803D;
  --warning:#B45309; --success:#15803D;
}
:root[data-theme="dark"] {
  --bg:#0B1220; --surface:#131C2E; --surface-2:#1A2438; --surface-3:#22304A; --border:#2A3650;
  --text:#E8EDF7; --text-dim:#9AA6BD;
  --primary:#2F6BF0; --primary-hover:#3D78F5; --primary-tint:#18264A; --primary-text:#6EA0FF;
  --focus:#FFC21A; --live-line:#E5484D; --preview-line:#2FB36A; --warning:#F59E0B; --success:#2FB36A;
}
```

All text pairs above meet WCAG 2.2 AA (4.5:1). White text sits on `--live` / `--preview` fills, never on `--live-line`.

| Token | Value |
|---|---|
| Type scale (×1.25) | 12 caption · 15 body · 19 title · 24 heading · 30 display. Dock headers 12px/600 uppercase, letter-spacing .04em. Tabular numbers for meters, timers, dB, stats. |
| Spacing | 4 · 8 · 12 · 16 · 24 · 32 px |
| Radius | 4 px inside docks, 6 px buttons/fields, 10 px monitors/dialogs |
| Borders | 1 px `--border`; state frames 3 px |
| Controls | 32 px tall in docks, 36–48 px for live controls; min hit area 32×32 |
| Icons | Lucide, 16 px in dock toolbars, 18 px in lists, 20 px in main toolbar, stroke 1.75 |
| Focus | 2 px `--focus` ring, 2 px offset, on every interactive element |

---

## 3. Main window — the Studio

Minimum 1366×768, designed for 1920×1080. Everything below is one window.

```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│ ◉ BreezeCast   File  Edit  View  Docks  Service  Tools  Help        [Projector ●] [☾] [Pro]  │ 32  menu bar
├────────────────────────────────┬──────────────────┬──────────────────────────────────────────┤
│ PREVIEW · Cam 1 + Hymn 100 V2  │   [   TAKE   ]   │ ● LIVE · Cam 1 + Hymn 100 V1             │ 28  monitor titles
│ ┌────────────────────────────┐ │   Space          │ ┌──────────────────────────────────────┐ │
│ │                            │ │ ──────────────── │ │                                      │ │
│ │     16:9 preview canvas    │ │ Quick transitions│ │       16:9 program canvas            │ │
│ │     (green 3px frame)      │ │ [ Cut          ▾]│ │       (red 3px frame)                │ │
│ │                            │ │ [ Fade 500ms   ▾]│ │       REC ● 00:42:10  STREAM ● 3.0Mb │ │
│ └────────────────────────────┘ │ [ Fade to black ]│ └──────────────────────────────────────┘ │
│ − 31% +  Fit ▾                 │ ═══▮═════ T-bar  │  Projector ▸ shows: full-screen lyrics   │ 24  monitor footers
├────────────────────────────────┴──────────────────┴──────────────────────────────────────────┤
│ Selected: Lower third (Hymn text)      [⚙ Properties]  [◐ Style]   Stream text: [Lower|Full] │ 36  context bar
├──────────────┬───────────────────────────────┬────────────┬─────────────┬──────────┬─────────┤
│ SERVICE ▢    │ SLIDES · SDAH 100 · Great Is  │ SCENES  ▢  │ SOURCES  ▢  │ AUDIO ▢  │CONTROLS │
│ [Service|    │ ┌──────┐┌──────┐┌──────┐      │ ▸ Cam 1    │ 👁🔒 Lyrics  │ Mic  ▮▮▯ │[Start   │
│  Hymns|Bible │ │V1 ●LV││Chorus││V2    │      │   Cam 2    │ 👁🔒 Logo    │ ─●─ 0dB  │ Stream] │
│  |Media]     │ └──────┘└PREV──┘└──────┘      │   Wide     │ 👁🔒 Cam 1   │ Desk ▮▯▯ │[Start   │
│ 1 Welcome    │ ┌──────┐┌──────┐              │   Announce │ 👁🔒 Backgr. │ Video ▮▯ │ Record] │
│ 2 SDAH 100 ◀ │ │Chorus││V3    │              │   Black    │             │ MASTER   │[Studio  │
│ 3 John 3:16  │ └──────┘└──────┘              │            │             │ ▮▮▮▯ −3dB│ Mode ✓] │
│ 4 Sermon     │                               │            │             │          │[Settings│
│ [+][🗑][↑][↓] │ [Edit] [Background ▾]         │[+][🗑][↑][↓]│[+][🗑][⚙][↑↓]│[⚙][≡]   │         │ docks ~40%
├──────────────┴───────────────────────────────┴────────────┴─────────────┴──────────┴─────────┤
│ ● Projector: Screen 2 · Stream: offline · REC 00:00:00 · CPU 4.4% · 30.00 / 30 fps · Saved ✓│ 24  status bar
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 3.1 Menu bar (32 px)
- Left: logo mark (blue circle with yellow dot) + "BreezeCast"; menus **File** (New service, Open service, Save service as, Import EasyWorship, Backup & restore, Exit) · **Edit** (Undo last TAKE, Cut/Copy/Paste, Preferences) · **View** (Projector window, Stage display, Multiview, Full-screen preview, Theme: Dark/Light/Follow Windows) · **Docks** (show/hide each dock, Lock docks, Reset layout) · **Service** (Add item…, Next item, Previous item, Clear service) · **Tools** (Backgrounds & themes, Camera setup, Audio setup, Hotkeys) · **Help** (Quick start, Keyboard shortcuts, Send log to support, About).
- Right: Projector status pill ("Projector ● Screen 2" green dot / "Projector off" grey), theme toggle (sun/moon), "Pro" pill (yellow) for the free tier or licence status for Pro.

### 3.2 Monitor row (≈55% height, resizable divider)
- **Preview** (left) and **Program** (right): 16:9 canvases, black letterbox, 10 px radius, 3 px frame (`--preview-line` / `--live-line`). Title above each: "PREVIEW · {scene} + {slide}" and "● LIVE · {scene} + {slide}" in 15px/600; the word LIVE in a red pill.
- Program overlays (top-right, inside frame): "REC ● 00:42:10" red pill while recording, "STREAM ● 3.0 Mbps" while streaming, "BLACK" chip when black is on.
- Under Preview: zoom (− 31% +, Fit). Under Program: "Projector shows: full-screen lyrics on Deep Blue" (click opens projector settings).
- Double-click Preview = TAKE. Double-click Program = open a full-screen operator view.

### 3.3 Transition column (200 px, between monitors)
- **TAKE** button: full width, 56 px, `--accent` fill, `--on-accent` 19px/700 "TAKE", key hint "Space" below. The only yellow button in the app. Disabled (50% opacity) when Preview equals Program.
- **Quick transitions**: stacked 32 px buttons, each with a ▾ to set duration — "Cut", "Fade (500 ms)", "Fade to black (500 ms)", "+ Add quick transition". The selected default has the blue outline.
- **T-bar**: horizontal slider (OBS/vMix style) — dragging it performs a manual fade; releasing at the end commits the TAKE.
- **Quick buttons** below: Black (B), Clear text (Esc), Logo (L), ◀ Prev / Next ▶ slide (← →).

### 3.4 Context bar (36 px)
Shows what is selected and its actions: "Selected: {source or slide}" · Properties · Style (background/text theme) · for text: "Stream text: [Lower third | Full screen]" segmented control. "No source selected" when empty.

### 3.5 Bottom docks (≈40% height)
Each dock: 28 px header (UPPERCASE title, float/close icons), content, 32 px footer toolbar with icon buttons (each with tooltip + aria-label). Docks resize by dragging dividers, can be hidden from the **Docks** menu, and "Reset layout" restores this arrangement. Below 1600 px wide, **Scenes** and **Sources** stack in one column and **Audio** shows horizontal meters.

| Dock | Content | Footer toolbar |
|---|---|---|
| **Service** (tabbed: Service · Hymns · Bible · Media) | See §4 | + Add · Delete · Move up · Move down |
| **Slides** | Grid of 16:9 slide tiles for the selected item (min 180 px). Tile: label chip (V1, Chorus, John 3:16), text in Montserrat clamped to 6 lines, state chip top-right ("● LIVE" red / "PREVIEW" green). Click = Preview, double-click = Live. | Edit item · Background for this item ▾ · Verses per slide (scripture) |
| **Scenes** | List of scenes (e.g. Cam 1, Cam 2, Wide shot, Announcements, Black). Selected = blue fill; scene in Program = red left bar + "LIVE" chip; in Preview = green left bar. Click = Preview, double-click = Live. Hotkey numbers 1–9 shown right-aligned. | + Add scene · Delete · Duplicate · Move up/down |
| **Sources** | Layers of the selected scene, top = front: e.g. "Hymn text (lower third)", "Logo", "Cam 1", "Background". Each row: type icon, name, 👁 visibility toggle, 🔒 lock toggle; lost camera shows ⚠ "Lost" in `--warning`. Drag to reorder. | + Add source · Delete · Properties · Move up/down |
| **Audio Mixer** | One channel strip per source with audio: name + device ▾, dB readout, vertical meter (green to −18, yellow to −6, red above, peak hold 1.5 s), fader with 0 dB notch, Mute (speaker icon), Monitor (headphones icon), "Stream / Hall" routing toggles, link icon for audio-follows-video. MASTER strip on the right with limiter "ON" chip. | Advanced audio ⚙ · Hidden channels · Options ▾ |
| **Controls** | Stacked full-width 36 px buttons: **Start Streaming** (becomes red "Stop Streaming 00:41:02"), **Start Recording** (becomes red "Stop Recording" + Pause button beside it), Start Virtual Camera (+ ⚙), **Studio Mode** (toggle, blue when on: shows Preview + Program; off = Program only, clicks go live), Settings. | — |

### 3.6 Status bar (24 px)
Left to right: projector state · stream state + bitrate + dropped frames (amber when > 1%) · REC timer · CPU % · fps "30.00 / 30" · "Saved ✓" (autosave) · Licence ("Free" / "Pro · 12 days offline" in amber near expiry).

---

## 4. Service dock (left, tabbed)

### 4.1 Service tab
Ordered list of tonight's items, 40 px rows: drag handle (on hover), type icon (music = hymn/song, book-open = scripture, megaphone = notice, image, film, timer), title ("SDAH 100 · Great Is Thy Faithfulness", "John 3:16–18 · KJV"), slide count. Selected = `--primary-tint` + 3 px blue left bar; item on air shows "● LIVE". Top: **+ Add** primary button (opens §5.1). Empty: "Your service is empty. Press **+ Add** or drag hymns here."

### 4.2 Hymns tab
Search field (icon, placeholder "Number, title or words…" — "100", "sdah 100" and lyric words all work, results as you type). Buttons: + New · Import EasyWorship. Backup reminder line: "Last backup 28 Nov" or amber "Not backed up yet · Backup & restore". Count line "685 hymns & songs · double-click to add". Rows: number (blue, tabular) · title · hover actions Add to service · Edit · Delete. Empty: "No hymns yet. Import your EasyWorship files or add a song."

### 4.3 Bible tab
Reference field "jn 3:16 · ps 23 · or words" with book-name autocomplete. As you type: parsed reference "John 3:16–18", "Verses per slide [1|2|3]", **Add to service** (Enter) and **Show now** (Shift+Enter), verse list preview with blue superscript numbers. Typing words shows up to 50 matching verses ("21 verses containing 'love one another'") — click fills the reference. Invalid: "John 99 isn't in the Bible. Check the chapter and verse." Footer: "King James Version · public domain · offline".

### 4.4 Media tab
Grid of thumbnails (images and videos with duration badge), + Add images or videos, double-click adds to the service, hover actions Add · Use as background · Delete. Empty: "Add pictures or videos for announcements and backgrounds."

---

## 5. Dialogs (max 640 px wide, 10 px radius, Esc closes, never open by themselves while live)

1. **Add to service** — 4×3 grid of large tiles (icon 28 px blue, name, one-line hint): Hymn / Song · Scripture · Text / Notice · Image / Video · Camera · Screen · Audio · Countdown · Import hymns · Sermon notes. Pro-only tiles have a yellow "Pro" pill. Arrow keys + Enter.
2. **Hymn / song editor** — Title, Book (e.g. SDAH), Number; Lyrics textarea ("Leave a blank line between slides. `[Chorus]` names a slide." + live slide count); live mini-preview of slides on the right; Author, Copyright/CCLI; "Add to the service now" checkbox; Cancel / Save.
3. **Notice editor** — Title, Text (blank line = new slide), background ▾; Cancel / Add.
4. **Import from EasyWorship** — "Choose .ews files" (multi), then a table: File · Hymns · Slides · Notes (warnings like "Numbers missing from this file: 3, 57"); click a file row to expand its hymn list with slide labels; duplicate notice with "Replace them?" checkbox; Close / **Import 685 hymns**; success line "685 hymns added to your library."
5. **Backgrounds & text style** — left: theme list with swatches and ★ default; right: large live preview canvas with "Preview as: Projector (full screen) | Stream (lower third)"; Name; Background [Colour | Gradient | Picture / video] with colour pickers, angle slider, media select + Upload, "Darken picture behind text %"; Font, Text colour, Max text size %, Align, Text shadow; Delete · Duplicate · Use as default · **Save**.
6. **Add source** — list: Camera / capture card · Phone camera (DroidCam / Iriun / NDI) · Screen or window · Image · Video · Text (lyrics/scripture slot) · Logo · Countdown · Audio input. Then a **Properties** panel: device ▾ with live thumbnail, resolution, crop/position (x, y, w, h), opacity; "Camera not found? Plug it in and press Refresh."
7. **Scene editor / Properties** — name, hotkey, which layers it contains, default text style for this scene (Lower third / Full / None).
8. **Recording settings** (from Start Recording ▾ or Settings → Output) — Audio source ▾, Quality (Standard 3 Mbps / High 6 Mbps), Format (MP4 / MKV), Folder, file name pattern "service-2026-12-01-1100".
9. **Stream settings** — Service (YouTube / Facebook / Custom RTMP), Stream key (masked ••••, "Show" requires click, never shown again after save), Resolution (720p default; 1080p only if the PC passed the test), "Test my PC" button with result.
10. **Settings** — left nav: General · Projector (screen ▾, test pattern, "shows: full-screen lyrics / same as Program") · Output · Stream · Audio · Video (720p/1080p, 25/30 fps) · Hotkeys (editable table) · Backup · Licence · About.
11. **Backup & restore** — Back up: summary counts, "Include pictures & videos (12, 340 MB)", **Back up now**, last backup date. Restore: choose file → summary (counts, date, skipped entries) → "Add to my library" / "Replace my library" radio → Replace shows a red warning naming exactly what will be deleted and needs a second press.
12. **Confirmations** — delete live item, stop stream, replace library, close app while live/recording: title states the consequence, primary button names the action ("Stop streaming"), Cancel is default focus.
13. **Pro upsell** (free tier tapping a Pro feature) — what Pro adds, price in naira per year, "Buy with Paystack" / "Enter licence key", "Not now".
14. **First run** (3 steps, skippable): Choose look (Dark / Light) → Choose projector screen (thumbnails of each display, "Identify screens") → Bring your songs (Import EasyWorship · Add a song · Skip).

---

## 6. Other windows

- **Projector window** — borderless full screen on the chosen display; black; renders Program's slide as full-screen text on the theme background (no cameras unless set "same as Program"); double-click toggles full screen; cursor hidden.
- **Stage display** — black; current slide large white, next slide smaller grey, clock top-right in yellow, "message to stage" banner (yellow with dark text) sent from the operator.
- **Multiview** — grid: Preview + Program large, all scenes/inputs small with labels and red/green tally borders.

---

## 7. Keyboard map (shown in Help → Keyboard shortcuts and as hints)

| Key | Action |
|---|---|
| Space / Enter | TAKE |
| ← / → | Previous / next live slide (next waits in Preview) |
| ↑ / ↓ | Previous / next service item |
| 1–9 | Scene 1–9 to Preview · Ctrl+1–9 straight to Live |
| B | Black · Esc Clear text · L Logo |
| F | Toggle Fade / Cut |
| Ctrl+N | Add to service · Ctrl+F search hymns · Ctrl+B Bible |
| Ctrl+R | Start/stop recording (asks to stop) |
| Ctrl+Z | Undo last TAKE |

Shortcuts never fire while typing in a field.

---

## 8. End-to-end user flows (build so each can be clicked through)

### Flow A — First time
1. Open BreezeCast → First-run step 1 (Dark selected) → step 2 shows two screens, user picks "Screen 2 (projector)" → step 3 "Import EasyWorship".
2. Import dialog → choose 7 `.ews` files → table shows 685 hymns, warning about missing numbers → Import → toast "685 hymns added". Studio opens with the Hymns tab filled.

### Flow B — Prepare Sunday's service (Saturday)
1. Service tab → **+ Add** → Hymn / Song → Hymns tab focuses search → type "100" → double-click "Great Is Thy Faithfulness" → appears in Service.
2. **+ Add** → Scripture → Bible tab → type "jn 3:16-18" → Enter → "John 3:16–18 · KJV" added.
3. **+ Add** → Text / Notice → "Welcome" with two slides → Add. **+ Add** → Image / Video → announcement video.
4. Drag "Welcome" to the top. Select hymn → Slides dock → Background ▾ → "Sunrise".
5. Tools → Backgrounds → create "Church Blue" with an uploaded picture, darken 35%, Montserrat, ★ Use as default → Save.
6. Hymns tab amber reminder → Backup & restore → Back up now → saved.

### Flow C — Set up cameras and scenes (Sunday 8:30)
1. Scenes dock → + → "Cam 1" → Sources + → Camera → device "Logitech C920" (live thumbnail) → OK. Add Text source (lyrics slot, lower third) and Logo.
2. Scene "Cam 2" from a phone via DroidCam; scene "Wide"; scene "Announcements" (video full screen); scene "Black".
3. Audio Mixer shows "Desk feed (USB audio)" and "Cam 1 mic"; mute Cam 1 mic; Desk feed peaks at −8 dB.
4. View → Projector window opens on Screen 2; status bar "Projector ● Screen 2".

### Flow D — Live service (Sunday 9:00)
1. Controls → **Start Recording** (choose folder once) → REC timer in Program and status bar. **Start Streaming** → YouTube → "STREAM ● 3.0 Mbps".
2. Select "Welcome" → click slide 1 → Preview → **Space** → Program fades; projector shows "Welcome to Sunday Service".
3. Scene "Cam 1" → Preview → Space. Select hymn → V1 → Space: stream shows Cam 1 + lower-third verse; projector shows full-screen verse. → steps through verses; Chorus waits in Preview each time.
4. Pastor reads: Bible tab → "ps 23" → **Shift+Enter** → shows immediately; ← → between verses; caption "Psalm 23:2 · KJV".
5. Announcement: double-click scene "Announcements" → video plays live; afterwards double-click "Cam 2".
6. Sermon: Esc clears text (camera stays). Prayer: B for black on projector and stream.

### Flow E — Problems during service
- Camera unplugged → Sources row and scene show ⚠ "Lost", Program shows next layer (no freeze), toast "Cam 1 lost — reconnecting". Plugs back in → recovers.
- Internet drops → status bar stream amber "Reconnecting (3)…", recording continues; reconnects.
- Projector cable pulled → pill "Projector off · waiting for Screen 2"; window returns when reconnected.
- Pop-up blocked → inline banner "Allow pop-ups for BreezeCast to open the projector" with Help link.
- Storage nearly full → status bar warning before recording starts.

### Flow F — After service
1. Controls → Stop Streaming → confirm dialog ("Stop the live stream? Viewers will see the stream end.") → Stop.
2. Stop Recording → toast "Saved service-2026-12-01-0900.mp4 (2.1 GB)" with "Show in folder".
3. File → Backup & restore → Back up now. Close app → no prompt (nothing live).

### Flow G — Free vs Pro
Free user clicks Start Streaming or + Add → Camera → Pro upsell dialog → "Not now" returns with nothing changed; projection features are never blocked.

---

## 9. States to design for every dock and dialog

Empty · loading (skeleton rows, never spinners on live controls) · populated · selected · in Preview (green) · in Program (red) · disabled · error (inline, `--warning` icon + text that says what to do) · offline · dark and light mode. Toasts bottom-right above the status bar, 4 s, errors persist until dismissed, never covering monitors.

---

## 10. Copy and voice

Plain words a volunteer understands: "Send to Live", "Camera lost", "Not backed up yet", "Leave a blank line between slides". Sentence case, no jargon in errors, every error says the next step. Church-neutral wording.

---

## 11. Accessibility & quality checklist (must pass)

- [ ] WCAG 2.2 AA contrast for all text in both themes; state never colour-only.
- [ ] Full keyboard operation; tab order follows visual order; visible focus on every control; no keyboard traps in docks or dialogs.
- [ ] Every icon-only button has `aria-label` and a tooltip; monitors announce "Live: Cam 1, SDAH 100 verse 2".
- [ ] Destructive actions confirm; successful actions confirm with a short toast.
- [ ] Works at 1366×768 at 125% Windows scaling with nothing cut off; docks reflow below 1600 px.
- [ ] `prefers-reduced-motion` removes all non-essential motion; outputs only use the chosen transition.
- [ ] No emoji as icons (Lucide SVG only); no web fonts or remote assets.
- [ ] Every flow in §8 can be clicked through with sample data: 685 hymns, KJV, 5 scenes, 3 audio channels, 4 themes.
