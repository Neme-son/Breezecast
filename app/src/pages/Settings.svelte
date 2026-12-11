<script lang="ts">
  import { Sun, Moon, Monitor, ScreenShare, HardDriveDownload } from '@lucide/svelte';
  import { app, saveSettings } from '../lib/state.svelte';
  import { freshLayout } from '../lib/docks';
  import { rec } from '../lib/recorder.svelte';
  import { openWindow } from '../lib/windows';
  import { openDialog } from '../lib/ui.svelte';

  const setLook = (a: 'light' | 'dark') => { app.appearance = a; saveSettings(); };
  const when = (t: number) => t ? new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'never';
</script>

<div class="page scroll">
  <header><span class="eyebrow marked">Settings</span><h1 class="h-l">Make it <span class="accent">yours</span></h1></header>

  <section class="card">
    <div class="card-head"><span class="title">Appearance</span></div>
    <div class="rows">
      <div class="r"><span class="grow"><b>Theme</b><span class="caption muted">Dark is easier on the eyes in a dim booth.</span></span>
        <div class="seg"><button class:on={app.appearance === 'light'} onclick={() => setLook('light')}><Sun class="icon" /> Light</button><button class:on={app.appearance === 'dark'} onclick={() => setLook('dark')}><Moon class="icon" /> Dark</button></div></div>
      <div class="r"><span class="grow"><b>Fade between slides</b><span class="caption muted">Half-second fade on the projector. Shortcut F.</span></span>
        <input type="checkbox" class="switch" bind:checked={app.fade} onchange={saveSettings} aria-label="Fade between slides" /></div>
    </div>
  </section>

  <section class="card">
    <div class="card-head"><span class="title">Projector & stage display</span></div>
    <div class="rows">
      <div class="r"><span class="grow"><b>Projector window</b><span class="caption muted">Opens on the second screen when Windows is set to Extend (Win+P). Double-click it for full screen.</span></span>
        <button class="btn sm" onclick={() => openWindow('projector')}><Monitor class="icon" /> Open projector</button></div>
      <div class="r"><span class="grow"><b>Stage display</b><span class="caption muted">For the preacher or choir: current slide, next slide, clock and a message.</span></span>
        <button class="btn sm" onclick={() => openWindow('stage')}><ScreenShare class="icon" /> Open stage display</button></div>
      <label class="r col"><span><b>Message to the stage</b> <span class="caption muted">Shown on the stage display only, e.g. “5 minutes left”.</span></span>
        <input class="field" bind:value={app.stageMessage} maxlength="120" placeholder="Leave empty to hide" /></label>
      <div class="r"><span class="grow"><b>Studio layout</b><span class="caption muted">Move panels by dragging the grip at their top-left corner. Resize the monitors with the bar under them.</span></span>
        <button class="btn sm" onclick={() => { app.dockLayout = freshLayout(); app.monitorSize = 34; }}>Reset layout</button></div>
    </div>
  </section>

  <section class="card">
    <div class="card-head"><span class="title">Recording</span></div>
    <div class="rows">
      <div class="r"><span class="grow"><b>Quality</b><span class="caption muted">Standard keeps files small on an older laptop. High is sharper but uses more space.</span></span>
        <div class="seg"><button class:on={rec.quality === 'standard'} onclick={() => (rec.quality = 'standard')}>Standard 720p</button><button class:on={rec.quality === 'high'} onclick={() => (rec.quality = 'high')}>High 1080p</button></div></div>
    </div>
  </section>

  <section class="card">
    <div class="card-head"><span class="title">Backup</span></div>
    <div class="rows">
      <div class="r"><span class="grow"><b>Library backup</b><span class="caption muted">Last backup: {when(app.lastBackup)}. Save a copy to a flash drive every week.</span></span>
        <button class="btn sm" onclick={() => openDialog('backup')}><HardDriveDownload class="icon" /> Backup & restore</button></div>
    </div>
  </section>

  <section class="card">
    <div class="card-head"><span class="title">About</span></div>
    <div class="rows">
      <p class="caption muted">BreezeCast 0.2 (web preview) · Free plan. Live streaming, multiview and vertical output arrive with the Windows desktop app.<br>
        Bible: King James Version (public domain). Fonts: Inter, Instrument Serif and Montserrat (SIL Open Font License). Icons: Lucide (ISC).<br>
        Hymns you import stay on this PC; BreezeCast does not ship copyrighted hymnals.</p>
    </div>
  </section>
</div>

<style>
  .page { flex: 1; display: grid; gap: 16px; padding: 20px 24px; align-content: start; max-width: 900px; }
  header { display: grid; gap: 4px; }
  .rows { display: grid; padding: 0 16px 8px; }
  .r { display: flex; align-items: center; gap: 16px; padding: 12px 0; border-top: 1px solid var(--border); }
  .r.col { display: grid; gap: 8px; }
  .r span.grow { display: grid; gap: 2px; }
  .rows > p { padding: 12px 0; border-top: 1px solid var(--border); line-height: 20px; }
</style>
