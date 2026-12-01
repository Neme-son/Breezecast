<script lang="ts">
  import { onMount } from 'svelte';
  import { Download, Upload, TriangleAlert } from '@lucide/svelte';
  import Modal from './Modal.svelte';
  import { app, makeBackupFile, markBackedUp, restoreLibrary, mediaBytes } from '../lib/state.svelte';
  import { validateBackup, MAX_FILE, type Backup } from '../lib/backup';

  let { onclose }: { onclose: () => void } = $props();

  let includeMedia = $state(true);
  let mediaSize = $state(0);
  let busy = $state('');
  let msg = $state('');
  let error = $state('');
  let pending = $state<{ backup: Backup; skipped: number; name: string } | null>(null);
  let mode = $state<'merge' | 'replace'>('merge');
  let confirmReplace = $state(false);
  let fileIn = $state<HTMLInputElement>();

  onMount(async () => { mediaSize = await mediaBytes(); });

  const mb = (n: number) => n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`;
  const when = (t: number) => t ? new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'never';

  async function backup() {
    error = ''; msg = '';
    const d = new Date(), p = (n: number) => String(n).padStart(2, '0');
    const name = `BreezeCast-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.breezecast`;
    try {
      // Pick the file first: the browser only allows the save dialog straight after a click.
      let handle: FileSystemFileHandle | null = null;
      if ('showSaveFilePicker' in window) {
        handle = await (window as unknown as { showSaveFilePicker: (o: object) => Promise<FileSystemFileHandle> })
          .showSaveFilePicker({ suggestedName: name, types: [{ description: 'BreezeCast backup', accept: { 'application/json': ['.breezecast'] } }] });
      }
      busy = 'Preparing backup…';
      const blob = await makeBackupFile(includeMedia);
      if (handle) { const w = await handle.createWritable(); await w.write(blob); await w.close(); }
      else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = name; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      }
      await markBackedUp();
      msg = `Backup saved (${mb(blob.size)}). Keep a copy on a flash drive or in the cloud.`;
    } catch (e) {
      if ((e as Error).name !== 'AbortError') error = 'Backup failed: ' + (e as Error).message;
    }
    busy = '';
  }

  async function choose(f: File | undefined) {
    error = ''; msg = ''; pending = null; confirmReplace = false;
    if (!f) return;
    if (f.size > MAX_FILE) { error = 'That file is larger than 500 MB.'; return; }
    busy = 'Reading backup…';
    try { pending = { ...validateBackup(JSON.parse(await f.text())), name: f.name }; }
    catch (e) { error = e instanceof SyntaxError ? 'That file is damaged or is not a BreezeCast backup.' : (e as Error).message; }
    busy = '';
  }

  async function restore() {
    if (!pending) return;
    if (mode === 'replace' && !confirmReplace) { confirmReplace = true; return; }
    busy = 'Restoring…'; error = '';
    try {
      await restoreLibrary(pending.backup, mode);
      msg = `Restored ${pending.backup.songs.length} hymns & songs, ${pending.backup.themes.length} backgrounds, ${pending.backup.media.length} pictures/videos.`;
      pending = null; confirmReplace = false;
    } catch (e) { error = 'Restore failed: ' + (e as Error).message; }
    busy = '';
  }
</script>

<Modal {onclose}>
  <div class="body">
    <h2>Backup & restore</h2>

    <section>
      <h3>Back up</h3>
      <p class="muted">Saves your hymns & songs ({app.songs.length}), backgrounds ({app.themes.length}), the current service and settings into one <code>.breezecast</code> file. Use it to move to another PC or recover after a problem.</p>
      <label class="check"><input type="checkbox" bind:checked={includeMedia} /> Include pictures & videos ({app.media.length}{mediaSize ? `, ${mb(mediaSize)}` : ''})</label>
      <div class="row">
        <button class="btn primary" onclick={backup} disabled={!!busy}><Download class="icon" /> Back up now</button>
        <span class="caption muted">Last backup: {when(app.lastBackup)}</span>
      </div>
    </section>

    <section>
      <h3>Restore</h3>
      <div class="row">
        <button class="btn" onclick={() => fileIn?.click()} disabled={!!busy}><Upload class="icon" /> Choose backup file</button>
        <input bind:this={fileIn} type="file" accept=".breezecast,application/json" hidden onchange={(e) => { const i = e.currentTarget as HTMLInputElement; choose(i.files?.[0]); i.value = ''; }} />
      </div>

      {#if pending}
        {@const b = pending.backup}
        <div class="summary">
          <b>{pending.name}</b>{#if b.exported}<span class="muted"> · made {when(Date.parse(b.exported))}</span>{/if}
          <p>{b.songs.length} hymns & songs · {b.themes.length} backgrounds · {b.media.length} pictures/videos · {b.services.length} service{b.services.length === 1 ? "" : "s"}</p>
          {#if pending.skipped}<p class="warn"><TriangleAlert class="icon" /> {pending.skipped} damaged entr{pending.skipped === 1 ? 'y' : 'ies'} will be skipped.</p>{/if}
          <label class="check"><input type="radio" bind:group={mode} value="merge" onchange={() => (confirmReplace = false)} /> <span><b>Add to my library</b> — keeps everything you have; items from the backup replace matching ones</span></label>
          <label class="check"><input type="radio" bind:group={mode} value="replace" /> <span><b>Replace my library</b> — your library, services and settings become exactly the backup</span></label>
          {#if confirmReplace}
            <p class="warn" role="alert"><TriangleAlert class="icon" /> This deletes your current {app.songs.length} hymns & songs, {app.themes.length} backgrounds and {app.media.length} pictures/videos, and it can't be undone. Back up first if unsure. Press <b>Replace library</b> again to continue.</p>
          {/if}
          <div class="row end">
            <button class="btn" onclick={() => { pending = null; confirmReplace = false; }}>Cancel</button>
            <button class="btn {mode === 'replace' ? 'danger' : 'primary'}" onclick={restore} disabled={!!busy}>{mode === 'replace' ? 'Replace library' : 'Add to library'}</button>
          </div>
        </div>
      {/if}
    </section>

    {#if busy}<p class="muted" role="status">{busy}</p>{/if}
    {#if msg}<p class="ok" role="status">{msg}</p>{/if}
    {#if error}<p class="warn" role="alert"><TriangleAlert class="icon" /> {error}</p>{/if}

    <div class="row end"><button class="btn" onclick={onclose}>Close</button></div>
  </div>
</Modal>

<style>
  section { display: grid; gap: var(--s3); padding-bottom: var(--s4); border-bottom: 1px solid var(--border); }
  h3 { margin: 0; font-size: var(--fs-body); font-weight: 600; }
  p { margin: 0; }
  code { background: var(--surface-2); padding: 0 4px; border-radius: 4px; }
  .check { display: flex; gap: var(--s2); align-items: flex-start; }
  .check input { margin-top: 4px; }
  .summary { display: grid; gap: var(--s2); padding: var(--s3); border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2); }
  .ok { color: var(--success); font-weight: 600; }
  .warn { color: var(--warning); display: flex; gap: var(--s2); align-items: flex-start; }
</style>
