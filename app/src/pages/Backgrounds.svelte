<script lang="ts">
  import { onMount } from 'svelte';
  import { Plus, Trash2, RotateCcw } from '@lucide/svelte';
  import ThemeEditor from '../components/ThemeEditor.svelte';
  import { app, saveSettings, themeOf, DEFAULT_LOWER_THIRD, DEFAULT_TICKER } from '../lib/state.svelte';
  import { view } from '../lib/ui.svelte';
  import { drawScene } from '../lib/render';
  import { mediaEl } from '../lib/media';
  import type { LowerThird } from '../lib/types';

  const TEMPLATES: { id: LowerThird['template']; name: string }[] = [
    { id: 'split', name: 'Split card' }, { id: 'band', name: 'Classic band' }, { id: 'line', name: 'Minimal line' }, { id: 'pill', name: 'Pill' }, { id: 'tag', name: 'Name tag' },
  ];
  const SAMPLE = { title: 'SDAH 100 · Great Is Thy Faithfulness', body: 'Great is Thy faithfulness, O God my Father,\nThere is no shadow of turning with Thee;', label: 'Verse 1' };
  let cv = $state<HTMLCanvasElement>();
  let sampleName = $state(true);

  // Preview the stream look on a short timer so the ticker scrolls.
  onMount(() => {
    const id = setInterval(() => {
      if (!cv || view.bgTab === 'themes') return;
      const ctx = cv.getContext('2d')!;
      const th = $state.snapshot(themeOf()) ;
      drawScene(ctx, { bg: null, text: SAMPLE, themeId: th.id, style: 'lower', ref: null }, th, { media: mediaEl, input: () => null }, {
        style: 'lower', lowerThird: $state.snapshot(app.lowerThird),
        nameTag: view.bgTab === 'lower' && sampleName ? (app.nameTag.line1 ? $state.snapshot(app.nameTag) : { line1: 'Elder Ada Nwosu', line2: 'Opening prayer' }) : null,
        ticker: view.bgTab === 'ticker' ? $state.snapshot(app.ticker) : null, now: performance.now(),
      });
    }, 50);
    return () => clearInterval(id);
  });
  const save = () => saveSettings();
</script>

<div class="page">
  <header class="ph">
    <div><span class="eyebrow marked">Look & feel</span><h1 class="h-l">Backgrounds & <span class="accent">overlays</span></h1></div>
    <div class="seg" role="tablist">
      <button role="tab" aria-selected={view.bgTab === 'themes'} class:on={view.bgTab === 'themes'} onclick={() => (view.bgTab = 'themes')}>Backgrounds</button>
      <button role="tab" aria-selected={view.bgTab === 'lower'} class:on={view.bgTab === 'lower'} onclick={() => (view.bgTab = 'lower')}>Lower thirds</button>
      <button role="tab" aria-selected={view.bgTab === 'ticker'} class:on={view.bgTab === 'ticker'} onclick={() => (view.bgTab = 'ticker')}>Ticker</button>
    </div>
  </header>

  <section class="card pad scroll">
    {#if view.bgTab === 'themes'}
      <ThemeEditor />
    {:else}
      <div class="two">
        <div class="pv">
          <canvas bind:this={cv} width="1280" height="720" aria-label="Preview of the stream overlay"></canvas>
          <p class="caption muted">Shown on the projector, stream and recording. {view.bgTab === 'ticker' ? 'Choose below whether the projector and the stream show the ticker.' : ''}</p>
        </div>

        {#if view.bgTab === 'lower'}
          <div class="form" oninput={save} onchange={save}>
            <div class="lbl">Template
              <div class="tpls">{#each TEMPLATES as t (t.id)}<button class:on={app.lowerThird.template === t.id} onclick={() => { app.lowerThird.template = t.id; save(); }}>{t.name}</button>{/each}</div>
            </div>
            <div class="row wrap">
              <label class="lbl">Band <input type="color" bind:value={app.lowerThird.bg} /></label>
              <label class="lbl">Box <input type="color" bind:value={app.lowerThird.box} /></label>
              <label class="lbl">Accent <input type="color" bind:value={app.lowerThird.accent} /></label>
              <label class="lbl">Text <input type="color" bind:value={app.lowerThird.text} /></label>
            </div>
            <div class="lbl">Position
              <div class="seg">{#each ['left', 'center', 'right'] as const as p (p)}<button class:on={app.lowerThird.position === p} onclick={() => { app.lowerThird.position = p; save(); }}>{p[0].toUpperCase() + p.slice(1)}</button>{/each}</div>
            </div>
            <label class="lbl">Space from the bottom {app.lowerThird.margin}% <input type="range" min="2" max="20" bind:value={app.lowerThird.margin} /></label>
            <label class="caption chk"><input type="checkbox" bind:checked={sampleName} /> Show a sample name tag</label>
            <div class="row end"><button class="btn ghost sm" onclick={() => { app.lowerThird = { ...DEFAULT_LOWER_THIRD }; save(); }}><RotateCcw class="icon" /> Reset</button></div>
          </div>
        {:else}
          <div class="form" oninput={save} onchange={save}>
            <div class="lbl">Messages
              {#each app.ticker.messages as _, i (i)}
                <div class="row"><input class="field" bind:value={app.ticker.messages[i]} placeholder="e.g. Choir practice is on Thursday at 6 pm" aria-label="Message {i + 1}" />
                  <button class="btn ghost icon-only" aria-label="Remove message {i + 1}" onclick={() => { app.ticker.messages.splice(i, 1); save(); }}><Trash2 class="icon" /></button></div>
              {/each}
              <button class="btn sm add" onclick={() => app.ticker.messages.push('')}><Plus class="icon" /> Add message</button>
            </div>
            <div class="row wrap">
              <label class="lbl grow">Label <input class="field" bind:value={app.ticker.label} maxlength="20" /></label>
              <label class="lbl">Separator <input class="field sep" bind:value={app.ticker.separator} maxlength="3" /></label>
            </div>
            <label class="lbl">Speed {app.ticker.speed} <input type="range" min="30" max="200" step="5" bind:value={app.ticker.speed} /></label>
            <div class="row wrap">
              <label class="lbl">Band <input type="color" bind:value={app.ticker.bg} /></label>
              <label class="lbl">Text <input type="color" bind:value={app.ticker.text} /></label>
              <label class="lbl">Label <input type="color" bind:value={app.ticker.labelBg} /></label>
              <div class="lbl">Position <div class="seg">{#each ['bottom', 'top'] as const as p (p)}<button class:on={app.ticker.position === p} onclick={() => { app.ticker.position = p; save(); }}>{p === 'bottom' ? 'Bottom' : 'Top'}</button>{/each}</div></div>
            </div>
            <label class="caption chk"><input type="checkbox" class="switch" bind:checked={app.ticker.onProjector} /> Show on the projector</label>
            <label class="caption chk"><input type="checkbox" class="switch" bind:checked={app.ticker.onStream} /> Show on the stream and recording</label>
            <div class="row end">
              <button class="btn ghost sm" onclick={() => { app.ticker = structuredClone(DEFAULT_TICKER); save(); }}><RotateCcw class="icon" /> Reset</button>
              <button class="btn sm {app.tickerOn ? 'danger' : 'accent'}" onclick={() => (app.tickerOn = !app.tickerOn)}>{app.tickerOn ? 'Hide ticker (T)' : 'Show ticker now (T)'}</button>
            </div>
          </div>
        {/if}
      </div>
    {/if}
  </section>
</div>

<style>
  .page { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 16px; padding: 20px 24px; }
  .ph { display: flex; align-items: flex-end; gap: 12px; flex-wrap: wrap; }
  .ph > div:first-child { flex: 1; display: grid; gap: 4px; }
  .pad { padding: 20px; flex: 1; }
  .two { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(300px, 1fr); gap: 24px; align-items: start; }
  .pv { display: grid; gap: 8px; }
  canvas { width: 100%; aspect-ratio: 16/9; border-radius: var(--r-card); background: #000; display: block; }
  .form { display: grid; gap: 16px; }
  .wrap { flex-wrap: wrap; gap: 12px; }
  .tpls { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 6px; }
  .tpls button { height: 40px; border: 1px solid var(--border); border-radius: var(--r-control); background: var(--surface); cursor: pointer; font-size: 12px; color: var(--text); }
  .tpls button.on { border: 2px solid var(--crimson); background: var(--sky); color: var(--on-sky); font-weight: 600; }
  .chk { display: flex; align-items: center; gap: 8px; }
  .add { justify-self: start; }
  .sep { width: 64px; }
  .lbl .row { margin-top: 2px; }
  @media (max-width: 900px) { .two { grid-template-columns: 1fr; } }
</style>
