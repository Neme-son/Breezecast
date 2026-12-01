<script lang="ts">
  import { Play, X, Video } from '@lucide/svelte';
  import { recordings, openRecording, forgetRecording, clock } from '../lib/recorder.svelte';
  import { ask, toast } from '../lib/ui.svelte';
  import { invoke } from '@tauri-apps/api/core';

  let playing = $state<{ id: string; url: string; name: string } | null>(null);
  const mb = (n: number) => n < 1073741824 ? `${(n / 1048576).toFixed(0)} MB` : `${(n / 1073741824).toFixed(2)} GB`;
  const when = (t: number) => new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

  async function play(id: string, name: string, path?: string) {
    // Desktop recordings open in the PC's own video player.
    if (path) { try { await invoke('open_recording', { path }); } catch (e) { toast('warn', 'Could not open the file', String(e)); } return; }
    const f = await openRecording(id);
    if (!f) { toast('warn', 'Could not open the file', 'It may have been moved or deleted. Look for it in your Videos folder.'); return; }
    if (playing) URL.revokeObjectURL(playing.url);
    playing = { id, url: URL.createObjectURL(f), name };
  }
  async function forget(id: string, name: string) {
    if (await ask({ title: `Remove “${name}” from this list?`, body: 'The video file itself stays on your PC.', confirm: 'Remove' })) {
      if (playing?.id === id) { URL.revokeObjectURL(playing.url); playing = null; }
      forgetRecording(id);
    }
  }
</script>

<div class="page">
  <header><span class="eyebrow marked">Your recordings</span><h1 class="h-l">Recorded <span class="accent">services</span></h1>
    <p class="caption muted">In the desktop app recordings go to Videos\BreezeCast; in the browser, where you chose when you pressed Record. This list remembers them on this PC.</p></header>

  <div class="body">
    <section class="card scroll">
      {#each [...recordings.list].reverse() as r (r.id)}
        <div class="rec" class:sel={playing?.id === r.id}>
          <span class="ic"><Video class="icon" /></span>
          <span class="grow"><b>{r.title || r.name}</b><span class="caption muted">{when(r.date)} · {clock(r.seconds)} · {mb(r.size)} · {r.name}</span></span>
          <button class="btn sm" onclick={() => play(r.id, r.name, r.path)}><Play class="icon" /> Play</button>
          <button class="btn ghost icon-only sm" aria-label="Remove from list" onclick={() => forget(r.id, r.name)}><X class="icon" /></button>
        </div>
      {:else}
        <p class="empty">No recordings yet. Press <b>Record</b> in the Studio to record the service with sound.</p>
      {/each}
    </section>
    {#if playing}
      <section class="card player">
        <div class="card-head"><span class="title">{playing.name}</span></div>
        <!-- svelte-ignore a11y_media_has_caption -->
        <video src={playing.url} controls autoplay></video>
      </section>
    {/if}
  </div>
</div>

<style>
  .page { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 16px; padding: 20px 24px; }
  header { display: grid; gap: 4px; }
  .body { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(380px, 1fr)); gap: 16px; align-items: start; }
  .card.scroll { padding: 8px; max-height: 100%; }
  .rec { display: flex; align-items: center; gap: 12px; padding: 10px; border-radius: var(--r-control); }
  .rec:hover { background: var(--surface-2); }
  .rec.sel { background: var(--sky); color: var(--on-sky); }
  .rec span.grow { display: grid; gap: 2px; }
  .ic { width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; background: var(--crimson); color: var(--on-crimson); flex: none; }
  .player video { width: 100%; display: block; background: #000; }
</style>
