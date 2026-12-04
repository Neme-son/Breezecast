<script lang="ts">
  import { Plus, Type, ListMusic, BookOpen, Megaphone, Image, Film, GripVertical, Trash2 } from '@lucide/svelte';
  import { app, orderedItems, itemInfo, removeItem, moveItem, activeService } from '../../lib/state.svelte';
  import { openDialog } from '../../lib/ui.svelte';

  const items = $derived(orderedItems(activeService()));
  const icons = { song: ListMusic, scripture: BookOpen, text: Megaphone, image: Image, video: Film };
  const kinds: Record<string, string> = { song: 'Hymn', scripture: 'Scripture', text: 'Text', image: 'Image', video: 'Video' };
  let drag = '';
</script>

<section class="card">
  <div class="card-head"><span class="title">Service</span><span class="caption muted">{items.length} items</span></div>
  <ol class="list scroll">
    {#each items as item (item.id)}
      {@const info = itemInfo(item)}
      {@const Icon = icons[info.kind as keyof typeof icons] ?? ListMusic}
      {@const live = app.live?.ref?.itemId === item.id}
      <li class:sel={app.selectedId === item.id} draggable="true"
        ondragstart={() => (drag = item.id)} ondragover={(e) => e.preventDefault()}
        ondrop={() => { if (drag && drag !== item.id) moveItem(drag, item.segment ?? 'Worship', item.id); drag = ''; }}>
        <button class="row-btn" onclick={() => (app.selectedId = item.id)}>
          <GripVertical class="icon grip" />
          <span class="tile"><Icon class="icon" /></span>
          <span class="grow txt"><b>{info.title}</b><span class="caption">{kinds[info.kind] ?? 'Item'} · {info.slides.length} slide{info.slides.length === 1 ? '' : 's'}</span></span>
          {#if live}<span class="chip live"><span class="dot"></span>LIVE</span>{/if}
        </button>
        <button class="btn ghost icon-only sm del" aria-label="Remove {info.title}" onclick={() => removeItem(item.id)}><Trash2 class="icon" /></button>
      </li>
    {:else}
      <p class="empty">Your service is empty.<br>Press <b>Add to service</b> to begin.</p>
    {/each}
  </ol>
  <div class="foot"><button class="btn primary grow" onclick={() => openDialog('add')}><Plus class="icon" /> Add to service</button><button class="btn" onclick={() => openDialog('notice')} title="Write your own words: notices, sermon points, prayers"><Type class="icon" /> Text</button></div>
</section>

<style>
  .list { list-style: none; margin: 0; padding: 0 8px; flex: 1; display: grid; grid-auto-rows: max-content; align-content: start; gap: 2px; }
  li { display: flex; align-items: center; border-radius: var(--r-control); }
  li:hover { background: var(--surface-2); }
  li.sel { background: var(--sky); color: var(--on-sky); }
  .row-btn { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 8px 8px 8px 4px; background: none; border: 0; cursor: pointer; text-align: left; color: inherit; }
  .row-btn :global(.grip) { opacity: 0; color: var(--text-dim); cursor: grab; }
  li:hover .row-btn :global(.grip) { opacity: .6; }
  .tile { width: 28px; height: 28px; border-radius: 7px; display: grid; place-items: center; background: var(--surface-2); color: var(--crimson-text); flex: none; }
  li.sel .tile { background: var(--surface); }
  .txt { display: grid; min-width: 0; }
  .txt b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .txt .caption { opacity: .8; }
  .del { opacity: 0; } li:hover .del, .del:focus-visible { opacity: 1; }
  .foot { display: flex; gap: 8px; padding: 8px 12px 12px; }
</style>
