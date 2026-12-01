<script lang="ts">
  import { Pencil } from '@lucide/svelte';
  import { app, itemInfo, cue, take, setStreamStyle, updateItem } from '../lib/state.svelte';
  import type { Song } from '../lib/types';

  let { onEditSong }: { onEditSong: (s: Song) => void } = $props();

  const item = $derived(app.schedule.find(i => i.id === app.selectedId) ?? null);
  const info = $derived(item ? itemInfo(item) : null);
  const song = $derived(item?.ref.kind === 'song' ? app.songs.find(s => s.id === (item.ref as { songId: string }).songId) ?? null : null);
  const at = (r: { itemId: string; index: number } | null | undefined, i: number) => !!r && r.itemId === item?.id && r.index === i;

  function setTheme(e: Event) {
    if (!item) return;
    const v = (e.currentTarget as HTMLSelectElement).value;
    updateItem({ ...$state.snapshot(item), themeId: v || undefined });
  }
</script>

<section>
  <div class="bar">
    <h2 class="grow">{info?.title ?? 'Pick an item from the service'}</h2>
    <div class="seg" role="group" aria-label="Text on the stream and recording">
      <span class="caption muted">Stream text</span>
      <button class="btn sm" class:on={app.streamStyle === 'lower'} onclick={() => setStreamStyle('lower')}>Lower third</button>
      <button class="btn sm" class:on={app.streamStyle === 'full'} onclick={() => setStreamStyle('full')}>Full screen</button>
    </div>
    {#if item && item.ref.kind !== 'media'}
      <select class="field theme" aria-label="Background for this item" value={item.themeId ?? ''} onchange={setTheme}>
        <option value="">Default background</option>
        {#each app.themes as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
      </select>
    {/if}
    {#if song}<button class="btn sm" onclick={() => onEditSong(song)}><Pencil class="icon" /> Edit</button>{/if}
  </div>

  <div class="grid">
    {#if !info}
      <p class="empty">Click an item in the service to see its slides.<br><b>Click</b> a slide to put it in Preview · <b>double-click</b> to send it Live.</p>
    {:else if !info.slides.length}
      <p class="empty">This item has no slides. Edit it to add lyrics.</p>
    {:else}
      {#each info.slides as s, i (i)}
        <button class="slide" class:cue={at(app.preview?.ref, i)} class:live={at(app.live?.ref, i)}
          onclick={() => cue(item!.id, i)} ondblclick={() => { cue(item!.id, i); take(); }}>
          <span class="label">{s.label}</span>
          {#if at(app.live?.ref, i)}<span class="chip live state"><span class="dot"></span>LIVE</span>
          {:else if at(app.preview?.ref, i)}<span class="chip preview state">PREVIEW</span>{/if}
          <span class="text">{s.text || '▶ ' + info.title}</span>
        </button>
      {/each}
    {/if}
  </div>
</section>

<style>
  section { display: flex; flex-direction: column; min-height: 0; min-width: 0; background: var(--bg); }
  .bar { display: flex; gap: var(--s3); align-items: center; padding: var(--s2) var(--s4); border-bottom: 1px solid var(--border); background: var(--surface); flex-wrap: wrap; }
  h2 { font-size: var(--fs-title); margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .seg { display: flex; align-items: center; gap: var(--s1); }
  .seg .caption { margin-right: var(--s1); }
  .theme { width: 170px; height: 28px; font-size: var(--fs-caption); }
  .grid { flex: 1; overflow: auto; padding: var(--s4); display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: var(--s3); align-content: start; }
  .slide {
    position: relative; aspect-ratio: 16/9; border-radius: 10px; border: 1px solid var(--border); background: var(--surface);
    padding: var(--s5) var(--s3) var(--s3); cursor: pointer; display: flex; align-items: center; justify-content: center;
    text-align: center; white-space: pre-line; overflow: hidden; font-size: 13px; line-height: 1.4;
  }
  .slide:hover { border-color: var(--text-dim); }
  .slide.cue { border: 3px solid var(--preview-line); }
  .slide.live { border: 3px solid var(--live-line); }
  .label { position: absolute; top: 6px; left: 8px; font-size: var(--fs-caption); font-weight: 600; color: var(--primary-text); }
  .state { position: absolute; top: 5px; right: 6px; }
  .text { display: -webkit-box; -webkit-line-clamp: 6; line-clamp: 6; -webkit-box-orient: vertical; overflow: hidden; }
  .empty { grid-column: 1 / -1; color: var(--text-dim); text-align: center; padding: var(--s6); margin: 0; }
</style>
