<script lang="ts">
  import { onMount } from 'svelte';
  import { ChevronLeft, ChevronRight, Eraser, Square } from '@lucide/svelte';
  import { app, take, step, clearText, toggleBlack, saveSettings } from '../lib/state.svelte';
  import { attach } from '../lib/compositor';
  import { rec, clock } from '../lib/recorder.svelte';

  let prev: HTMLCanvasElement, prog: HTMLCanvasElement;
  onMount(() => attach(prev, prog));
</script>

<section>
  <div class="mon">
    <span class="chip preview tag">PREVIEW</span>
    <canvas bind:this={prev} width="640" height="360" aria-label="Preview: {app.preview?.text?.title ?? 'empty'}"></canvas>
  </div>

  <div class="takerow">
    <button class="take" onclick={take} disabled={!app.preview}>TAKE <kbd>Space</kbd></button>
    <button class="btn" class:on={app.fade} onclick={() => { app.fade = !app.fade; saveSettings(); }} title="F">{app.fade ? 'Fade' : 'Cut'}</button>
  </div>

  <div class="mon live">
    <span class="chip live tag"><span class="dot"></span>LIVE</span>
    {#if rec.state !== 'idle'}<span class="chip live rec">● REC {clock(rec.seconds)}</span>{/if}
    <canvas bind:this={prog} width="640" height="360" aria-label="Live: {app.live?.text?.title ?? (app.black ? 'black' : 'empty')}"></canvas>
  </div>

  <div class="quick">
    <button class="btn" onclick={() => step(-1)} title="←"><ChevronLeft class="icon" /> Prev</button>
    <button class="btn" onclick={() => step(1)} title="→">Next <ChevronRight class="icon" /></button>
    <button class="btn" onclick={clearText} title="Esc"><Eraser class="icon" /> Clear text</button>
    <button class="btn" class:on={app.black} onclick={toggleBlack} title="B"><Square class="icon" /> Black</button>
  </div>
  <p class="caption muted keys"><kbd>Space</kbd> take · <kbd>←</kbd><kbd>→</kbd> live slides · <kbd>B</kbd> black · <kbd>Esc</kbd> clear · <kbd>F</kbd> fade/cut · <kbd>1</kbd>–<kbd>9</kbd> camera to preview</p>
</section>

<style>
  section { display: flex; flex-direction: column; gap: var(--s3); padding: var(--s3) var(--s4); overflow: auto; background: var(--surface); border-left: 1px solid var(--border); }
  .mon { position: relative; }
  .mon canvas { width: 100%; aspect-ratio: 16/9; display: block; background: #000; border-radius: 10px; border: 3px solid var(--preview-line); }
  .mon.live canvas { border-color: var(--live-line); }
  .tag { position: absolute; top: 10px; left: 10px; }
  .rec { position: absolute; top: 10px; right: 10px; font-variant-numeric: tabular-nums; }
  .takerow { display: flex; gap: var(--s2); }
  .take {
    flex: 1; height: 48px; border-radius: 6px; border: 0; cursor: pointer;
    background: var(--accent); color: var(--on-accent); font-weight: 700; font-size: var(--fs-title); letter-spacing: .06em;
  }
  .take:hover { filter: brightness(.95); }
  .take:active { filter: brightness(.9); }
  .take:disabled { opacity: .5; cursor: default; }
  .take kbd { font-size: var(--fs-caption); font-weight: 600; opacity: .7; margin-left: var(--s2); background: none; border-color: currentColor; }
  .takerow .btn { height: 48px; min-width: 72px; justify-content: center; }
  .quick { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: var(--s2); }
  .quick .btn { height: 36px; justify-content: center; }
  .keys { margin: 0; }
  kbd { font-family: inherit; border: 1px solid var(--border); border-radius: 4px; padding: 0 4px; background: var(--surface-2); }
</style>
