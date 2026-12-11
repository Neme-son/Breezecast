<script lang="ts">
  import { onMount } from 'svelte';
  import { ChevronLeft, ChevronRight, Square, Eraser } from '@lucide/svelte';
  import { app, take, step, clearText, toggleBlack, saveSettings, themeOf } from '../../lib/state.svelte';
  import { attach, detach, tbar, releaseTbar, monitor } from '../../lib/compositor.svelte';
  import { rec, clock } from '../../lib/recorder.svelte';
  import type { Scene } from '../../lib/types';

  let prev: HTMLCanvasElement, prog: HTMLCanvasElement;
  onMount(() => { attach(prev, prog); return detach; });

  function describe(s: Scene | null): string {
    if (!s) return 'Nothing yet';
    const bg = s.bg?.kind === 'input' ? app.inputs.find(i => i.id === s.bg!.id)?.name ?? 'Camera'
      : s.bg?.kind === 'media' ? app.media.find(m => m.id === s.bg!.id)?.name ?? 'Media' : themeOf(s.themeId).name;
    return s.text ? `${bg}  +  ${s.text.title}, ${s.text.label}` : bg;
  }
  const fadeTo = () => { app.fade = true; saveSettings(); toggleBlack(); };
</script>

<section class="row">
  <div class="card mon">
    <div class="top">
      <span class="chip preview">PREVIEW</span>
      <span class="grow desc">{describe(app.preview)}</span>
      <span class="caption muted">{monitor.view === 'projector' ? 'As projected' : 'As streamed'} · Space to take</span>
    </div>
    <canvas bind:this={prev} width="640" height="360" class="cv cue" aria-label="Preview: {describe(app.preview)}"></canvas>
  </div>

  <div class="tc">
    <button class="take" onclick={take} disabled={!app.preview}>TAKE<small>Space</small></button>
    <p class="eyebrow">Quick transitions</p>
    <button class="qt" class:on={!app.fade} onclick={() => { app.fade = false; saveSettings(); }}>Cut</button>
    <button class="qt" class:on={app.fade} onclick={() => { app.fade = true; saveSettings(); }}>Fade · 500 ms</button>
    <button class="qt" class:on={app.black} onclick={fadeTo}>Fade to black</button>
    <label class="eyebrow tlabel" for="tbar">T-bar</label>
    <input id="tbar" type="range" min="0" max="1" step="0.01" bind:value={tbar.value} onpointerup={releaseTbar} onkeyup={releaseTbar} disabled={!app.preview} aria-label="T-bar: drag to mix Preview into Live" />
    <div class="grid2">
      <button class="btn sm" onclick={() => step(-1)} title="←"><ChevronLeft class="icon" /> Prev</button>
      <button class="btn sm" onclick={() => step(1)} title="→">Next <ChevronRight class="icon" /></button>
      <button class="btn sm" class:on={app.black} onclick={toggleBlack} title="B"><Square class="icon" /> Black</button>
      <button class="btn sm" onclick={clearText} title="Esc"><Eraser class="icon" /> Clear</button>
    </div>
  </div>

  <div class="card mon">
    <div class="top">
      <span class="chip live"><span class="dot"></span>LIVE</span>
      <span class="grow desc">{app.black ? 'Black' : describe(app.live)}</span>
      {#if rec.state !== 'idle'}<span class="chip live tabnum"><span class="dot"></span>REC {clock(rec.seconds)}</span>{/if}
      <div class="seg" role="group" aria-label="What the monitors show">
        <button class:on={monitor.view === 'projector'} onclick={() => (monitor.view = 'projector')} title="Exactly what the projector shows">Projector</button>
        <button class:on={monitor.view === 'stream'} onclick={() => (monitor.view = 'stream')} title="What the stream and recording carry (lower thirds, name tag, cameras)">Stream</button>
      </div>
    </div>
    <canvas bind:this={prog} width="640" height="360" class="cv live" aria-label="Live: {describe(app.live)}"></canvas>
  </div>
</section>

<style>
  .row { display: flex; gap: 10px; align-items: stretch; }
  .mon { flex: 1; min-width: 0; padding: 10px; gap: 8px; }
  .top { display: flex; align-items: center; gap: 8px; min-height: 24px; }
  .desc { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cv { width: 100%; aspect-ratio: 16/9; max-height: var(--mon-h, 34vh); object-fit: contain; display: block; border-radius: 10px; background: var(--monitor); border: 2px solid var(--preview-line); }
  .cv.live { border-color: var(--live-line); }
  .tc { width: 170px; flex: none; display: flex; flex-direction: column; gap: 6px; }
  .take { border: 0; border-radius: var(--r-card); background: var(--orange); color: var(--on-orange); cursor: pointer; padding: 10px 0 9px; font: 700 18px/1 var(--font); letter-spacing: 2px; display: grid; gap: 4px; justify-items: center; }
  .take small { font: 500 12px/1 var(--font); letter-spacing: 0; }
  .take:hover { filter: brightness(.96); }
  .take:disabled { opacity: .5; cursor: default; }
  .eyebrow { margin-top: 4px; }
  .qt { height: 30px; border-radius: var(--r-control); border: 1px solid var(--border); background: var(--surface); text-align: left; padding: 0 12px; cursor: pointer; }
  .qt.on { border: 1.5px solid var(--crimson); color: var(--crimson-text); font-weight: 500; }
  .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 4px; }
</style>
