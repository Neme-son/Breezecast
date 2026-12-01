<script lang="ts">
  import { MonitorUp, Circle, Pause, Play, Square, Radio, Sun, Moon, Presentation } from '@lucide/svelte';
  import { app, activeService, saveSettings, updateService, DEFAULT_SERVICE_NAME } from '../../lib/state.svelte';
  import { rec, startRecording, stopRecording, togglePause, clock } from '../../lib/recorder.svelte';
  import { openWindow } from '../../lib/windows';
  import { ask, openDialog } from '../../lib/ui.svelte';
  import { live, endStream } from '../../lib/streamer.svelte';
  import { isTauri } from '@tauri-apps/api/core';
  const desktop = isTauri();
  const names = { youtube: 'YouTube', facebook: 'Facebook' };
  async function end() { if (await ask({ title: 'End the stream?', body: `Viewers on ${live.targets.map(t => names[t]).join(' and ')} will see the broadcast end (${clock(live.seconds)} so far).`, confirm: 'End stream', danger: true })) endStream(); }

  let menu = $state(false);
  const svc = $derived(activeService());
  async function stop() { if (await ask({ title: 'Stop recording?', body: `The file will be saved and closed (${clock(rec.seconds)} so far).`, confirm: 'Stop recording', danger: true })) stopRecording(); }
  function toggleTheme() { app.appearance = app.appearance === 'dark' ? 'light' : 'dark'; saveSettings(); }
</script>

<header>
  <nav class="crumbs" aria-label="Breadcrumb">
    <button class="link" onclick={() => (app.page = 'planner')}>Services</button><span class="muted">/</span><input class="name" value={svc?.name} maxlength="80" aria-label="Service name (click to rename)" title="Click to rename this service"
      onchange={(e) => svc && updateService(svc.id, { name: (e.currentTarget as HTMLInputElement).value.trim() || DEFAULT_SERVICE_NAME })}
      onkeydown={(e) => { if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur(); }} />
  </nav>
  <span class="grow"></span>
  <span class="chip {app.projectorOpen ? 'sky' : ''}">{app.projectorOpen ? 'Projector · on' : 'Projector · off'}</span>
  <button class="btn" onclick={() => openWindow('projector')}><MonitorUp class="icon" /> Projector</button>
  <button class="btn" onclick={() => openWindow('stage')} title="Confidence monitor for singers and the preacher"><Presentation class="icon" /> Stage</button>

  {#if rec.state === 'idle'}
    <div class="pop">
      <button class="btn" onclick={() => (menu = !menu)} aria-expanded={menu}><Circle class="icon rec" /> Record</button>
      {#if menu}
        <div class="menu" role="dialog" aria-label="Recording options">
          <p class="h-s">Record <span class="accent">this service</span></p>
          <label class="lbl">Quality
            <select class="field" bind:value={rec.quality}><option value="standard">Standard · 720p · 3 Mbps</option><option value="high">High · 720p · 6 Mbps</option></select>
          </label>
          <p class="caption muted">Records the Live output with the Audio mixer's sound. {desktop ? 'Saved to Videos\\BreezeCast as it goes.' : "You'll choose where to save; it's written as it goes."}</p>
          <button class="btn danger" onclick={() => { menu = false; startRecording(svc?.name); }}><Circle class="icon" /> Start recording</button>
        </div>
      {/if}
    </div>
  {:else}
    <span class="chip live tabnum"><span class="dot"></span>{rec.state === 'paused' ? 'PAUSED' : 'REC'} {clock(rec.seconds)}</span>
    <button class="btn icon-only" aria-label={rec.state === 'paused' ? 'Resume' : 'Pause'} onclick={togglePause}>{#if rec.state === 'paused'}<Play class="icon" />{:else}<Pause class="icon" />{/if}</button>
    <button class="btn" onclick={stop}><Square class="icon" /> Stop</button>
  {/if}

  {#if live.state === 'live'}
    <span class="chip live tabnum" title="Streaming to {live.targets.map(t => names[t]).join(' and ')}"><Radio class="icon" /> LIVE {clock(live.seconds)}</span>
    <button class="btn" onclick={end}><Square class="icon" /> End stream</button>
  {:else}
    <button class="btn primary" disabled={!desktop || live.state === 'starting'} title={desktop ? 'Stream to YouTube and Facebook' : 'Live streaming works in the BreezeCast desktop app'} onclick={() => openDialog('goLive')}><Radio class="icon" /> {live.state === 'starting' ? 'Connecting…' : 'Go live'}</button>
  {/if}
  <button class="btn icon-only" onclick={toggleTheme} aria-label="Switch to {app.appearance === 'dark' ? 'light' : 'dark'} mode">{#if app.appearance === 'dark'}<Sun class="icon" />{:else}<Moon class="icon" />{/if}</button>
</header>

<style>
  header { display: flex; align-items: center; gap: 10px; min-height: 40px; }
  .crumbs { display: flex; align-items: center; gap: 6px; }
  .name { font-weight: 500; border: 1px solid transparent; background: none; border-radius: 6px; padding: 2px 6px; width: 22ch; }
  .name:hover { border-color: var(--border); }
  .name:focus { border-color: var(--crimson); background: var(--surface); }
  .link { background: none; border: 0; padding: 0; color: var(--text-dim); cursor: pointer; }
  .link:hover { color: var(--text); }
  :global(.icon.rec) { color: var(--live-line); }
  .pop { position: relative; }
  .menu { position: absolute; right: 0; top: 44px; z-index: 30; width: 300px; display: grid; gap: 12px; padding: 16px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-card); box-shadow: var(--shadow-dialog); }
</style>
