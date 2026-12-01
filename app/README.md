# BreezeCast — web app (v0.1)

Runs in Microsoft Edge or Google Chrome. Same code will later be wrapped in Tauri for the Windows app (see `../docs`).

## Run

```powershell
cd BreezeCast/app
npm install      # first time only
npm run dev      # opens on http://localhost:5180
```

`npm test` runs the importer and slide tests. `npm run build` makes a production build in `dist/`.

## What works

| Area | Features |
|---|---|
| Hymns & songs | Library with search by number (`100`, `sdah 100`), title or words; add/edit/delete; slide labels (`[Chorus]`); author, copyright |
| Hymn file import | `.ews` schedule files (format v5), several at once; preview table with hymn and slide counts and warnings (e.g. missing numbers); duplicates skipped or replaced |
| Scripture | KJV bundled (public domain, offline). **Bible** tab: type `jn 3:16`, `john 3 16-18`, `ps 23`, `1 cor 13:4-7`, `rom 8:28-9:1`; Enter adds to the service, Shift+Enter shows it now; 1–3 verses per slide; word search ("love one another"); the caption shows the verse on screen ("John 3:17 · KJV") |
| Service | **Add** picker (hymn, notice, image/video, camera, screen, import); drag to reorder; saved automatically |
| Live control | Click slide = Preview, double-click = Live, **TAKE** (Space), Fade/Cut, ←/→ live slides with next slide waiting in Preview, Black (B), Clear text (Esc), 1–9 cameras to Preview |
| Projector | Separate window (second screen when the browser allows), full-screen text, draws itself, double-click for full screen |
| Stream text | Lower third or full screen on the Program output |
| Backgrounds | Themes with colour, gradient, uploaded picture or video; font, colour, size, alignment, shadow, darkening; per-item background; default background |
| Cameras | USB cameras, capture cards, phone apps (DroidCam/Iriun), screen capture; lost-camera badge |
| Recording | Records Program + chosen microphone/audio interface to MP4 (WebM fallback), written to disk as it goes; pause/resume; level meter; Standard (3 Mbps) / High (6 Mbps) |
| Look | Blue/yellow/white design system, dark and light mode |

## Notes

- Data is stored in the browser (IndexedDB) on this PC. Clearing the browser's site data deletes it, so use **Hymns → Backup & restore** regularly (the link turns amber after 7 days). A backup is one `.breezecast` file with hymns, backgrounds, the service, settings and optionally pictures/videos; restore can add to the library or replace it.
- Background videos play muted; recording audio comes from the chosen microphone/audio interface only.
- Pop-ups must be allowed for the projector window.

## Desktop app (Tauri)

The Windows app wraps this same UI in Tauri 2 (`src-tauri/`). Rust adds the output windows: the
projector and stage display open borderless and full screen on the second monitor.

- **Installer from CI:** every push to `main` runs the `desktop` job in GitHub Actions and uploads
  `breezecast-windows-installer` (an NSIS `.exe`). You can also start it by hand from the Actions tab.
- **Building locally** needs Rust (rustup) and Visual Studio Build Tools with the C++ workload, about
  8–10 GB of free disk. Then `npm run tauri dev` to run it, or `npm run tauri build` for the installer.
