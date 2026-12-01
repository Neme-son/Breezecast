<script lang="ts">
  import { Camera, MonitorUp, X, TriangleAlert, Palette } from '@lucide/svelte';
  import { app, setPreviewBg, sendBgLive, themeOf } from '../lib/state.svelte';
  import { connectCameras, addScreen, removeInput } from '../lib/inputs';
  import type { BgSource } from '../lib/types';

  let msg = $state('');

  /** Mounts a live input's <video> inside its tile. */
  function host(node: HTMLElement, el: HTMLVideoElement) { node.append(el); return { destroy: () => el.remove() }; }

  const isPrev = (bg: BgSource) => JSON.stringify(app.preview?.bg ?? null) === JSON.stringify(bg) && !!app.preview;
  const isLive = (bg: BgSource) => JSON.stringify(app.live?.bg ?? null) === JSON.stringify(bg) && !!app.live;

  async function cams() {
    msg = '';
    try { const n = await connectCameras(); if (!n && !app.inputs.some(i => i.kind === 'camera')) msg = 'No cameras found. Plug in a USB camera, or use DroidCam / Iriun on a phone.'; }
    catch (e) { msg = 'Camera access was blocked: ' + (e as Error).message; }
  }
  async function screen() { try { await addScreen(); } catch { /* picker cancelled */ } }
</script>

<footer>
  <div class="head">
    <span class="caption muted">INPUTS — click: Preview · double-click: Live</span>
    {#if msg}<span class="caption warn">{msg}</span>{/if}
    <span class="grow"></span>
    <button class="btn sm" onclick={cams}><Camera class="icon" /> {app.inputs.some(i => i.kind === 'camera') ? 'Find more cameras' : 'Connect cameras'}</button>
    <button class="btn sm" onclick={screen}><MonitorUp class="icon" /> Add screen</button>
  </div>
  <div class="strip">
    <button class="tile" class:cue={isPrev(null)} class:live={isLive(null)} onclick={() => setPreviewBg(null)} ondblclick={() => sendBgLive(null)}>
      <span class="bgthumb"><Palette class="icon" /></span>
      <b>Background ({themeOf().name})</b>
    </button>
    {#each app.inputs as inp, i (inp.id)}
      {@const bg = { kind: 'input' as const, id: inp.id }}
      <div class="tile" class:cue={isPrev(bg)} class:live={isLive(bg)} class:lost={inp.lost}>
        <button class="hit" aria-label="{inp.name}, input {i + 1}" onclick={() => setPreviewBg(bg)} ondblclick={() => sendBgLive(bg)}>
          <span class="vid" use:host={inp.el}></span>
        </button>
        <b>{i + 1} · {inp.name}</b>
        {#if inp.lost}<span class="lostmsg"><TriangleAlert class="icon" /> Lost</span>{/if}
        <button class="x" aria-label="Remove {inp.name}" onclick={() => removeInput(inp.id)}><X class="icon" /></button>
      </div>
    {/each}
  </div>
</footer>

<style>
  footer { background: var(--surface); border-top: 1px solid var(--border); padding: var(--s2) var(--s4) var(--s3); }
  .head { display: flex; align-items: center; gap: var(--s2); margin-bottom: var(--s2); }
  .warn { color: var(--warning); }
  .strip { display: flex; gap: var(--s3); overflow-x: auto; }
  .tile {
    position: relative; flex: none; width: 160px; aspect-ratio: 16/9; border-radius: 8px; overflow: hidden; padding: 0;
    border: 3px solid var(--border); background: #000; cursor: pointer; color: #fff;
  }
  .tile.cue { border-color: var(--preview-line); }
  .tile.live { border-color: var(--live-line); }
  .tile.lost { opacity: .6; }
  .hit { position: absolute; inset: 0; border: 0; padding: 0; background: none; cursor: pointer; }
  .vid, .vid :global(video) { display: block; width: 100%; height: 100%; object-fit: cover; }
  .bgthumb { position: absolute; inset: 0; display: grid; place-items: center; background: linear-gradient(135deg, #14213D, #0B1220); color: var(--accent); }
  b { position: absolute; left: 0; right: 0; bottom: 0; font-size: var(--fs-caption); font-weight: 500; padding: 2px 6px; background: rgb(0 0 0 / .65); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: left; pointer-events: none; }
  .x { position: absolute; top: 2px; right: 2px; border: 0; background: rgb(0 0 0 / .6); color: #fff; border-radius: 4px; padding: 2px; cursor: pointer; opacity: 0; }
  .tile:hover .x, .x:focus-visible { opacity: 1; }
  .lostmsg { position: absolute; top: 4px; left: 4px; display: flex; gap: 4px; align-items: center; font-size: var(--fs-caption); color: var(--accent); background: rgb(0 0 0 / .7); padding: 2px 6px; border-radius: 4px; }
</style>
