<script lang="ts">
  // The BreezeCast logo at the top left opens the session menu: new, save as, open, export, import.
  import { ChevronDown, FilePlus, Save, FolderOpen, Download, Upload, Trash2, Check } from '@lucide/svelte';
  import { app, currentSession, newSession, saveSessionAs, openSession, deleteSession, makeSessionFile, importSession } from '../lib/state.svelte';
  import { validateBackup, MAX_FILE } from '../lib/backup';
  import { ask, toast } from '../lib/ui.svelte';

  let open = $state(false);
  let naming = $state<'new' | 'save' | null>(null);
  let name = $state('');
  let busy = $state(false);
  let root = $state<HTMLElement>();
  let fileIn = $state<HTMLInputElement>();
  const cur = $derived(currentSession());

  let pos = $state({ top: 0, left: 0 });
  // The sidebar clips overflow, so the menu is placed against the window, under the logo.
  function toggle(e: MouseEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    pos = { top: r.bottom + 4, left: r.left };
    open = !open; naming = null;
  }
  function outside(e: MouseEvent) { if (open && root && !root.contains(e.target as Node)) { open = false; naming = null; } }
  function startNaming(kind: 'new' | 'save') { naming = kind; name = ''; }

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (naming === 'new') { await newSession(name); toast('ok', `New session “${currentSession()?.name}”`, 'Set it up; every change saves into it.'); }
    else { saveSessionAs(name); toast('ok', `Saved as “${currentSession()?.name}”`, 'Changes from now on save into it.'); }
    naming = null; open = false;
  }
  async function pick(id: string) { await openSession(id); open = false; toast('ok', `Opened “${currentSession()?.name}”`); }
  async function remove(id: string, n: string) {
    if (await ask({ title: `Delete session “${n}”?`, body: 'The session is removed. Its running order stays in Services, and hymns and backgrounds are not touched.', confirm: 'Delete', danger: true })) deleteSession(id);
  }

  async function exportSession() {
    const base = (cur?.name ?? 'Session').replace(/[^\w -]+/g, '').trim() || 'Session';
    try {
      // Pick the file first: the browser only allows the save dialog straight after a click.
      let handle: FileSystemFileHandle | null = null;
      if ('showSaveFilePicker' in window) {
        handle = await (window as unknown as { showSaveFilePicker: (o: object) => Promise<FileSystemFileHandle> })
          .showSaveFilePicker({ suggestedName: `${base}.bcsession`, types: [{ description: 'BreezeCast session', accept: { 'application/json': ['.bcsession'] } }] });
      }
      busy = true;
      const { blob } = await makeSessionFile();
      if (handle) { const w = await handle.createWritable(); await w.write(blob); await w.close(); }
      else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = `${base}.bcsession`; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      }
      toast('ok', 'Session exported', 'Open it on another PC with Import session.');
      open = false;
    } catch (e) { if ((e as Error).name !== 'AbortError') toast('err', 'Export failed', (e as Error).message); }
    busy = false;
  }

  async function importFile(f: File | undefined) {
    if (!f) return;
    if (f.size > MAX_FILE) { toast('err', 'That file is larger than 500 MB.'); return; }
    busy = true;
    try {
      const { backup } = validateBackup(JSON.parse(await f.text()));
      const n = await importSession(backup);
      toast('ok', `Imported “${n}”`, 'Its running order, hymns and look are ready.');
      open = false;
    } catch (e) { toast('err', 'Could not import the session', e instanceof SyntaxError ? 'That file is damaged or is not a BreezeCast session.' : (e as Error).message); }
    busy = false;
  }
</script>

<svelte:window onclick={outside} />

<div class="menu-root" bind:this={root}>
  <button class="brand" onclick={toggle} aria-expanded={open} aria-haspopup="menu" title="Sessions: new, open, export, import">
    <svg class="logo" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="60" fill="var(--crimson)" />
      <circle cx="44" cy="76" r="12" fill="var(--orange)" />
      <g fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"><path d="M44 50 A26 26 0 0 1 70 76" /><path d="M44 28 A48 48 0 0 1 92 76" /></g>
    </svg>
    <span class="txt"><b class="word"><i>Breeze</i>Cast</b><span class="caption muted sess">{cur ? cur.name : 'No session'}</span></span>
    <ChevronDown class="icon chev" />
  </button>

  {#if open}
    <div class="pop" role="menu" aria-label="Session" style:top="{pos.top}px" style:left="{pos.left}px">
      <p class="eyebrow">Session</p>
      {#if naming}
        <form class="nm" onsubmit={submit}>
          <!-- svelte-ignore a11y_autofocus -->
          <input class="field sm" bind:value={name} maxlength="80" autofocus placeholder={naming === 'new' ? 'Name, e.g. Wedding' : 'Name, e.g. Sabbath morning'} aria-label="Session name" />
          <button class="btn sm primary">{naming === 'new' ? 'Create' : 'Save'}</button>
        </form>
        <p class="caption muted hint">{naming === 'new' ? 'Starts empty: a new running order and the default look.' : 'Keeps everything set up now: running order, overlays, text style, background and layout.'}</p>
      {:else}
        <button class="mi" role="menuitem" onclick={() => startNaming('new')}><FilePlus class="icon" /> New session…</button>
        <button class="mi" role="menuitem" onclick={() => startNaming('save')}><Save class="icon" /> Save as session…</button>
      {/if}

      <p class="eyebrow"><FolderOpen class="icon" /> Open session</p>
      <div class="list scroll">
        {#each app.sessions as s (s.id)}
          <div class="row" class:on={s.id === app.sessionId}>
            <button class="mi grow" role="menuitem" onclick={() => pick(s.id)}>{#if s.id === app.sessionId}<Check class="icon" />{/if}<span class="nm-t">{s.name}</span></button>
            <button class="btn ghost icon-only sm" aria-label="Delete session {s.name}" onclick={() => remove(s.id, s.name)}><Trash2 class="icon" /></button>
          </div>
        {:else}<p class="caption muted pad">No saved sessions yet.</p>{/each}
      </div>

      <div class="io">
        <button class="mi" role="menuitem" onclick={exportSession} disabled={busy}><Download class="icon" /> Export session</button>
        <button class="mi" role="menuitem" onclick={() => fileIn?.click()} disabled={busy}><Upload class="icon" /> Import session…</button>
        <input bind:this={fileIn} type="file" accept=".bcsession,application/json" hidden onchange={(e) => { const i = e.currentTarget as HTMLInputElement; importFile(i.files?.[0]); i.value = ''; }} />
      </div>
    </div>
  {/if}
</div>

<style>
  .menu-root { position: relative; }
  .brand { display: flex; align-items: center; gap: 10px; width: 100%; padding: 4px 6px 4px 4px; margin-bottom: 6px; border: 0; border-radius: var(--r-control); background: none; color: inherit; cursor: pointer; text-align: left; }
  .brand:hover, .brand[aria-expanded='true'] { background: var(--surface-2); }
  .logo { width: 30px; height: 30px; flex: none; }
  .txt { display: grid; min-width: 0; flex: 1; }
  .word { font-weight: 700; font-size: 16px; letter-spacing: -.3px; }
  .word i { font-family: var(--serif); font-weight: 400; font-size: 19px; letter-spacing: 0; margin-right: 1px; }
  .sess { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .brand :global(.chev) { width: 15px; height: 15px; color: var(--text-dim); flex: none; }
  .pop { position: fixed; z-index: 50; width: 280px; padding: 10px; display: grid; gap: 4px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-card); box-shadow: var(--shadow-pop, 0 12px 32px rgba(0,0,0,.18)); }
  .eyebrow { display: flex; align-items: center; gap: 6px; margin: 6px 4px 2px; }
  .eyebrow :global(.icon) { width: 13px; height: 13px; }
  .mi { display: flex; align-items: center; gap: 8px; min-height: 32px; padding: 0 8px; border: 0; border-radius: var(--r-control); background: none; color: inherit; cursor: pointer; text-align: left; font: inherit; }
  .mi:hover:not(:disabled) { background: var(--surface-2); }
  .mi:disabled { opacity: .5; cursor: default; }
  .mi :global(.icon) { width: 16px; height: 16px; flex: none; }
  .nm { display: flex; gap: 6px; }
  .nm .field { flex: 1; min-width: 0; height: 30px; font-size: 12.5px; }
  .hint { margin: 0 2px 4px; }
  .list { max-height: 220px; display: grid; gap: 2px; }
  .row { display: flex; align-items: center; border-radius: var(--r-control); }
  .row.on { background: var(--sky); color: var(--on-sky); }
  .nm-t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pad { padding: 4px 8px; }
  @media (max-width: 1280px) { .brand { justify-content: center; padding: 4px 0; } .txt, .brand :global(.chev) { display: none; } }
  .io { display: grid; gap: 2px; border-top: 1px solid var(--border); margin-top: 6px; padding-top: 6px; }
</style>
