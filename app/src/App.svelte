<script lang="ts">
  import { onMount } from 'svelte';
  import { app, load, take, step, clearText, toggleBlack, setPreviewBg, saveSettings, themeOf } from './lib/state.svelte';
  import type { Song } from './lib/types';
  import TopBar from './components/TopBar.svelte';
  import LeftPanel from './components/LeftPanel.svelte';
  import SlidesPanel from './components/SlidesPanel.svelte';
  import Monitors from './components/Monitors.svelte';
  import InputsStrip from './components/InputsStrip.svelte';
  import AddPicker from './components/AddPicker.svelte';
  import SongEditor from './components/SongEditor.svelte';
  import ImportDialog from './components/ImportDialog.svelte';
  import BackupDialog from './components/BackupDialog.svelte';
  import ThemeEditor from './components/ThemeEditor.svelte';

  type Dialog = { kind: 'add' } | { kind: 'song'; song: Song | null } | { kind: 'notice' } | { kind: 'import' } | { kind: 'themes' } | { kind: 'backup' } | null;
  let dialog = $state<Dialog>(null);
  let tab = $state<'schedule' | 'library' | 'bible' | 'media'>('schedule');

  onMount(load);

  $effect(() => { document.documentElement.dataset.theme = app.appearance; });

  // Projector window draws Live itself; send it every change.
  const bc = new BroadcastChannel('breezecast');
  const send = () => bc.postMessage({ type: 'live', live: $state.snapshot(app.live), black: app.black, theme: $state.snapshot(themeOf(app.live?.themeId)), fade: app.fade });
  bc.onmessage = e => { if (e.data?.type === 'hello') send(); };
  $effect(send);

  function onKey(e: KeyboardEvent) {
    const t = e.target as HTMLElement;
    if (dialog || t.closest('input, textarea, select, [contenteditable]') || e.altKey || e.metaKey) return;
    if (e.ctrlKey) {
      if (e.key.toLowerCase() === 'n') { e.preventDefault(); dialog = { kind: 'add' }; }
      return;
    }
    const idx = app.schedule.findIndex(i => i.id === app.selectedId);
    const map: Record<string, () => void> = {
      ' ': take, Enter: take,
      ArrowRight: () => step(1), ArrowLeft: () => step(-1),
      ArrowDown: () => { if (app.schedule.length) app.selectedId = app.schedule[Math.min(app.schedule.length - 1, idx + 1)].id; },
      ArrowUp: () => { if (app.schedule.length) app.selectedId = app.schedule[Math.max(0, idx - 1)].id; },
      b: toggleBlack, B: toggleBlack, Escape: clearText,
      f: () => { app.fade = !app.fade; saveSettings(); }, F: () => { app.fade = !app.fade; saveSettings(); },
    };
    if (/^[1-9]$/.test(e.key)) { const inp = app.inputs[+e.key - 1]; if (inp) setPreviewBg({ kind: 'input', id: inp.id }); e.preventDefault(); return; }
    const fn = map[e.key];
    if (fn) { e.preventDefault(); fn(); }
  }
</script>

<svelte:window onkeydown={onKey} />

<TopBar onThemes={() => (dialog = { kind: 'themes' })} />

<main>
  <LeftPanel bind:tab
    onAdd={() => (dialog = { kind: 'add' })}
    onEditSong={(song) => (dialog = { kind: 'song', song })}
    onImport={() => (dialog = { kind: 'import' })}
    onBackup={() => (dialog = { kind: 'backup' })} />
  <SlidesPanel onEditSong={(song) => (dialog = { kind: 'song', song })} />
  <Monitors />
</main>

<InputsStrip />

{#if dialog?.kind === 'add'}
  <AddPicker onclose={() => (dialog = null)}
    onSong={() => { tab = 'library'; dialog = null; }}
    onScripture={() => { tab = 'bible'; dialog = null; }}
    onNotice={() => (dialog = { kind: 'notice' })}
    onImport={() => (dialog = { kind: 'import' })} />
{:else if dialog?.kind === 'song'}
  <SongEditor song={dialog.song} onclose={() => (dialog = null)} />
{:else if dialog?.kind === 'notice'}
  <SongEditor notice onclose={() => (dialog = null)} />
{:else if dialog?.kind === 'import'}
  <ImportDialog onclose={() => (dialog = null)} />
{:else if dialog?.kind === 'backup'}
  <BackupDialog onclose={() => (dialog = null)} />
{:else if dialog?.kind === 'themes'}
  <ThemeEditor onclose={() => (dialog = null)} />
{/if}

<style>
  :global(#app) { height: 100vh; display: grid; grid-template-rows: 48px 1fr auto; }
  main {
    display: grid; min-height: 0;
    grid-template-columns: minmax(260px, 300px) 1fr minmax(420px, 34vw);
    border-top: 1px solid var(--border);
  }
</style>
