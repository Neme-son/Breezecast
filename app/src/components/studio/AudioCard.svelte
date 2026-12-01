<script lang="ts">
  import { Plus, Volume2, VolumeX, X } from '@lucide/svelte';
  import { mixer, listMics, addChannel, removeChannel, setGain, toggleMute, setMaster, setLimiter, dbText } from '../../lib/audio.svelte';
  import { toast } from '../../lib/ui.svelte';

  let picking = $state(false);
  let mics = $state<MediaDeviceInfo[]>([]);
  async function pick() {
    picking = !picking; if (!picking) return;
    try { mics = (await listMics()).filter(m => !mixer.channels.some(c => c.deviceId === m.deviceId)); }
    catch (e) { toast('err', 'Microphone access was blocked', (e as Error).message); picking = false; }
  }
  const short = (s: string) => s.replace(/\s*\(.*?\)\s*/g, ' ').trim() || 'Microphone';
</script>

<section class="card">
  <div class="card-head">
    <span class="title">Audio mixer</span>
    <label class="caption muted lim"><input type="checkbox" class="switch" checked={mixer.limiter} onchange={(e) => setLimiter((e.currentTarget as HTMLInputElement).checked)} /> Limiter</label>
    <div class="pop">
      <button class="btn ghost icon-only sm" aria-label="Add audio input" onclick={pick}><Plus class="icon" /></button>
      {#if picking}
        <div class="menu">
          <p class="eyebrow">Add an input</p>
          {#each mics as m (m.deviceId)}<button class="opt" onclick={() => { picking = false; addChannel(m.deviceId, short(m.label)); }}>{short(m.label)}</button>
          {:else}<p class="caption muted">No more inputs found.</p>{/each}
        </div>
      {/if}
    </div>
  </div>
  <div class="strips">
    {#each mixer.channels as c (c.id)}
      <div class="strip" class:off={!c.ok}>
        <b title={c.label}>{c.label}</b>
        <span class="caption muted tabnum">{c.muted ? 'Muted' : c.ok ? dbText(c.gain) : 'Unavailable'}</span>
        <div class="meter-row">
          <span class="meter"><i style="transform:scaleY({c.level.toFixed(3)})"></i></span>
          <input class="fader" type="range" min="0" max="2" step="0.01" value={c.gain} oninput={(e) => setGain(c.id, +(e.currentTarget as HTMLInputElement).value)} aria-label="{c.label} volume" />
        </div>
        <div class="btns">
          <button class="btn ghost icon-only sm" class:muted-on={c.muted} aria-label={c.muted ? 'Unmute' : 'Mute'} aria-pressed={c.muted} onclick={() => toggleMute(c.id)}>{#if c.muted}<VolumeX class="icon" />{:else}<Volume2 class="icon" />{/if}</button>
          <button class="btn ghost icon-only sm" aria-label="Remove {c.label}" onclick={() => removeChannel(c.id)}><X class="icon" /></button>
        </div>
      </div>
    {:else}
      <p class="caption muted empty-a">Add the sound desk's USB feed or a microphone with <b>+</b>. This is what the recording hears.</p>
    {/each}
    <div class="strip master">
      <b>Master</b>
      <span class="caption muted tabnum">{dbText(mixer.master)}</span>
      <div class="meter-row">
        <span class="meter"><i style="transform:scaleY({mixer.masterLevel.toFixed(3)})"></i></span>
        <input class="fader" type="range" min="0" max="1.5" step="0.01" value={mixer.master} oninput={(e) => setMaster(+(e.currentTarget as HTMLInputElement).value)} aria-label="Master volume" />
      </div>
      <div class="btns"><span class="caption muted">Recording</span></div>
    </div>
  </div>
</section>

<style>
  .lim { display: inline-flex; align-items: center; gap: 6px; margin-right: 4px; }
  .pop { position: relative; }
  .menu { position: absolute; right: 0; top: 34px; z-index: 20; width: 240px; display: grid; gap: 2px; padding: 10px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-card); box-shadow: var(--shadow-dialog); }
  .opt { text-align: left; border: 0; background: none; padding: 8px; border-radius: 6px; cursor: pointer; }
  .opt:hover { background: var(--surface-2); }
  .strips { flex: 1; min-height: 0; display: flex; gap: 8px; padding: 0 12px 12px; overflow-x: auto; }
  .strip { width: 72px; flex: none; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px 4px; border-radius: var(--r-control); background: var(--surface-2); min-height: 0; }
  .strip.off { opacity: .55; }
  .strip.master { margin-left: auto; }
  .strip b { font-size: 12px; font-weight: 500; max-width: 64px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .meter-row { flex: 1; min-height: 80px; display: flex; gap: 8px; align-items: stretch; }
  .meter { width: 6px; border-radius: 3px; background: var(--border); position: relative; overflow: hidden; }
  .meter i { position: absolute; inset: 0; border-radius: 3px; background: linear-gradient(to top, #15803D 0 60%, #FFA500 80%, #D92D20); transform-origin: bottom; transition: transform .08s linear; }
  .fader { writing-mode: vertical-lr; direction: rtl; width: 16px; height: auto; }
  .btns { display: flex; gap: 2px; }
  .muted-on { color: var(--live-line); }
  .empty-a { padding: 10px 4px; max-width: 160px; }
</style>
