<script lang="ts">
  import { Search, X, Plus } from '@lucide/svelte';
  import Modal from './Modal.svelte';
  import { app, searchSongs, addItem } from '../lib/state.svelte';
  import { openDialog, toast } from '../lib/ui.svelte';
  import type { Song } from '../lib/types';

  let { onclose }: { onclose: () => void } = $props();
  let q = $state('');
  let sel = $state(0);
  const results = $derived(searchSongs(q).slice(0, 200));
  const cur = $derived(results[Math.min(sel, results.length - 1)] ?? null);

  async function add(s: Song | null, close = true) {
    if (!s) return;
    const item = await addItem({ kind: 'song', songId: s.id });
    app.selectedId = item.id;
    toast('ok', `Added ${s.book ? s.book + ' ' : ''}${s.number ?? ''} ${s.title}`.trim());
    if (close) onclose();
  }
  function onKey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(results.length - 1, sel + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); add(cur, !e.shiftKey); }
  }
</script>

<Modal {onclose} wide>
  <div class="dlg">
    <div class="dlg-head">
      <div><span class="eyebrow marked">Add a hymn</span><h2 class="h-l">Find a <span class="accent">hymn</span></h2></div>
      <button class="btn ghost icon-only" aria-label="Close" onclick={onclose}><X class="icon" /></button>
    </div>
    <label class="search"><Search class="icon muted" />
      <!-- svelte-ignore a11y_autofocus -->
      <input class="field" autofocus placeholder="Number (sdah 100), title or words…" bind:value={q} oninput={() => (sel = 0)} onkeydown={onKey} aria-label="Search hymns" />
    </label>
    {#if !app.songs.length}
      <p class="empty">No hymns yet. <button class="link" onclick={() => openDialog('import')}>Import hymn files</button> or <button class="link" onclick={() => openDialog('song')}>add a song</button>.</p>
    {:else}
      <div class="split">
        <ul class="list scroll" role="listbox" aria-label="Hymns">
          {#each results as s, i (s.id)}
            <li role="option" aria-selected={i === sel}>
              <button class:sel={i === sel} onclick={() => (sel = i)} ondblclick={() => add(s)}>
                <span class="num tabnum">{s.book ? s.book + ' ' : ''}{s.number ?? ''}</span><span class="grow t">{s.title}</span>
              </button>
            </li>
          {:else}<li class="caption muted pad">Nothing matches “{q}”.</li>{/each}
        </ul>
        <div class="pv scroll">
          {#if cur}
            <h3 class="h-s">{cur.title}</h3>
            <p class="caption muted">{cur.slides.length} slides{cur.author ? ' · ' + cur.author : ''}</p>
            {#each cur.slides.slice(0, 4) as sl, i (i)}<div class="sl"><b class="caption">{sl.label}</b><p>{sl.text}</p></div>{/each}
          {/if}
        </div>
      </div>
    {/if}
    <div class="row end">
      <span class="caption muted grow">↑↓ to move · Enter adds and closes · Shift+Enter adds and keeps open</span>
      <button class="btn" onclick={() => add(cur, false)} disabled={!cur}>Add, keep open</button>
      <button class="btn primary" onclick={() => add(cur)} disabled={!cur}><Plus class="icon" /> Add to service</button>
    </div>
  </div>
</Modal>

<style>
  .search { position: relative; display: block; }
  .search :global(.icon) { position: absolute; left: 12px; top: 10px; }
  .search .field { padding-left: 36px; height: 40px; }
  .split { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; height: 46vh; }
  .list { list-style: none; margin: 0; padding: 4px; border: 1px solid var(--border); border-radius: var(--r-card); }
  .list button { width: 100%; display: flex; gap: 10px; align-items: center; height: 36px; padding: 0 10px; border: 0; background: none; border-radius: 6px; cursor: pointer; text-align: left; }
  .list button:hover { background: var(--surface-2); }
  .list button.sel { background: var(--sky); color: var(--on-sky); }
  .num { width: 72px; flex: none; color: var(--crimson-text); font-weight: 600; font-size: 12px; }
  .sel .num { color: inherit; }
  .t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pad { padding: 12px; }
  .pv { padding: 16px; border-radius: var(--r-card); background: var(--surface-2); display: grid; gap: 10px; align-content: start; }
  .sl p { white-space: pre-line; font-size: 13px; }
  .sl b { color: var(--crimson-text); }
</style>
