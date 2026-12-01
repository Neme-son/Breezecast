# BreezeCast

Church projection and live production in one light app — hymns, Bible, cameras, lower thirds, recording and streaming.

| Folder | What it is |
|---|---|
| [`app/`](app/) | The app (Svelte 5 + Vite, runs in Edge/Chrome; Tauri desktop build to follow). See [app/README.md](app/README.md). |
| [`docs/`](docs/) | Plan, PRD, TRD, architecture, security, design, UI prompt |
| [`stage0/`](stage0/) | Performance test page and measurement script |

Design: Figma file "BreezeCast — Studio UI".

```powershell
cd app; npm install; npm run dev
```

## Installing BreezeCast on Windows

1. Open the repository's **Actions** tab on GitHub, open the newest green **CI** run on `main`, and
   download **breezecast-windows-installer** under *Artifacts*. It arrives as a `.zip`.
2. Right-click the zip → **Extract All**. Inside is `BreezeCast_<version>_x64-setup.exe`.
3. Double-click the setup file. Windows SmartScreen says *"Windows protected your PC"* because the
   installer isn't code-signed yet: click **More info → Run anyway**.
4. The installer needs no admin rights; it installs for the current Windows user and adds BreezeCast
   to the Start menu. If the PC lacks Microsoft Edge WebView2, the installer downloads it (internet needed once).
5. Start BreezeCast from the Start menu. For the projector, connect it and press **Win+P → Extend**
   before pressing **Projector**.

Recordings from the desktop app are saved to **Videos\BreezeCast**. To uninstall: Settings → Apps →
Installed apps → BreezeCast → Uninstall (your hymns and settings stay unless you remove them).
