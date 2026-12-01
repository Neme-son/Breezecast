<script lang="ts">
  import { Upload, TriangleAlert } from '@lucide/svelte';
  import Modal from './Modal.svelte';
  import { parseEws, type ImportedSong } from '../lib/ews';
  import { app, importSongs } from '../lib/state.svelte';

  let { onclose }: { onclose: () => void } = $props();

  interface FileResult { name: string; songs: ImportedSong[]; warnings: string[]; error?: string }
  let files = $state<FileResult[]>([]);
  let busy = $state(false);
  let replace = $state(false);
  let done = $state('');
  let fileIn: HTMLInputElement;
  let open = $state<string | null>(null);

  const all = $derived(files.flatMap(f => f.songs));
  const existing = $derived(new Set(app.songs.map(s => `${s.book ?? ''}#${s.number}`)));
  const dupes = $derived(all.filter(s => existing.has(`${s.book ?? ''}#${s.number}`)).length);

  async function pick(list: FileList) {
    busy = true; done = '';
    const out: FileResult[] = [];
    for (const f of list) {
      if (f.size > 100 * 1024 * 1024) { out.push({ name: f.name, songs: [], warnings: [], error: 'File is larger than 100 MB.' }); continue; }
      try { const r = await parseEws(await f.arrayBuffer(), f.name); out.push({ name: f.name, songs: r.songs, warnings: r.warnings }); }
      catch (e) { out.push({ name: f.name, songs: [], warnings: [], error: (e as Error).message }); }
    }
    files = out; busy = false;
  }

  async function save() {
    busy = true;
    const n = await importSongs(all.filter(s => s.slides.length).map(s => ({ ...s, slides: $state.snapshot(s.slides) })), replace);
    busy = false;
    done = `${n} hymn${n === 1 ? '' : 's'} added to your library.`;
    files = [];
  }
</script>

<Modal {onclose} wide>
  <div class="body">
    <h2>Import hymn files</h2>
    <p class="muted intro">Choose one or more hymn schedule files (<code>.ews</code>). Nothing is saved until you press Import.</p>

    <div class="row">
      <button class="btn primary" onclick={() => fileIn.click()} disabled={busy}><Upload class="icon" /> Choose .ews files</button>
      <input bind:this={fileIn} type="file" accept=".ews" multiple hidden onchange={(e) => pick((e.currentTarget as HTMLInputElement).files!)} />
      {#if busy}<span class="muted">Reading…</span>{/if}
      {#if done}<span class="ok" role="status">{done}</span>{/if}
    </div>

    {#if files.length}
      <div class="tablewrap">
        <table>
          <thead><tr><th>File</th><th class="n">Hymns</th><th class="n">Slides</th><th>Notes</th></tr></thead>
          <tbody>
            {#each files as f (f.name)}
              <tr class:bad={!!f.error}>
                <td><button class="link" onclick={() => (open = open === f.name ? null : f.name)} disabled={!f.songs.length}>{f.name}</button></td>
                <td class="n">{f.songs.length}</td>
                <td class="n">{f.songs.reduce((n, s) => n + s.slides.length, 0)}</td>
                <td class="notes">{#if f.error}<TriangleAlert class="icon" /> {f.error}{:else}{f.warnings.join(' ') || '—'}{/if}</td>
              </tr>
              {#if open === f.name}
                <tr><td colspan="4">
                  <ul class="songs">
                    {#each f.songs as s, i (i)}
                      <li><b>{s.number ?? ''}</b> {s.title} <span class="muted">· {s.slides.map(x => x.label).join(', ') || 'no lyrics'}</span></li>
                    {/each}
                  </ul>
                </td></tr>
              {/if}
            {/each}
          </tbody>
        </table>
      </div>
      {#if dupes}<label class="check"><input type="checkbox" bind:checked={replace} /> {dupes} hymn{dupes === 1 ? ' is' : 's are'} already in your library (same book and number). Replace {dupes === 1 ? 'it' : 'them'}? Otherwise {dupes === 1 ? 'it is' : 'they are'} skipped.</label>{/if}
    {/if}

    <div class="row end">
      <button class="btn" onclick={onclose}>Close</button>
      <button class="btn primary" onclick={save} disabled={busy || !all.length}>Import {all.length || ''} hymns</button>
    </div>
  </div>
</Modal>

<style>
  .intro { margin: 0; }
  code { background: var(--surface-2); padding: 0 4px; border-radius: 4px; }
  .ok { color: var(--success); font-weight: 600; }
  .tablewrap { max-height: 50vh; overflow: auto; border: 1px solid var(--border); border-radius: 8px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: var(--s2) var(--s3); border-bottom: 1px solid var(--border); vertical-align: top; }
  th { font-size: var(--fs-caption); color: var(--text-dim); position: sticky; top: 0; background: var(--surface); }
  .n { text-align: right; font-variant-numeric: tabular-nums; }
  .notes { font-size: var(--fs-caption); color: var(--text-dim); }
  tr.bad .notes { color: var(--warning); }
  .link { background: none; border: 0; padding: 0; color: var(--primary-text); cursor: pointer; text-align: left; }
  .link:disabled { color: inherit; cursor: default; }
  .songs { margin: 0; padding: 0; list-style: none; columns: 2; font-size: var(--fs-caption); }
  .songs li { break-inside: avoid; padding: 2px 0; }
  .check { display: flex; gap: var(--s2); align-items: flex-start; }
</style>
