<script lang="ts">
  import { Plus, Music, Megaphone, Image, Film, Trash2, Pencil, Upload, GripVertical, ListPlus, Search, BookOpen, HardDriveDownload } from '@lucide/svelte';
  import ScripturePanel from './ScripturePanel.svelte';
  import { app, itemInfo, removeItem, moveItem, addItem, searchSongs, deleteSong, addMedia, deleteMedia } from '../lib/state.svelte';
  import type { Song } from '../lib/types';

  let { tab = $bindable(), onAdd, onEditSong, onImport, onBackup }:
    { tab: 'schedule' | 'library' | 'bible' | 'media'; onAdd: () => void; onEditSong: (s: Song | null) => void; onImport: () => void; onBackup: () => void } = $props();

  let q = $state('');
  const results = $derived(searchSongs(q).slice(0, 300));
  let dragFrom = -1;
  let fileIn = $state<HTMLInputElement>();

  const icons = { song: Music, text: Megaphone, image: Image, video: Film, scripture: BookOpen };

  async function addSong(s: Song) { await addItem({ kind: 'song', songId: s.id }); }
  async function removeSong(s: Song) { if (confirm(`Delete "${s.title}" from the library?`)) await deleteSong(s.id); }
</script>

<aside>
  <div class="tabs" role="tablist">
    <button role="tab" aria-selected={tab === 'schedule'} class:on={tab === 'schedule'} onclick={() => (tab = 'schedule')}>Service</button>
    <button role="tab" aria-selected={tab === 'library'} class:on={tab === 'library'} onclick={() => (tab = 'library')}>Hymns</button>
    <button role="tab" aria-selected={tab === 'bible'} class:on={tab === 'bible'} onclick={() => (tab = 'bible')}>Bible</button>
    <button role="tab" aria-selected={tab === 'media'} class:on={tab === 'media'} onclick={() => (tab = 'media')}>Media</button>
  </div>

  {#if tab === 'schedule'}
    <div class="bar"><button class="btn primary grow" onclick={onAdd}><Plus class="icon" /> Add</button></div>
    {#if !app.schedule.length}
      <p class="empty">Your service is empty.<br>Press <b>Add</b>, or add hymns from <button class="link" onclick={() => (tab = 'library')}>Hymns</button>.</p>
    {/if}
    <ol class="list">
      {#each app.schedule as item, i (item.id)}
        {@const info = itemInfo(item)}
        {@const Icon = icons[info.kind as keyof typeof icons] ?? Music}
        <li class:sel={app.selectedId === item.id} class:live={app.live?.ref?.itemId === item.id}
          draggable="true"
          ondragstart={() => (dragFrom = i)}
          ondragover={(e) => e.preventDefault()}
          ondrop={() => { if (dragFrom >= 0 && dragFrom !== i) moveItem(dragFrom, i); dragFrom = -1; }}>
          <button class="rowbtn" onclick={() => (app.selectedId = item.id)}>
            <GripVertical class="icon grip" />
            <Icon class="icon" />
            <span class="grow title">{info.title}</span>
            <span class="caption muted">{info.slides.length}</span>
          </button>
          <button class="btn ghost sm" aria-label="Remove {info.title} from service" onclick={() => removeItem(item.id)}><Trash2 class="icon" /></button>
        </li>
      {/each}
    </ol>

  {:else if tab === 'bible'}
    <ScripturePanel />

  {:else if tab === 'library'}
    <div class="bar">
      <label class="search grow"><Search class="icon" /><input class="field" placeholder="Number, title or words…" bind:value={q} aria-label="Search hymns and songs" /></label>
    </div>
    <div class="bar">
      <button class="btn grow" onclick={() => onEditSong(null)}><Plus class="icon" /> New</button>
      <button class="btn grow" onclick={onImport}><Upload class="icon" /> Import hymn files</button>
    </div>
    <div class="backup caption" class:due={app.songs.length > 0 && Date.now() - app.lastBackup > 7 * 864e5}>
      <HardDriveDownload class="icon" />
      <span class="grow">{app.lastBackup ? `Last backup ${new Date(app.lastBackup).toLocaleDateString()}` : 'Not backed up yet'}</span>
      <button class="link" onclick={onBackup}>Backup & restore</button>
    </div>
    {#if !app.songs.length}
      <p class="empty">No hymns yet.<br>Import your hymn files or add a song.</p>
    {:else}
      <p class="caption muted count">{results.length === app.songs.length ? `${app.songs.length} hymns & songs` : `${results.length} found`} · double-click to add to the service</p>
    {/if}
    <ul class="list">
      {#each results as s (s.id)}
        <li>
          <button class="rowbtn" ondblclick={() => addSong(s)} onclick={() => {}} title="Double-click to add to the service">
            {#if s.number !== undefined}<span class="num">{s.number}</span>{/if}
            <span class="grow title">{s.title}</span>
          </button>
          <button class="btn ghost sm" aria-label="Add {s.title} to service" onclick={() => addSong(s)}><ListPlus class="icon" /></button>
          <button class="btn ghost sm" aria-label="Edit {s.title}" onclick={() => onEditSong(s)}><Pencil class="icon" /></button>
          <button class="btn ghost sm" aria-label="Delete {s.title}" onclick={() => removeSong(s)}><Trash2 class="icon" /></button>
        </li>
      {/each}
    </ul>

  {:else}
    <div class="bar">
      <button class="btn grow" onclick={() => fileIn?.click()}><Upload class="icon" /> Add images or videos</button>
      <input bind:this={fileIn} type="file" accept="image/*,video/mp4,video/webm" multiple hidden onchange={async (e) => { await addMedia((e.currentTarget as HTMLInputElement).files!); (e.currentTarget as HTMLInputElement).value = ''; }} />
    </div>
    {#if !app.media.length}<p class="empty">Add pictures or videos for announcements and backgrounds.</p>{/if}
    <ul class="list">
      {#each app.media as m (m.id)}
        {@const Icon = m.kind === 'video' ? Film : Image}
        <li>
          <button class="rowbtn" ondblclick={() => addItem({ kind: 'media', mediaId: m.id })} title="Double-click to add to the service">
            <Icon class="icon" /><span class="grow title">{m.name}</span>
          </button>
          <button class="btn ghost sm" aria-label="Add {m.name} to service" onclick={() => addItem({ kind: 'media', mediaId: m.id })}><ListPlus class="icon" /></button>
          <button class="btn ghost sm" aria-label="Delete {m.name}" onclick={() => confirm(`Delete ${m.name}?`) && deleteMedia(m.id)}><Trash2 class="icon" /></button>
        </li>
      {/each}
    </ul>
  {/if}
</aside>

<style>
  aside { display: flex; flex-direction: column; min-height: 0; background: var(--surface); border-right: 1px solid var(--border); }
  .tabs { display: flex; border-bottom: 1px solid var(--border); }
  .tabs button { flex: 1; background: none; border: 0; padding: var(--s3) var(--s1); color: var(--text-dim); cursor: pointer; font-size: var(--fs-caption); font-weight: 600; }
  .tabs button.on { color: var(--text); box-shadow: inset 0 -2px var(--primary); }
  .bar { display: flex; gap: var(--s2); padding: var(--s2) var(--s3) 0; }
  .search { position: relative; display: block; }
  .search :global(.icon) { position: absolute; left: 8px; top: 7px; color: var(--text-dim); }
  .search input { padding-left: 32px; }
  .count { margin: var(--s2) var(--s3) 0; }
  .list { list-style: none; margin: var(--s2) 0 0; padding: 0 var(--s2) var(--s3); overflow: auto; flex: 1; }
  .list li { display: flex; align-items: center; border-radius: 6px; }
  .list li:hover { background: var(--surface-2); }
  .list li.sel { background: var(--primary-tint); box-shadow: inset 3px 0 var(--primary); }
  .list li.live .title::after { content: ' ● LIVE'; color: var(--live); font-size: var(--fs-caption); font-weight: 600; }
  .rowbtn { flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--s2); height: 40px; padding: 0 var(--s2); background: none; border: 0; cursor: pointer; text-align: left; }
  .title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .num { min-width: 34px; font-variant-numeric: tabular-nums; color: var(--primary-text); font-weight: 600; }
  .rowbtn :global(.grip) { color: var(--text-dim); opacity: 0; cursor: grab; }
  li:hover .rowbtn :global(.grip) { opacity: 1; }
  .empty { color: var(--text-dim); text-align: center; padding: var(--s5) var(--s4); margin: 0; }
  .backup { display: flex; align-items: center; gap: var(--s2); margin: var(--s2) var(--s3) 0; padding: var(--s1) var(--s2); border-radius: 6px; color: var(--text-dim); }
  .backup.due { background: var(--surface-2); color: var(--warning); }
  .link { background: none; border: 0; padding: 0; color: var(--primary-text); text-decoration: underline; cursor: pointer; }
</style>
