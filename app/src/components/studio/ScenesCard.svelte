<script lang="ts">
  import { Camera, MonitorUp, X, TriangleAlert, Wifi } from '@lucide/svelte';
  import { app, setPreviewBg, sendBgLive, themeOf } from '../../lib/state.svelte';
  import { connectCameras, addScreen, addIpCamera, removeInput } from '../../lib/inputs';
  import { isTauri } from '@tauri-apps/api/core';
  import { toast } from '../../lib/ui.svelte';
  import type { BgSource } from '../../lib/types';

  const same = (a: BgSource | undefined, b: BgSource) => JSON.stringify(a ?? null) === JSON.stringify(b);
  const tally = (bg: BgSource) => app.live && same(app.live.bg, bg) ? 'live' : app.preview && same(app.preview.bg, bg) ? 'cue' : '';
  function host(node: HTMLElement, el: HTMLVideoElement) { node.append(el); return { destroy: () => el.remove() }; }
  async function cams() {
    try { const n = await connectCameras(); if (!n && !app.inputs.some(i => i.kind === 'camera')) toast('warn', 'No cameras found', 'Plug in a USB camera, or use DroidCam / Iriun on a phone.'); else if (n) toast('ok', `${n} camera${n === 1 ? '' : 's'} connected`); }
    catch (e) { toast('err', 'Camera access was blocked', (e as Error).message); }
  }
  async function screen() {
    try { await addScreen(); }
    catch (e) {
      const err = e as Error;
      if (err.name === 'AbortError' || /cancel/i.test(err.message)) return; // closed the picker
      toast('err', 'Screen sharing did not start', err.name === 'NotAllowedError' ? 'Permission was refused. In Windows Settings → Privacy & security → Screen capture, allow BreezeCast, then try again.' : err.message);
    }
  }
  const desktop = isTauri();
  let ipOpen = $state(false), ipAddr = $state(''), ipBusy = $state(false);
  async function addIp(e: SubmitEvent) {
    e.preventDefault();
    ipBusy = true;
    try { await addIpCamera(ipAddr); toast('ok', 'IP camera connected'); ipOpen = false; ipAddr = ''; }
    catch (err) { toast('err', 'Could not connect to the camera', String((err as Error).message ?? err)); }
    finally { ipBusy = false; }
  }
</script>

<section class="card">
  <div class="card-head">
    <span class="title">Scenes</span>
    <button class="btn ghost icon-only sm" aria-label="Connect cameras" title="Connect cameras" onclick={cams}><Camera class="icon" /></button>
    {#if desktop}<button class="btn ghost icon-only sm" aria-label="Add IP camera" title="Add a camera over Wi-Fi (DroidCam, IP webcam)" aria-expanded={ipOpen} onclick={() => (ipOpen = !ipOpen)}><Wifi class="icon" /></button>{/if}
    <button class="btn ghost icon-only sm" aria-label="Add screen" title="Share a screen, window or browser tab" onclick={screen}><MonitorUp class="icon" /></button>
  </div>
  {#if ipOpen}
    <form class="ip" onsubmit={addIp}>
      <input class="field sm" bind:value={ipAddr} required placeholder="192.168.1.20:4747" aria-label="Camera address" />
      <button class="btn sm primary" disabled={ipBusy}>{ipBusy ? 'Connecting…' : 'Add'}</button>
      <span class="caption muted">The address DroidCam shows on the phone (Wi-Fi IP and port). Phone and PC on the same Wi-Fi.</span>
    </form>
  {/if}
  <div class="list">
    <button class="scene {tally(null)}" onclick={() => setPreviewBg(null)} ondblclick={() => sendBgLive(null)}>
      <span class="bar"></span><span class="thumb bg"></span>
      <span class="grow name">Background · {themeOf().name}</span>
      {#if tally(null)}<span class="chip {tally(null) === 'live' ? 'live' : 'preview'}">{tally(null) === 'live' ? 'LIVE' : 'PVW'}</span>{/if}
    </button>
    {#each app.inputs as inp, i (inp.id)}
      {@const bg = { kind: 'input' as const, id: inp.id }}
      {@const t = tally(bg)}
      <div class="scene {t}">
        <button class="hit" aria-label="{inp.name} (key {i + 1})" onclick={() => setPreviewBg(bg)} ondblclick={() => sendBgLive(bg)}></button>
        <span class="bar"></span><span class="thumb" use:host={inp.el}></span>
        <span class="grow name">{inp.name}</span>
        {#if inp.lost}<span class="chip butter"><TriangleAlert class="icon" /> Lost</span>{:else if t}<span class="chip {t === 'live' ? 'live' : 'preview'}">{t === 'live' ? 'LIVE' : 'PVW'}</span>{/if}
        <span class="caption muted key">{i + 1}</span>
        <button class="btn ghost icon-only sm x" aria-label="Remove {inp.name}" onclick={() => removeInput(inp.id)}><X class="icon" /></button>
      </div>
    {/each}
    {#if !app.inputs.length}<p class="caption muted hint">Press the camera button to add USB cameras or phones (DroidCam / Iriun).</p>{/if}
  </div>
</section>

<style>
  .ip { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 12px 8px; }
  .ip .field { flex: 1; min-width: 120px; height: 30px; font-size: 12px; }
  .ip .caption { flex-basis: 100%; }
  .list { display: grid; grid-auto-rows: max-content; gap: 2px; padding: 0 8px 8px; max-height: 30vh; overflow: auto; }
  .scene { position: relative; display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 8px; border-radius: var(--r-control); border: 0; background: none; cursor: pointer; text-align: left; width: 100%; }
  .scene:hover { background: var(--surface-2); }
  .scene.cue, .scene.live { background: var(--surface-2); }
  .hit { position: absolute; inset: 0; border: 0; background: none; cursor: pointer; border-radius: var(--r-control); }
  .bar { width: 3px; height: 28px; border-radius: 2px; background: var(--border); flex: none; }
  .cue .bar { background: var(--preview-line); } .live .bar { background: var(--live-line); }
  .thumb { width: 48px; height: 27px; border-radius: 4px; background: var(--monitor); overflow: hidden; flex: none; }
  .thumb :global(video) { width: 100%; height: 100%; object-fit: cover; display: block; }
  .thumb.bg { background: linear-gradient(135deg, var(--crimson), #14161b); }
  .name { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .x { position: relative; opacity: 0; } .scene:hover .x, .x:focus-visible { opacity: 1; }
  .key { position: relative; }
  .hint { padding: 6px 8px; }
</style>
