<script lang="ts">
  import { onDestroy } from 'svelte';
  import { Upload, Trash2, ListPlus, Film } from '@lucide/svelte';
  import { app, addMedia, deleteMedia, addItem, mediaInUse } from '../lib/state.svelte';
  import { ask, toast } from '../lib/ui.svelte';
  import * as db from '../lib/db';
  import type { MediaItem } from '../lib/types';

  let fileIn: HTMLInputElement;
  let over = $state(false);
  // Thumbnails from the stored blobs; revoked when the page closes.
  const urls = $state<Record<string, string>>({});
  $effect(() => {
    for (const m of app.media) if (!urls[m.id]) db.get<MediaItem>('media', m.id).then(x => { if (x) urls[m.id] = URL.createObjectURL(x.blob); });
  });
  onDestroy(() => Object.values(urls).forEach(URL.revokeObjectURL));

  async function upload(files: FileList | null) { if (files?.length) { const a = await addMedia(files); toast('ok', `${a.length} file${a.length === 1 ? '' : 's'} added`); } }
  async function remove(id: string, name: string) {
    const used = mediaInUse().has(id);
    if (await ask({ title: `Delete “${name}”?`, body: used ? 'It is used in a service or background; those will show the default background instead.' : 'It is removed from this PC’s library.', confirm: 'Delete', danger: true })) deleteMedia(id);
  }
  async function addToService(id: string, name: string) { await addItem({ kind: 'media', mediaId: id }); toast('ok', 'Added to the service', name); }
</script>

<div class="page">
  <header class="ph">
    <div><span class="eyebrow marked">Library</span><h1 class="h-l">Pictures & <span class="accent">videos</span></h1></div>
    <button class="btn primary" onclick={() => fileIn.click()}><Upload class="icon" /> Add files</button>
    <input bind:this={fileIn} type="file" accept="image/*,video/mp4,video/webm" multiple hidden onchange={(e) => upload((e.currentTarget as HTMLInputElement).files)} />
  </header>

  <section class="card scroll drop" class:over role="region" aria-label="Media library, drop files here"
    ondragover={(e) => { e.preventDefault(); over = true; }} ondragleave={() => (over = false)} ondrop={(e) => { e.preventDefault(); over = false; upload(e.dataTransfer?.files ?? null); }}>
    {#if !app.media.length}
      <p class="empty">No pictures or videos yet.<br>Drop files here, or press <b>Add files</b>. Use them as backgrounds or show them on their own.</p>
    {:else}
      <div class="grid">
        {#each app.media as m (m.id)}
          <figure>
            <div class="th" role="button" tabindex="-1" title="Double-click to add to the service" ondblclick={() => addToService(m.id, m.name)}>
              {#if urls[m.id]}{#if m.kind === 'video'}<video src={urls[m.id]} muted preload="metadata"></video><span class="chip kind"><Film class="icon" /> Video</span>{:else}<img src={urls[m.id]} alt="" />{/if}{/if}
            </div>
            <figcaption><span class="grow name" title={m.name}>{m.name}</span>
              <button class="btn ghost icon-only sm" aria-label="Add {m.name} to the service" onclick={() => addToService(m.id, m.name)}><ListPlus class="icon" /></button>
              <button class="btn ghost icon-only sm" aria-label="Delete {m.name}" onclick={() => remove(m.id, m.name)}><Trash2 class="icon" /></button>
            </figcaption>
          </figure>
        {/each}
      </div>
    {/if}
  </section>
</div>

<style>
  .page { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 16px; padding: 20px 24px; }
  .ph { display: flex; align-items: flex-end; gap: 8px; }
  .ph > div { flex: 1; display: grid; gap: 4px; }
  .drop { flex: 1; padding: 16px; }
  .drop.over { border: 2px dashed var(--crimson); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; }
  figure { margin: 0; border: 1px solid var(--border); border-radius: var(--r-card); overflow: hidden; }
  .th { position: relative; aspect-ratio: 16/9; background: var(--monitor); }
  .th img, .th video { width: 100%; height: 100%; object-fit: cover; display: block; }
  .kind { position: absolute; left: 8px; top: 8px; background: rgb(0 0 0 / .6); color: #fff; }
  figcaption { display: flex; align-items: center; gap: 2px; padding: 6px 6px 6px 12px; }
  .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; }
</style>
