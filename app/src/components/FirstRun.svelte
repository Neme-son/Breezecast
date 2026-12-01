<script lang="ts">
  import { Sun, Moon, Monitor, Upload, Music } from '@lucide/svelte';
  import Modal from './Modal.svelte';
  import { app, saveSettings } from '../lib/state.svelte';
  import { listScreens } from '../lib/windows';
  import { openDialog } from '../lib/ui.svelte';

  let { onclose }: { onclose: () => void } = $props();
  let stepN = $state(0);
  let screens = $state<Awaited<ReturnType<typeof listScreens>>>([]);

  async function next() {
    stepN++;
    if (stepN === 1) screens = await listScreens();
  }
  async function finish(then?: 'import' | 'song') {
    app.firstRunDone = true; await saveSettings();
    if (then) openDialog(then); else onclose();
  }
  const setLook = (a: 'light' | 'dark') => { app.appearance = a; saveSettings(); };
</script>

<Modal onclose={() => finish()}>
  <div class="dlg">
    <div class="dots" aria-label="Step {stepN + 1} of 3">{#each [0, 1, 2] as i (i)}<span class:on={i <= stepN}></span>{/each}</div>
    {#if stepN === 0}
      <div><span class="eyebrow marked">Welcome to BreezeCast</span><h2 class="h-l">Pick a <span class="accent">look</span></h2>
        <p class="muted">Light suits a bright sanctuary; dark is easier on the eyes in a dim booth. Change it any time in Settings.</p></div>
      <div class="pick">
        <button class:on={app.appearance === 'light'} onclick={() => setLook('light')}><Sun class="icon md" /> Light</button>
        <button class:on={app.appearance === 'dark'} onclick={() => setLook('dark')}><Moon class="icon md" /> Dark</button>
      </div>
    {:else if stepN === 1}
      <div><span class="eyebrow marked">Projector</span><h2 class="h-l">Your <span class="accent">screens</span></h2>
        <p class="muted">Plug the projector in and set Windows to <b>Extend</b> (Win+P). BreezeCast opens the projector window on the second screen.</p></div>
      <ul class="screens">
        {#each screens as s, i (i)}<li><Monitor class="icon md" /><span class="grow">{s.label || (s.isPrimary ? 'This screen' : 'Second screen')}</span><span class="caption muted tabnum">{s.availWidth}×{s.availHeight}</span>{#if !s.isPrimary}<span class="chip sky">Projector</span>{/if}</li>{/each}
      </ul>
      {#if screens.length < 2}<p class="caption muted">Only one screen found. You can still continue; the projector opens as a window.</p>{/if}
    {:else}
      <div><span class="eyebrow marked">Songs</span><h2 class="h-l">Bring in your <span class="accent">hymns</span></h2>
        <p class="muted">Import .ews hymn files you already have, or type a song in. Everything stays on this PC.</p></div>
      <div class="pick">
        <button onclick={() => finish('import')}><Upload class="icon md" /> Import hymn files</button>
        <button onclick={() => finish('song')}><Music class="icon md" /> Type a song</button>
      </div>
    {/if}
    <div class="row end">
      <button class="btn ghost" onclick={() => finish()}>Skip</button>
      <span class="grow"></span>
      {#if stepN > 0}<button class="btn" onclick={() => stepN--}>Back</button>{/if}
      {#if stepN < 2}<button class="btn primary" onclick={next}>Continue</button>{:else}<button class="btn primary" onclick={() => finish()}>Start using BreezeCast</button>{/if}
    </div>
  </div>
</Modal>

<style>
  .dots { display: flex; gap: 6px; }
  .dots span { width: 24px; height: 4px; border-radius: 2px; background: var(--border); }
  .dots span.on { background: var(--crimson); }
  .dlg > div p { margin-top: 8px; }
  .pick { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .pick button { display: flex; align-items: center; gap: 10px; height: 64px; padding: 0 18px; border: 1px solid var(--border); border-radius: var(--r-card); background: var(--surface); cursor: pointer; font-weight: 600; }
  .pick button:hover { border-color: var(--crimson); }
  .pick button.on { border: 2px solid var(--crimson); background: var(--sky); color: var(--on-sky); }
  .screens { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .screens li { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border: 1px solid var(--border); border-radius: var(--r-card); }
</style>
