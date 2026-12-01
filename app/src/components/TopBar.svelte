<script lang="ts">
  import { Moon, Sun, Palette, MonitorUp, Circle, Pause, Play, Square, Mic } from '@lucide/svelte';
  import { app, saveSettings } from '../lib/state.svelte';
  import { rec, startRecording, stopRecording, togglePause, listMics, clock } from '../lib/recorder.svelte';

  let { onThemes }: { onThemes: () => void } = $props();
  let proj: Window | null = null;
  let mics = $state<MediaDeviceInfo[]>([]);
  let showRecMenu = $state(false);

  async function openProjector() {
    if (proj && !proj.closed) { proj.focus(); return; }
    proj = window.open('/projector.html', 'bc-projector', 'popup,width=960,height=540');
    if (!proj) { alert('The browser blocked the projector window. Allow pop-ups for BreezeCast.'); return; }
    try { // put it on the second screen when the browser allows
      const sd = await (window as unknown as { getScreenDetails: () => Promise<{ screens: { isPrimary: boolean; availLeft: number; availTop: number; availWidth: number; availHeight: number }[] }> }).getScreenDetails();
      const s = sd.screens.find(x => !x.isPrimary);
      if (s) { proj.moveTo(s.availLeft, s.availTop); proj.resizeTo(s.availWidth, s.availHeight); }
    } catch { /* single screen or permission denied: stays a window, double-click it for full screen */ }
  }

  async function openRecMenu() {
    showRecMenu = !showRecMenu;
    if (!showRecMenu) return;
    mics = await listMics();
    if (mics.length && !mics[0].label) { // labels need permission once
      try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach(t => t.stop()); mics = await listMics(); } catch {}
    }
  }

  function toggleAppearance() { app.appearance = app.appearance === 'dark' ? 'light' : 'dark'; saveSettings(); }
</script>

<header>
  <div class="brand"><span class="mark" aria-hidden="true"></span><span><b>Breeze</b>Cast</span></div>

  <div class="right">
    {#if rec.error}<span class="caption warn" role="status">{rec.error}</span>{/if}

    {#if rec.state === 'idle'}
      <div class="recwrap">
        <button class="btn" onclick={openRecMenu} aria-expanded={showRecMenu}><Circle class="icon rec" /> Record</button>
        {#if showRecMenu}
          <div class="menu" role="dialog" aria-label="Recording options">
            <label class="lbl">Audio
              <select class="field" bind:value={rec.micId}>
                <option value="">No audio (video only)</option>
                {#each mics as m (m.deviceId)}<option value={m.deviceId}>{m.label || 'Microphone'}</option>{/each}
              </select>
            </label>
            <label class="lbl">Quality
              <select class="field" bind:value={rec.quality}>
                <option value="standard">Standard — 720p, 3 Mbps</option>
                <option value="high">High — 720p, 6 Mbps</option>
              </select>
            </label>
            <p class="caption muted">Records the Program output. You'll choose where to save; the file is written as you go.</p>
            <button class="btn danger" onclick={() => { showRecMenu = false; startRecording(); }}><Circle class="icon" /> Start recording</button>
          </div>
        {/if}
      </div>
    {:else}
      <span class="chip live" title={rec.fileName}><span class="dot"></span>{rec.state === 'paused' ? 'PAUSED' : 'REC'} {clock(rec.seconds)}</span>
      {#if rec.micId}<span class="meter" title="Audio level"><Mic class="icon" /><i style="width:{Math.min(100, rec.level * 140)}%"></i></span>{/if}
      <button class="btn" onclick={togglePause}>{#if rec.state === 'paused'}<Play class="icon" /> Resume{:else}<Pause class="icon" /> Pause{/if}</button>
      <button class="btn" onclick={stopRecording}><Square class="icon" /> Stop</button>
    {/if}

    <button class="btn" onclick={openProjector}><MonitorUp class="icon" /> Projector</button>
    <button class="btn" onclick={onThemes}><Palette class="icon" /> Backgrounds</button>
    <button class="btn ghost" onclick={toggleAppearance} aria-label="Switch to {app.appearance === 'dark' ? 'light' : 'dark'} mode">
      {#if app.appearance === 'dark'}<Sun class="icon" />{:else}<Moon class="icon" />{/if}
    </button>
  </div>
</header>

<style>
  header { display: flex; align-items: center; gap: var(--s4); padding: 0 var(--s4); background: var(--surface); }
  .brand { font-size: var(--fs-title); font-weight: 600; display: flex; align-items: center; gap: var(--s2); margin-right: auto; }
  .brand b { color: var(--primary-text); font-weight: 700; }
  .mark { width: 22px; height: 22px; border-radius: 50%; background: radial-gradient(circle at 70% 70%, var(--accent) 0 28%, transparent 30%), var(--primary); }
  .right { display: flex; align-items: center; gap: var(--s2); }
  .warn { color: var(--warning); max-width: 280px; }
  :global(.icon.rec) { color: var(--live); fill: var(--live); }
  .recwrap { position: relative; }
  .menu {
    position: absolute; right: 0; top: 40px; z-index: 20; width: 300px; display: grid; gap: var(--s3); padding: var(--s4);
    background: var(--surface); border: 1px solid var(--border); border-radius: 10px; box-shadow: var(--shadow);
  }
  .menu p { margin: 0; }
  .meter { display: inline-flex; align-items: center; gap: 4px; width: 90px; color: var(--text-dim); }
  .meter i { display: block; height: 6px; border-radius: 3px; background: linear-gradient(90deg, var(--success) 60%, var(--accent) 80%, var(--live)); }
</style>
