<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { app, load, take, step, toggleText, toggleBlack, setPreviewBg, saveSettings, saveServices, studioSetup, themeOf, nextSlide, orderedItems } from './lib/state.svelte';
  import './lib/projectorFeed';
  import { dialog, openDialog, closeDialog } from './lib/ui.svelte';
  import { restoreChannels } from './lib/audio.svelte';
  import { loadRecordings } from './lib/recorder.svelte';
  import Sidebar from './components/Sidebar.svelte';
  import Overlays from './components/Overlays.svelte';
  import Studio from './pages/Studio.svelte';
  import Planner from './pages/Planner.svelte';
  import Hymns from './pages/Hymns.svelte';
  import Bible from './pages/Bible.svelte';
  import Media from './pages/Media.svelte';
  import Backgrounds from './pages/Backgrounds.svelte';
  import Recordings from './pages/Recordings.svelte';
  import Settings from './pages/Settings.svelte';
  import AddPicker from './components/AddPicker.svelte';
  import SongEditor from './components/SongEditor.svelte';
  import ImportDialog from './components/ImportDialog.svelte';
  import BackupDialog from './components/BackupDialog.svelte';
  import HymnPicker from './components/HymnPicker.svelte';
  import BibleDialog from './components/BibleDialog.svelte';
  import NewService from './components/NewService.svelte';
  import FirstRun from './components/FirstRun.svelte';
  import GoLive from './components/GoLive.svelte';
  import { loadStreamCfg } from './lib/streamer.svelte';

  onMount(async () => {
    // Never-released Web Lock: stops Chromium/WebView2 freezing this window when it is minimised,
    // so recording, streaming and the projector feed keep going (Tauri can't disable throttling on Windows).
    navigator.locks?.request('breezecast-keep-running', () => new Promise(() => {}));
    await load();
    loadRecordings();
    loadStreamCfg();
    restoreChannels();
    if (!app.firstRunDone) openDialog('firstRun');
  });

  $effect(() => { document.documentElement.dataset.theme = app.appearance; });

  // Projector and stage windows draw Live themselves; send them every change.
  const bc = new BroadcastChannel('breezecast');
  const send = () => bc.postMessage({
    type: 'live', live: $state.snapshot(app.live), black: app.black, theme: $state.snapshot(themeOf(app.live?.themeId)), fade: app.fade,
    ticker: app.tickerOn && app.ticker.onProjector ? $state.snapshot(app.ticker) : null,
    next: nextSlide(), message: app.stageMessage,
    lowerThird: $state.snapshot(app.lowerThird), nameTag: app.nameTagOn ? $state.snapshot(app.nameTag) : null,
  });
  bc.onmessage = e => { if (e.data?.type === 'hello') send(); };
  $effect(send);

  // Every change is saved as it happens; while a session is selected, its Studio setup follows too.
  $effect(() => { if (app.ready) saveSettings(); });
  $effect(() => { if (app.ready) saveServices(); });
  $effect(() => { const s = app.sessions.find(x => x.id === app.sessionId), now = studioSetup(), svc = app.activeServiceId; if (s) untrack(() => Object.assign(s, { setup: now, serviceId: svc, updated: Date.now() })); });

  function onKey(e: KeyboardEvent) {
    const t = e.target as HTMLElement;
    if (dialog.kind || t.closest('input, textarea, select, [contenteditable], dialog') || e.altKey || e.metaKey) return;
    if (e.ctrlKey) {
      const k = e.key.toLowerCase();
      if (k === 'n') { e.preventDefault(); openDialog('add'); }
      if (k === 'b') { e.preventDefault(); openDialog('bible'); }
      if (k === 'h') { e.preventDefault(); openDialog('hymnPicker'); }
      return;
    }
    const items = orderedItems(); const idx = items.findIndex(i => i.id === app.selectedId);
    const map: Record<string, () => void> = {
      ' ': take, Enter: take,
      ArrowRight: () => step(1), ArrowLeft: () => step(-1),
      ArrowDown: () => { if (items.length) app.selectedId = items[Math.min(items.length - 1, idx + 1)].id; },
      ArrowUp: () => { if (items.length) app.selectedId = items[Math.max(0, idx - 1)].id; },
      b: toggleBlack, B: toggleBlack, Escape: toggleText,
      f: () => { app.fade = !app.fade; saveSettings(); }, F: () => { app.fade = !app.fade; saveSettings(); },
      t: () => (app.tickerOn = !app.tickerOn), T: () => (app.tickerOn = !app.tickerOn),
      n: () => (app.nameTagOn = !app.nameTagOn), N: () => (app.nameTagOn = !app.nameTagOn),
    };
    if (app.page === 'studio' && /^[1-9]$/.test(e.key)) { const inp = app.inputs[+e.key - 1]; if (inp) setPreviewBg({ kind: 'input', id: inp.id }); e.preventDefault(); return; }
    const fn = app.page === 'studio' || e.key === 'Escape' ? map[e.key] : undefined;
    if (fn) { e.preventDefault(); fn(); }
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="shell">
  <Sidebar onBackup={() => openDialog('backup')} />
  <main>
    {#if !app.ready}
      <p class="empty">Loading…</p>
    {:else if app.page === 'studio'}<Studio />
    {:else if app.page === 'planner'}<Planner />
    {:else if app.page === 'hymns'}<Hymns />
    {:else if app.page === 'bible'}<Bible />
    {:else if app.page === 'media'}<Media />
    {:else if app.page === 'backgrounds'}<Backgrounds />
    {:else if app.page === 'recordings'}<Recordings />
    {:else}<Settings />{/if}
  </main>
</div>

{#if dialog.kind === 'add'}<AddPicker onclose={closeDialog} />
{:else if dialog.kind === 'song'}<SongEditor song={dialog.song} onclose={closeDialog} />
{:else if dialog.kind === 'notice'}<SongEditor notice onclose={closeDialog} />
{:else if dialog.kind === 'import'}<ImportDialog onclose={closeDialog} />
{:else if dialog.kind === 'backup'}<BackupDialog onclose={closeDialog} />
{:else if dialog.kind === 'hymnPicker'}<HymnPicker onclose={closeDialog} />
{:else if dialog.kind === 'bible'}<BibleDialog onclose={closeDialog} />
{:else if dialog.kind === 'newService'}<NewService onclose={closeDialog} />
{:else if dialog.kind === 'firstRun'}<FirstRun onclose={closeDialog} />
{:else if dialog.kind === 'goLive'}<GoLive onclose={closeDialog} />{/if}

<Overlays />

<style>
  :global(#app) { height: 100vh; }
  .shell { display: flex; height: 100vh; }
  main { flex: 1; min-width: 0; display: flex; flex-direction: column; min-height: 0; }
</style>
