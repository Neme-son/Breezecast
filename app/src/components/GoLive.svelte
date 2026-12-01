<script lang="ts">
  import { X, Radio, Eye, EyeOff } from '@lucide/svelte';
  import Modal from './Modal.svelte';
  import { streamCfg, saveStreamCfg, goLive, live, PLATFORMS, type Platform } from '../lib/streamer.svelte';

  let { onclose }: { onclose: () => void } = $props();
  let show = $state<Record<Platform, boolean>>({ youtube: false, facebook: false });
  const info: Record<Platform, { name: string; where: string }> = {
    youtube: { name: 'YouTube', where: 'YouTube Studio → Create → Go live → Stream → copy “Stream key”.' },
    facebook: { name: 'Facebook', where: 'Facebook → Live video → Streaming software → copy “Stream key”.' },
  };
  const ready = $derived(PLATFORMS.some(p => streamCfg[p].on && streamCfg[p].key.trim()));
  async function start() { if (await goLive()) onclose(); }
</script>

<Modal {onclose}>
  <div class="dlg">
    <div class="dlg-head">
      <div><span class="eyebrow marked">Live streaming</span><h2 class="h-l">Go <span class="accent">live</span></h2>
        <p class="caption muted">Sends the Live output with the Audio mixer's sound. Start the broadcast on the platform first if it asks you to.</p></div>
      <button class="btn ghost icon-only" aria-label="Close" onclick={onclose}><X class="icon" /></button>
    </div>

    <div class="plats" onchange={saveStreamCfg}>
      {#each PLATFORMS as p (p)}
        <div class="plat" class:on={streamCfg[p].on}>
          <label class="row"><input type="checkbox" class="switch" bind:checked={streamCfg[p].on} /> <b>{info[p].name}</b></label>
          {#if streamCfg[p].on}
            <div class="row">
              <input class="field" type={show[p] ? 'text' : 'password'} autocomplete="off" spellcheck="false" placeholder="Paste the stream key" bind:value={streamCfg[p].key} aria-label="{info[p].name} stream key" />
              <button class="btn ghost icon-only" aria-label={show[p] ? 'Hide key' : 'Show key'} onclick={() => (show[p] = !show[p])}>{#if show[p]}<EyeOff class="icon" />{:else}<Eye class="icon" />{/if}</button>
            </div>
            <p class="caption muted">{info[p].where} Keep it private: anyone with it can stream to your page.</p>
          {/if}
        </div>
      {/each}
    </div>

    <label class="lbl">Quality (720p, 30 fps)
      <select class="field" bind:value={streamCfg.kbps} onchange={saveStreamCfg}>
        <option value={2500}>Light · 2.5 Mbps · needs about 4 Mbps upload</option>
        <option value={3500}>Standard · 3.5 Mbps · needs about 5 Mbps upload</option>
        <option value={4500}>High · 4.5 Mbps · needs about 7 Mbps upload</option>
      </select>
    </label>
    <p class="caption muted">Streaming to both platforms uses the upload once per platform. Keys are saved on this PC only and are never put in backups.</p>

    <div class="row end">
      <button class="btn" onclick={onclose}>Cancel</button>
      <button class="btn danger" disabled={!ready || live.state !== 'idle'} onclick={start}><Radio class="icon" /> {live.state === 'starting' ? 'Connecting…' : 'Start streaming'}</button>
    </div>
  </div>
</Modal>

<style>
  .plats { display: grid; gap: 10px; }
  .plat { display: grid; gap: 8px; padding: 14px; border: 1px solid var(--border); border-radius: var(--r-card); }
  .plat.on { border-color: var(--crimson); }
  .plat label.row { gap: 10px; cursor: pointer; }
</style>
