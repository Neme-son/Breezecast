<script lang="ts">
  import { Search, Plus, Upload, Pencil, Trash2, ListPlus } from '@lucide/svelte';
  import { app, searchSongs, deleteSong, addItem } from '../lib/state.svelte';
  import { openDialog, ask, toast } from '../lib/ui.svelte';

  let q = $state('');
  let selId = $state<string | null>(null);
  const results = $derived(searchSongs(q).slice(0, 500));
  const cur = $derived(app.songs.find(s => s.id === selId) ?? results[0] ?? null);
  const num = (s: { book?: string; number?: number }) => s.number !== undefined ? `${s.book ? s.book + ' ' : ''}${s.number}` : '—';

  async function remove() {
    if (cur && await ask({ title: `Delete “${cur.title}”?`, body: 'It is removed from the library and from any service that uses it.', confirm: 'Delete hymn', danger: true })) { await deleteSong(cur.id); selId = null; }
  }
  async function add() { if (cur) { await addItem({ kind: 'song', songId: cur.id }); toast('ok', `Added to the service`, cur.title); } }
</script>

<div class="page">
  <header class="ph">
    <div><span class="eyebrow marked">Library</span><h1 class="h-l">Hymns & <span class="accent">songs</span></h1></div>
    <button class="btn" onclick={() => openDialog('import')}><Upload class="icon" /> Import hymn files</button>
    <button class="btn primary" onclick={() => openDialog('song')}><Plus class="icon" /> New song</button>
  </header>

  <div class="body">
    <section class="card">
      <div class="bar">
        <label class="search grow"><Search class="icon muted" /><input class="field" placeholder="Number (sdah 100), title or words…" bind:value={q} aria-label="Search hymns" /></label>
        <span class="caption muted">{results.length === app.songs.length ? `${app.songs.length} hymns` : `${results.length} found`}</span>
      </div>
      {#if !app.songs.length}
        <p class="empty">No hymns yet. Import your .ews hymn files or add a song.</p>
      {:else}
        <div class="scroll tbl">
          <table>
            <thead><tr><th class="w-n">No.</th><th>Title</th><th class="w-s">Slides</th><th class="w-a">Author</th></tr></thead>
            <tbody>
              {#each results as s (s.id)}
                <tr class:sel={cur?.id === s.id} onclick={() => (selId = s.id)} ondblclick={() => { selId = s.id; add(); }}>
                  <td class="tabnum num">{num(s)}</td><td>{s.title}</td><td class="tabnum muted">{s.slides.length}</td><td class="muted">{s.author ?? ''}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </section>

    <aside class="card">
      {#if cur}
        <div class="card-head"><span class="title">{cur.title}</span></div>
        <div class="row acts">
          <button class="btn accent sm" onclick={add}><ListPlus class="icon" /> Add to service</button>
          <button class="btn sm" onclick={() => openDialog('song', cur)}><Pencil class="icon" /> Edit</button>
          <button class="btn ghost icon-only sm" aria-label="Delete hymn" onclick={remove}><Trash2 class="icon" /></button>
        </div>
        <div class="scroll slides">
          {#each cur.slides as sl, i (i)}<div class="sl"><b class="caption">{sl.label}</b><p>{sl.text}</p></div>{/each}
          {#if cur.copyright}<p class="caption muted">{cur.copyright}</p>{/if}
        </div>
      {:else}<p class="empty">Pick a hymn to see its words.</p>{/if}
    </aside>
  </div>
</div>

<style>
  .page { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 16px; padding: 20px 24px; }
  .ph { display: flex; align-items: flex-end; gap: 8px; }
  .ph > div { flex: 1; display: grid; gap: 4px; }
  .body { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 380px; gap: 16px; }
  .bar { display: flex; align-items: center; gap: 12px; padding: 12px 16px; }
  .search { position: relative; display: block; }
  .search :global(.icon) { position: absolute; left: 12px; top: 10px; }
  .search .field { padding-left: 36px; }
  .tbl { flex: 1; padding: 0 8px 8px; }
  table { width: 100%; border-collapse: collapse; }
  th { position: sticky; top: 0; background: var(--surface); text-align: left; font-size: 11px; font-weight: 600; letter-spacing: .5px; text-transform: uppercase; color: var(--text-dim); padding: 8px; border-bottom: 1px solid var(--border); }
  td { padding: 9px 8px; border-bottom: 1px solid var(--border); cursor: pointer; }
  tr:hover td { background: var(--surface-2); }
  tr.sel td { background: var(--sky); color: var(--on-sky); }
  .num { color: var(--crimson-text); font-weight: 600; }
  tr.sel .num, tr.sel .muted { color: inherit; }
  .w-n { width: 100px; } .w-s { width: 70px; } .w-a { width: 200px; }
  .acts { padding: 0 16px 12px; }
  .slides { flex: 1; padding: 0 16px 16px; display: grid; gap: 12px; align-content: start; }
  .sl { padding: 12px; border-radius: var(--r-control); background: var(--surface-2); }
  .sl b { color: var(--crimson-text); }
  .sl p { white-space: pre-line; margin-top: 4px; }
</style>
