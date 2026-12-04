<script lang="ts">
  import { SlidersHorizontal } from '@lucide/svelte';
  import { app, activeService, itemInfo, cue, take, setStreamStyle, updateItem } from '../../lib/state.svelte';
  import { openDialog } from '../../lib/ui.svelte';

  const item = $derived(activeService()?.items.find(i => i.id === app.selectedId) ?? null);
  const info = $derived(item ? itemInfo(item) : null);
  const song = $derived(item?.ref.kind === 'song' ? app.songs.find(s => s.id === (item.ref as { songId: string }).songId) ?? null : null);
  const at = (r: { itemId: string; index: number } | null | undefined, i: number) => !!r && r.itemId === item?.id && r.index === i;
  function setTheme(e: Event) { if (item) updateItem({ ...$state.snapshot(item), themeId: (e.currentTarget as HTMLSelectElement).value || undefined }); }
</script>

<section class="card">
  <div class="card-head">
    <span class="title">{info?.title ?? 'Slides'}</span>
    {#if info}<span class="caption muted">{info.slides.length} slides</span>{/if}
  </div>
  <div class="tools">
    <span class="caption muted" title="Applies to the projector, stream and recording">Words show as</span>
    <div class="seg" role="group" aria-label="How text shows on the stream and recording">
      <button class:on={app.streamStyle === 'lower'} onclick={() => setStreamStyle('lower')}>Lower third</button>
      <button class:on={app.streamStyle === 'full'} onclick={() => setStreamStyle('full')}>Full screen</button>
    </div>
    <span class="grow"></span>
    {#if item && item.ref.kind !== 'media'}
      <select class="field bgsel" aria-label="Background for this item" value={item.themeId ?? ''} onchange={setTheme}>
        <option value="">Default background</option>
        {#each app.themes as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
      </select>
    {/if}
    {#if song}<button class="btn ghost sm" onclick={() => openDialog('song', song)}><SlidersHorizontal class="icon" /> Edit</button>{/if}
  </div>
  <div class="grid scroll">
    {#if !info}
      <p class="empty">Pick an item in the service.<br><b>Click</b> a slide for Preview · <b>double-click</b> to send it Live.</p>
    {:else if !info.slides.length}
      <p class="empty">This item has no slides yet.</p>
    {:else}
      {#each info.slides as s, i (i)}
        <button class="slide" class:cue={at(app.preview?.ref, i)} class:live={at(app.live?.ref, i)} onclick={() => cue(item!.id, i)} ondblclick={() => { cue(item!.id, i); take(); }}>
          <span class="top"><b class="lbl">{s.label}</b>
            {#if at(app.live?.ref, i)}<span class="chip live"><span class="dot"></span>LIVE</span>{:else if at(app.preview?.ref, i)}<span class="chip preview">PREVIEW</span>{/if}</span>
          <span class="txt">{s.text || '▶ ' + info.title}</span>
        </button>
      {/each}
    {/if}
  </div>
</section>

<style>
  .tools { display: flex; align-items: center; gap: 8px; padding: 0 16px 10px; flex-wrap: wrap; }
  .bgsel { width: 170px; height: 32px; font-size: 12px; }
  .grid { flex: 1; padding: 0 16px 16px; display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; align-content: start; }
  .slide { aspect-ratio: 16/10; border-radius: var(--r-card); border: 1px solid var(--border); background: var(--surface); padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 6px; cursor: pointer; text-align: center; overflow: hidden; }
  .slide:hover { border-color: var(--text-dim); }
  .slide.cue { border: 2px solid var(--preview-line); }
  .slide.live { border: 2px solid var(--live-line); }
  .top { display: flex; align-items: center; gap: 6px; }
  .lbl { flex: 1; text-align: left; font-size: 12px; font-weight: 500; color: var(--crimson-text); }
  .txt { flex: 1; display: grid; place-items: center; font: 600 12px/17px Montserrat, var(--font); white-space: pre-line; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 5; line-clamp: 5; -webkit-box-orient: vertical; }
</style>
