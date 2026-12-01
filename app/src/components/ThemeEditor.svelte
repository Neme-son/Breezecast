<script lang="ts">
  import { onMount } from 'svelte';
  import { Plus, Copy, Trash2, Star, Upload } from '@lucide/svelte';
  import { ask } from '../lib/ui.svelte';
  import { app, saveTheme, deleteTheme, saveSettings, addMedia } from '../lib/state.svelte';
  import { drawScene, FALLBACK_THEME } from '../lib/render';
  import { mediaEl, syncPlayback } from '../lib/media';
  import { uid, type Theme, type Background } from '../lib/types';

  let selId = $state(app.defaultThemeId);
  let t = $state<Theme>(structuredClone($state.snapshot(app.themes.find(x => x.id === app.defaultThemeId) ?? app.themes[0] ?? FALLBACK_THEME)));
  let dirty = $state(false);
  let sample = $state<'full' | 'lower'>('full');
  let cv: HTMLCanvasElement;
  let fileIn = $state<HTMLInputElement>();

  const FONTS = ['Montserrat', 'Segoe UI', 'Arial', 'Georgia', 'Times New Roman', 'Verdana', 'Tahoma', 'Trebuchet MS'];
  const SAMPLE: { title: string; body: string; label: string } = { title: 'SDAH 100 · Great Is Thy Faithfulness', body: 'Great is Thy faithfulness, O God my Father,\nThere is no shadow of turning with Thee;', label: 'Verse 1' };

  async function select(id: string) {
    if (dirty && !(await ask({ title: 'Discard changes?', body: 'Your changes to this background are not saved.', confirm: 'Discard', danger: true }))) return;
    selId = id;
    t = structuredClone($state.snapshot(app.themes.find(x => x.id === id)!));
    dirty = false;
  }

  function setKind(kind: Background['kind']) {
    const cur = t.bg;
    const color = cur.kind === 'color' ? cur.color : cur.kind === 'gradient' ? cur.from : '#14213D';
    t.bg = kind === 'color' ? { kind, color }
      : kind === 'gradient' ? { kind, from: color, to: '#0B1220', angle: 135 }
      : { kind, mediaId: app.media[0]?.id ?? '' };
    dirty = true;
  }

  async function upload(files: FileList) {
    const added = await addMedia(files);
    if (added[0]) { t.bg = { kind: 'media', mediaId: added[0].id }; dirty = true; }
  }

  async function save() { await saveTheme($state.snapshot(t)); dirty = false; }
  async function create(copy: boolean) {
    if (dirty) await save();
    const n: Theme = copy ? { ...structuredClone($state.snapshot(t)), id: uid(), name: t.name + ' copy' } : { ...FALLBACK_THEME, id: uid(), name: 'New background' };
    await saveTheme(n);
    selId = n.id; t = n; dirty = false;
  }
  async function remove() {
    if (!(await ask({ title: `Delete “${t.name}”?`, body: 'Items using it will use the default background.', confirm: 'Delete', danger: true }))) return;
    await deleteTheme(t.id);
    select(app.defaultThemeId);
  }
  async function makeDefault() { if (dirty) await save(); app.defaultThemeId = t.id; await saveSettings(); }

  // Live preview, redrawn on a short timer so video backgrounds move.
  onMount(() => {
    const ctx = cv.getContext('2d')!;
    const id = setInterval(() => {
      const snap = $state.snapshot(t) as Theme;
      if (snap.bg.kind === 'media') { mediaEl(snap.bg.mediaId); syncPlayback(new Set([snap.bg.mediaId])); }
      drawScene(ctx, { bg: null, text: SAMPLE, themeId: snap.id, style: sample, ref: null }, snap, { media: mediaEl, input: () => null }, { style: sample, lowerThird: $state.snapshot(app.lowerThird) });
    }, 66);
    return () => clearInterval(id);
  });
</script>

<div class="layout">
      <div class="list">
        {#each app.themes as th (th.id)}
          <button class="item" class:sel={th.id === selId} onclick={() => select(th.id)}>
            <span class="swatch" style:background={th.bg.kind === 'color' ? th.bg.color : th.bg.kind === 'gradient' ? `linear-gradient(${th.bg.angle + 90}deg, ${th.bg.from}, ${th.bg.to})` : '#333'}></span>
            <span class="grow">{th.name}</span>
            {#if th.id === app.defaultThemeId}<Star class="icon star" aria-label="Default" />{/if}
          </button>
        {/each}
        <button class="btn sm" onclick={() => create(false)}><Plus class="icon" /> New</button>
      </div>

      <div class="edit">
        <canvas bind:this={cv} width="960" height="540" aria-label="Preview of this background"></canvas>
        <div class="row">
          <span class="caption muted">Preview as</span>
          <button class="btn sm" class:on={sample === 'full'} onclick={() => (sample = 'full')}>Projector (full screen)</button>
          <button class="btn sm" class:on={sample === 'lower'} onclick={() => (sample = 'lower')}>Stream (lower third)</button>
        </div>

        <div class="form" oninput={() => (dirty = true)}>
          <label class="lbl">Name <input class="field" bind:value={t.name} maxlength="60" /></label>

          <div class="lbl">Background
            <div class="row">
              <button class="btn sm" class:on={t.bg.kind === 'color'} onclick={() => setKind('color')}>Colour</button>
              <button class="btn sm" class:on={t.bg.kind === 'gradient'} onclick={() => setKind('gradient')}>Gradient</button>
              <button class="btn sm" class:on={t.bg.kind === 'media'} onclick={() => setKind('media')}>Picture / video</button>
            </div>
          </div>

          {#if t.bg.kind === 'color'}
            <label class="lbl">Colour <input type="color" bind:value={t.bg.color} /></label>
          {:else if t.bg.kind === 'gradient'}
            <div class="row">
              <label class="lbl">From <input type="color" bind:value={t.bg.from} /></label>
              <label class="lbl">To <input type="color" bind:value={t.bg.to} /></label>
              <label class="lbl grow">Angle {t.bg.angle}° <input type="range" min="0" max="360" bind:value={t.bg.angle} /></label>
            </div>
          {:else}
            <div class="row">
              <select class="field grow" bind:value={t.bg.mediaId} aria-label="Picture or video">
                {#if !app.media.length}<option value="">Upload a picture or video first</option>{/if}
                {#each app.media as m (m.id)}<option value={m.id}>{m.kind === 'video' ? '🎞 ' : '🖼 '}{m.name}</option>{/each}
              </select>
              <button class="btn" onclick={() => fileIn?.click()}><Upload class="icon" /> Upload</button>
              <input bind:this={fileIn} type="file" accept="image/*,video/mp4,video/webm" hidden onchange={(e) => upload((e.currentTarget as HTMLInputElement).files!)} />
            </div>
            <label class="lbl">Darken picture behind text {Math.round(t.dim * 100)}% <input type="range" min="0" max="0.8" step="0.05" bind:value={t.dim} /></label>
          {/if}

          <div class="row">
            <label class="lbl grow">Font
              <select class="field" bind:value={t.font}>{#each FONTS as f (f)}<option value={f} style:font-family={f}>{f}</option>{/each}</select>
            </label>
            <label class="lbl">Text colour <input type="color" bind:value={t.color} /></label>
          </div>
          <div class="row">
            <label class="lbl grow">Max text size {t.maxSize}% <input type="range" min="4" max="14" step="0.5" bind:value={t.maxSize} /></label>
            <label class="lbl">Align
              <select class="field" bind:value={t.align}><option value="center">Centre</option><option value="left">Left</option></select>
            </label>
            <label class="check"><input type="checkbox" bind:checked={t.shadow} /> Text shadow</label>
          </div>
        </div>

        <div class="row end">
          <button class="btn ghost" onclick={remove} disabled={app.themes.length <= 1}><Trash2 class="icon" /> Delete</button>
          <button class="btn" onclick={() => create(true)}><Copy class="icon" /> Duplicate</button>
          <button class="btn" onclick={makeDefault} disabled={app.defaultThemeId === t.id && !dirty}><Star class="icon" /> Use as default</button>
          <span class="grow"></span>
          <button class="btn primary" onclick={save} disabled={!dirty}>Save</button>
        </div>
      </div>
</div>

<style>
  .layout { display: grid; grid-template-columns: 200px 1fr; gap: var(--s4); min-height: 0; }
  .list { display: flex; flex-direction: column; gap: var(--s1); }
  .item { display: flex; align-items: center; gap: var(--s2); height: 40px; padding: 0 var(--s2); border-radius: 6px; border: 0; background: none; cursor: pointer; text-align: left; }
  .item:hover { background: var(--surface-2); }
  .item.sel { background: var(--sky); box-shadow: inset 3px 0 var(--crimson); color: var(--on-sky); }
  .swatch { width: 28px; height: 18px; border-radius: 4px; border: 1px solid var(--border); flex: none; }
  .list :global(.star) { color: var(--accent); fill: var(--accent); }
  .edit { display: grid; gap: var(--s3); min-width: 0; }
  canvas { width: 100%; max-width: 760px; aspect-ratio: 16/9; border-radius: var(--r-card); background: #000; display: block; }
  .form { display: grid; gap: var(--s3); }
  input[type='color'] { width: 56px; height: 32px; padding: 2px; border: 1px solid var(--border); border-radius: 6px; background: var(--surface); }
  input[type='range'] { width: 100%; accent-color: var(--primary); }
  .check { display: flex; gap: var(--s2); align-items: center; align-self: end; height: 32px; }
  .row { flex-wrap: wrap; }
  @media (max-width: 760px) { .layout { grid-template-columns: 1fr; } }
</style>
