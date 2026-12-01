# BreezeCast — Design System

| | |
|---|---|
| Status | Draft 1, 2026-12-01 |
| Related | [PRD](PRD.md) · [TRD](TRD.md) · [ARCHITECTURE](ARCHITECTURE.md) · [SECURITY](SECURITY.md) · [PLAN](PLAN.md) |

---

## 1. Principles

1. **Live is never in doubt.** At any moment the operator can tell, from across the desk, what is on the projector and what is on the stream.
2. **Calm until it matters.** The interface is quiet: neutral surfaces, few colours. Colour is saved for state (Live, Preview, warnings) and the one action that matters most (TAKE).
3. **Keyboard first, mouse friendly.** Every live action has a key; every target is big enough to hit quickly in a dark booth.
4. **Familiar.** EasyWorship users find their Schedule and slides; OBS/vMix users find Preview, Program and TAKE where they expect.
5. **Light on the machine.** No blur effects, no heavy shadows, no animated backgrounds in the UI. Motion only where it explains something.

## 2. Brand

**Colours: blue, yellow, white.** Blue is the brand and the main interactive colour. Yellow is the accent for the single most important action and for focus in dark mode. White is the ground in light mode and the text in dark mode.

**Wordmark:** "BreezeCast" in the UI font, semibold, with a simple mark: a blue breeze curve over a yellow dot (the "cast"). To be designed properly before launch; until then the wordmark alone.

## 3. Colour tokens

Contrast ratios are WCAG 2.2, checked against the surface they sit on.

### 3.1 Light mode

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--bg` | `#F6F8FC` | App background | – |
| `--surface` | `#FFFFFF` | Panels, cards | – |
| `--surface-2` | `#EEF2F8` | Hover, inset areas, tabs | – |
| `--border` | `#D5DCE8` | Dividers, outlines | – |
| `--text` | `#0F172A` | Main text | 16.8 on bg |
| `--text-dim` | `#4A5568` | Secondary text, labels | 7.1 on bg |
| `--primary` | `#1D4ED8` | Primary buttons, links, selection | 6.7 with white text |
| `--primary-hover` | `#1A43BC` | Hover | – |
| `--primary-tint` | `#E3EBFD` | Selected row background | – |
| `--accent` | `#FFC21A` | TAKE button, highlights | 11.4 with `--on-accent` |
| `--on-accent` | `#1A1400` | Text on yellow | – |
| `--accent-text` | `#8A6100` | Yellow-family text on white | 5.5 on white |
| `--focus` | `#1D4ED8` | Focus ring (2 px + 2 px offset) | – |

### 3.2 Dark mode (default in the app)

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--bg` | `#0B1220` | App background | – |
| `--surface` | `#131C2E` | Panels, cards | – |
| `--surface-2` | `#1A2438` | Hover, inset areas, tabs | – |
| `--border` | `#2A3650` | Dividers, outlines | – |
| `--text` | `#E8EDF7` | Main text | 16.0 on bg |
| `--text-dim` | `#9AA6BD` | Secondary text, labels | 6.9 on surface |
| `--primary` | `#2F6BF0` | Primary buttons, selection | 4.7 with white text |
| `--primary-hover` | `#3D78F5` | Hover | – |
| `--primary-text` | `#6EA0FF` | Links / blue text on surfaces | 6.6 on surface |
| `--primary-tint` | `#18264A` | Selected row background | – |
| `--accent` | `#FFC21A` | TAKE button, highlights | 10.5 on surface |
| `--on-accent` | `#1A1400` | Text on yellow | 11.4 |
| `--focus` | `#FFC21A` | Focus ring (yellow reads best on dark) | – |

### 3.3 State colours (same meaning in both modes)

These follow broadcast convention so OBS/vMix users read them instantly. They are **not** brand colours and are never used for decoration.

| Token | Hex | Meaning | Notes |
|---|---|---|---|
| `--live` | `#D92D20` | On air: Program, Projector, REC, streaming | White text 4.8:1. Border 4.5:1 on light bg, 4.8:1 (`#E5484D` variant for borders) on dark |
| `--preview` | `#15803D` | Cued in Preview | White text 5.0:1. Border on dark uses `#2FB36A` (6.9:1) |
| `--warning` | `#B45309` (light) / `#F59E0B` (dark) | Stream unstable, input lost soon, licence expiring | Always with an icon + text |
| `--success` | `#15803D` / `#2FB36A` | Connected, saved | Used sparingly |

**Rule:** state is never shown by colour alone. LIVE also has the word "LIVE" and a filled dot; Preview has "PREVIEW"; lost inputs have an icon and "Lost".

### 3.4 Tokens in CSS

```css
:root {                     /* light */
  --bg:#F6F8FC; --surface:#FFFFFF; --surface-2:#EEF2F8; --border:#D5DCE8;
  --text:#0F172A; --text-dim:#4A5568;
  --primary:#1D4ED8; --primary-hover:#1A43BC; --primary-tint:#E3EBFD; --primary-text:#1D4ED8;
  --accent:#FFC21A; --on-accent:#1A1400; --accent-text:#8A6100; --focus:#1D4ED8;
  --live:#D92D20; --live-line:#D92D20; --preview:#15803D; --preview-line:#15803D;
  --warning:#B45309; --success:#15803D;
}
:root[data-theme="dark"] {
  --bg:#0B1220; --surface:#131C2E; --surface-2:#1A2438; --border:#2A3650;
  --text:#E8EDF7; --text-dim:#9AA6BD;
  --primary:#2F6BF0; --primary-hover:#3D78F5; --primary-tint:#18264A; --primary-text:#6EA0FF;
  --focus:#FFC21A; --live-line:#E5484D; --preview-line:#2FB36A;
  --warning:#F59E0B; --success:#2FB36A;
}
```

Theme setting: **Dark** (default) · **Light** · **Follow Windows**.

## 4. Typography

**UI font:** Segoe UI Variable (built into Windows 11; Segoe UI on Windows 10). No font download, crisp at small sizes. Numbers use tabular figures (`font-variant-numeric: tabular-nums`) in meters, timers and stats.

Scale (×1.25 steps, so each level is clearly different):

| Token | Size / line height | Weight | Use |
|---|---|---|---|
| `--fs-caption` | 12 / 16 | 500 | Labels, meta, shortcut hints, slide numbers |
| `--fs-body` | 15 / 22 | 400 | Lists, fields, buttons |
| `--fs-title` | 19 / 26 | 600 | Panel titles, dialog titles |
| `--fs-heading` | 24 / 30 | 600 | Settings page headings, empty-state titles |
| `--fs-display` | 30 / 36 | 700 | Countdown on operator screen, first-run |

**Output fonts** (projector, stream, stage) are separate and chosen per theme. Bundled (SIL OFL): **Montserrat** (default lyrics), **Noto Sans** (wide language support, scripture), **Noto Serif** (traditional hymn look). System fonts also allowed.

## 5. Spacing, shape, depth

| Token | Value |
|---|---|
| Spacing scale | 4, 8, 12, 16, 24, 32 px (`--s1`…`--s6`) |
| Radius | 6 px controls, 10 px cards and monitors, 999 px pills |
| Borders | 1 px `--border`; state borders 3 px (Live/Preview) |
| Elevation | Dialogs and menus only: `0 8px 24px rgb(0 0 0 / .24)` in dark, `.12` in light. No other shadows. |
| Min target size | 32 × 32 px (36 px for live controls) |

## 6. Layout

Minimum operator screen 1366 × 768; designed for 1920 × 1080.

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Top bar: BreezeCast · Schedule name · [Projector ●] [REC ●] [GO LIVE ●]  │ 48
├──────────────┬────────────────────────────────┬──────────────────────────┤
│ SCHEDULE     │ SLIDES                         │ PREVIEW (green)          │
│ [+ Add]      │ item title · style · Edit      │                          │
│ 1 Welcome    │ ┌────┐ ┌────┐ ┌────┐ ┌────┐    ├──── [  TAKE  ] Fade ▾ ───┤
│ 2 Hymn 100 ◀ │ │ V1 │ │ V2 │ │ V3 │ │ Ch │    │ PROGRAM (red)            │
│ 3 John 3:16  │ └────┘ └────┘ └────┘ └────┘    │                          │
│ LIBRARY tab  │                                │ Black · Clear · Logo     │
│ 280 px       │ flex                           │ 30–36% width, min 420 px │
├──────────────┴────────────────────────────────┴──────────────────────────┤
│ INPUTS  [Cam 1] [Cam 2] [Phone] [Screen] [Video] [Logo] [+]              │ 148
├──────────────────────────────────────────────────────────────────────────┤
│ AUDIO  Mic ▮▮▮▯ ─●─  Cam1 ▮▯▯ ─●─  Video ▮▮▯ ─●─        MASTER ▮▮▮▯ ─●─  │ 120 (collapsible)
└──────────────────────────────────────────────────────────────────────────┘
```

- The left column switches between **Schedule** and **Library** with tabs; search is always at the top.
- Inputs and Audio strips can collapse to a single row to give slides more space on small screens.
- Free tier hides Inputs and Audio strips and shows Projector output in place of Program.
- Panels resize by dragging dividers; layout is remembered.

## 7. Components

| Component | Spec |
|---|---|
| **TAKE button** | Full width of the monitor column, 48 px tall, `--accent` fill, `--on-accent` text, label "TAKE" + key hint "Space". Pressed state darkens 8%. The only yellow button in the app. |
| **Monitors** (Preview, Program, Projector) | 16:9, 10 px radius, 3 px border: `--preview-line` / `--live-line`. Label chip top-left ("PREVIEW", "● LIVE"). Program shows stream/rec badges top-right. |
| **Slide tile** | 16:9, `--surface`, slide text in output font scaled down, label chip (V1, Chorus). States: default, hover (border `--text-dim`), selected (primary tint), cued (green 3 px border), live (red 3 px border + red dot). Double-click = live. |
| **Schedule row** | 40 px, icon by type (Lucide: music, book-open, megaphone, image, film, video, monitor, timer), title, slide count. Selected = `--primary-tint` + 3 px left bar `--primary`. Drag handle on hover. |
| **+ Add picker** | Dialog with a 3 × 3 grid of large tiles (icon + name + one-line hint): Song/Hymn, Scripture, Text/Notice, Image, Video, Camera, Screen, Audio, Countdown. Pro-only tiles show a small "Pro" pill. Keyboard: arrows + Enter. |
| **Input tile** | 160 × 90 live thumbnail, name below, status dot. States: available, preview (green border), live (red border), lost (dimmed, warning icon, "Lost"). |
| **Audio channel** | Name, vertical or horizontal meter (green → yellow → red at -18/-6 dBFS), fader with dB readout, mute (M), Stream/Hall toggles, audio-follows-video link icon. |
| **Buttons** | Primary (blue fill, white text), Secondary (surface-2 fill, text), Ghost (text only), Danger (live red, only for destructive actions with confirm). Height 32 px (36 px in live areas). |
| **Fields** | 32 px, `--surface` fill, 1 px border, focus ring `--focus`. Errors: text below in warning colour + icon. |
| **Toasts** | Bottom-right, 4 s, never cover monitors; errors stay until dismissed. |
| **Dialogs** | Max 640 px wide; primary action right; Esc closes; never open automatically while live. |
| **Status pills** | "● LIVE", "● REC 00:42:10", "Stream 3.0 Mbps · 0 dropped", "Licence: 12 days offline". |

Icons: **Lucide** (ISC), 18 px in lists, 20 px in toolbars, 1.75 px stroke.

## 8. Interaction and keyboard

| Key | Action |
|---|---|
| Space / Enter | TAKE |
| → / ← | Next / previous live slide |
| ↓ / ↑ | Next / previous schedule item |
| 1–9 | Put input 1–9 in Preview |
| Ctrl + 1–9 | Send input 1–9 straight to Live |
| B | Black |
| Esc | Clear text (keep background) |
| L | Logo overlay on/off |
| F | Toggle Fade / Cut |
| Ctrl + F | Search library |
| Ctrl + N | + Add |
| Ctrl + Z | Undo last TAKE |

Rules:
- Shortcuts do nothing while typing in a field.
- Nothing destructive happens on one click while live; deleting a live item asks first.
- Single click = Preview, double click = Live, everywhere (slides, inputs, media).

## 9. Motion

| Where | Motion |
|---|---|
| UI hover/press | 80–120 ms colour change, no movement |
| Panels, dialogs | 150 ms fade + 4 px rise; none if Windows "Animation effects" is off (`prefers-reduced-motion`) |
| Drag reorder | Items slide 120 ms to make room |
| Outputs | Only the chosen transition (Cut, or Fade 0.2–2 s). No other animation on projector or stream. |
| Live dot | Steady, **not** blinking (blinking distracts in a dark room) |

## 10. Output design defaults

| Output | Default |
|---|---|
| Projector lyrics | Montserrat 600, white, auto-fit max 8% of screen height, 1.25 line height, text shadow 0 2px 8px rgb(0 0 0/.7), centred, safe area 5% each side, background: deep blue gradient `#14213D → #0B1220` or chosen image/video |
| Projector scripture | Noto Sans 500, reference line at bottom in `--accent` yellow at 3.5% height |
| Stream lower third | Band 25% height at bottom, `rgb(8 12 22 / .8)`, 6 px left bar in brand blue, title line in yellow caps, text white |
| Stage display | Black background, current slide large white, next slide smaller grey, clock top-right yellow, message-to-stage banner in yellow with dark text |
| Countdown | Large tabular numbers, yellow on the theme background |

## 11. Accessibility

- WCAG 2.2 AA contrast for all text (ratios in §3); state never shown by colour alone.
- Full keyboard operation; visible focus ring on every interactive element.
- Screen-reader names on all icon buttons; monitors announce "Live: Hymn 100, verse 2".
- UI scales with Windows display scaling 100–200%; nothing cut off at 1366 × 768 at 125%.
- Respect `prefers-reduced-motion` and Windows high-contrast mode (fall back to system colours).

## 12. Voice and copy

- Plain words a volunteer understands: "Send to Live", not "Execute transition". "Camera lost", not "MediaStreamTrack ended".
- Short labels, sentence case, no jargon in errors; every error says what to do next.
- Church-neutral: no denomination-specific wording in the default UI.

## 13. Empty and first-run states

| Place | Content |
|---|---|
| Empty schedule | "Your service is empty. Press **+ Add** or drag songs here." |
| Empty library | "Bring your songs in" with buttons: Import from EasyWorship · Add a song · Open sample library |
| No projector screen | "Connect a projector or second screen. It will appear here automatically." |
| No cameras (Pro) | "No cameras found. Plug in a USB camera or use DroidCam/Iriun on a phone." |
| First run | 3 steps: choose theme (dark/light) → choose projector screen → import songs. Skippable. |
