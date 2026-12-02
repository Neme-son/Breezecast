<script lang="ts">
  import { Type, Layers, ArrowRightLeft, IdCard, Eye, EyeOff, SlidersHorizontal } from '@lucide/svelte';
  import { app, toggleText, hiddenText, saveSettings } from '../../lib/state.svelte';
  import { view } from '../../lib/ui.svelte';

  const names: Record<string, string> = { split: 'Split card', band: 'Classic band', line: 'Minimal line', pill: 'Pill', tag: 'Name tag' };
  const edit = (tab: 'lower' | 'ticker') => { view.bgTab = tab; app.page = 'backgrounds'; };
</script>

<section class="card">
  <div class="card-head"><span class="title">Sources & overlays</span></div>
  <div class="list scroll">
    <div class="src">
      <Type class="icon muted" /><span class="grow">Text · {app.streamStyle === 'full' ? 'full screen' : 'lower third'}</span>
      <button class="btn ghost icon-only sm" aria-label={app.live?.text ? 'Hide the words on Live' : 'Show the words on Live again'} aria-pressed={!!app.live?.text} title={app.live?.text ? 'Hide text (Esc)' : 'Show text again'} onclick={toggleText} disabled={!app.live?.text && !hiddenText.text}>{#if app.live?.text}<Eye class="icon on" />{:else}<EyeOff class="icon" />{/if}</button>
    </div>
    <div class="src">
      <Layers class="icon muted" /><span class="grow">Lower-third style · {names[app.lowerThird.template]}</span>
      <button class="btn ghost icon-only sm" aria-label="Design lower thirds" onclick={() => edit('lower')}><SlidersHorizontal class="icon" /></button>
    </div>
    <div class="src col">
      <div class="r"><IdCard class="icon muted" /><span class="grow">Name tag <span class="caption muted">N</span></span>
        <button class="btn ghost icon-only sm" aria-label={app.nameTagOn ? 'Hide name tag' : 'Show name tag'} aria-pressed={app.nameTagOn} onclick={() => (app.nameTagOn = !app.nameTagOn)}>{#if app.nameTagOn}<Eye class="icon on" />{:else}<EyeOff class="icon" />{/if}</button></div>
      <input class="field sm" placeholder="Name, e.g. Elder Ada Nwosu" bind:value={app.nameTag.line1} onchange={saveSettings} aria-label="Name tag line 1" />
      <input class="field sm" placeholder="Role, e.g. Opening prayer" bind:value={app.nameTag.line2} onchange={saveSettings} aria-label="Name tag line 2" />
    </div>
    <div class="src">
      <ArrowRightLeft class="icon muted" /><span class="grow">Ticker <span class="caption muted">T · {app.ticker.messages.filter(Boolean).length} messages</span></span>
      <button class="btn ghost icon-only sm" aria-label="Edit ticker" onclick={() => edit('ticker')}><SlidersHorizontal class="icon" /></button>
      <button class="btn ghost icon-only sm" aria-label={app.tickerOn ? 'Hide ticker' : 'Show ticker'} aria-pressed={app.tickerOn} onclick={() => (app.tickerOn = !app.tickerOn)}>{#if app.tickerOn}<Eye class="icon on" />{:else}<EyeOff class="icon" />{/if}</button>
    </div>
  </div>
</section>

<style>
  .list { display: grid; grid-auto-rows: max-content; gap: 2px; padding: 0 8px 8px; align-content: start; }
  .src { display: flex; align-items: center; gap: 8px; min-height: 36px; padding: 0 0 0 8px; border-radius: var(--r-control); }
  .src:hover { background: var(--surface-2); }
  .src.col { display: grid; gap: 6px; padding: 6px 8px; }
  .r { display: flex; align-items: center; gap: 8px; }
  .field.sm { height: 30px; font-size: 12px; }
  :global(.icon.on) { color: var(--crimson-text); }
</style>
