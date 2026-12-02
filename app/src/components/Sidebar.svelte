<script lang="ts">
  import { LayoutDashboard, Layers, ListMusic, BookOpen, Image, Palette, Clapperboard, Settings, HardDriveDownload, ChevronDown } from '@lucide/svelte';
  import { app, activeService, openService, type Page } from '../lib/state.svelte';

  let { onBackup }: { onBackup: () => void } = $props();

  const nav: [Page, string, typeof LayoutDashboard, () => string][] = [
    ['studio', 'Studio', LayoutDashboard, () => ''],
    ['planner', 'Service', Layers, () => String(app.services.length)],
    ['hymns', 'Hymns', ListMusic, () => String(app.songs.length || '')],
    ['bible', 'Bible', BookOpen, () => 'KJV'],
    ['media', 'Media', Image, () => String(app.media.length || '')],
    ['backgrounds', 'Backgrounds', Palette, () => ''],
    ['recordings', 'Recordings', Clapperboard, () => ''],
  ];
  const svc = $derived(activeService());
  const due = $derived(app.songs.length > 0 && Date.now() - app.lastBackup > 7 * 864e5);
  const when = (d: string, t: string) => new Date(d + 'T00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' + t;
</script>

<aside>
  <div class="brand">
    <svg class="logo" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="60" fill="var(--crimson)" />
      <circle cx="44" cy="76" r="12" fill="var(--orange)" />
      <g fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"><path d="M44 50 A26 26 0 0 1 70 76" /><path d="M44 28 A48 48 0 0 1 92 76" /></g>
    </svg>
    <b class="word"><i>Breeze</i>Cast</b>
  </div>

  <p class="eyebrow pad">Workspace</p>
  <nav>
    {#each nav as [page, label, Icon, badge] (page)}
      <button class="item" title={label} class:on={app.page === page} aria-current={app.page === page ? 'page' : undefined} onclick={() => (app.page = page)}>
        <Icon class="icon md" />
        <span class="grow">{label}</span>
        {#if badge()}<span class="caption muted">{badge()}</span>{/if}
      </button>
    {/each}
  </nav>

  <p class="eyebrow pad">This service</p>
  <label class="picker">
    <span class="sw" aria-hidden="true"></span>
    <span class="grow txt">
      <b>{svc?.name ?? 'No service'}</b>
      <span class="caption muted">{svc ? when(svc.date, svc.time) : ''}</span>
    </span>
    <ChevronDown class="icon muted" />
    <select aria-label="Choose the service to run" value={app.activeServiceId} onchange={(e) => openService((e.currentTarget as HTMLSelectElement).value)}>
      {#each app.services as s (s.id)}<option value={s.id}>{s.name} · {s.date} {s.time}</option>{/each}
    </select>
  </label>

  <span class="grow"></span>

  {#if due}
    <div class="nudge">
      <b>{app.lastBackup ? 'Time for a backup' : 'Not backed up yet'}</b>
      <span class="caption">{app.songs.length} hymns live only on this PC. Save a copy to a flash drive.</span>
      <button class="btn sm" title="Back up now" onclick={onBackup}><HardDriveDownload class="icon" /> Back up now</button>
    </div>
  {/if}
  <button class="item" title="Settings" class:on={app.page === 'settings'} onclick={() => (app.page = 'settings')}><Settings class="icon md" /><span class="grow">Settings</span></button>
  <div class="plan"><span class="chip">Free plan</span><span class="grow"></span><span class="caption up">Upgrade to Pro</span></div>
</aside>

<style>
  aside { width: 220px; flex: none; display: flex; flex-direction: column; gap: 3px; padding: 14px 12px 12px; background: var(--surface); border-right: 1px solid var(--border); overflow: auto; }
  .brand { display: flex; align-items: center; gap: 10px; padding: 0 4px 10px; font-size: 15px; }
  .logo { width: 30px; height: 30px; flex: none; }
  .word { font-weight: 700; font-size: 16px; letter-spacing: -.3px; }
  .word i { font-family: var(--serif); font-weight: 400; font-size: 19px; letter-spacing: 0; margin-right: 1px; }
  .pad { padding: 16px 10px 6px; }
  nav { display: grid; gap: 2px; }
  .item { display: flex; align-items: center; gap: 10px; height: 32px; padding: 0 10px; border: 0; border-radius: var(--r-control); background: none; color: var(--text-dim); cursor: pointer; text-align: left; width: 100%; }
  .item:hover { background: var(--surface-2); }
  .item.on { background: var(--surface-2); color: var(--text); font-weight: 500; }
  .item.on :global(.icon) { color: var(--crimson-text); }
  .picker { position: relative; display: flex; align-items: center; gap: 10px; padding: 10px; border: 1px solid var(--border); border-radius: var(--r-control); cursor: pointer; }
  .picker select { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
  .sw { width: 28px; height: 28px; border-radius: 7px; background: var(--butter); flex: none; }
  .txt { display: grid; min-width: 0; }
  .txt b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nudge { display: grid; gap: 8px; padding: 14px; border-radius: var(--r-card); background: var(--butter); color: var(--on-butter); margin-bottom: 4px; }
  .nudge b { font-weight: 500; }
  .nudge .btn { justify-self: start; color: var(--text); }
  .plan { display: flex; align-items: center; padding: 6px 10px 0; }
  .up { color: var(--crimson-text); font-weight: 500; }
  @media (max-width: 1280px) {
    aside { width: 60px; padding: 12px 8px; align-items: stretch; }
    .brand { justify-content: center; padding: 0 0 8px; }
    .brand b, .pad, .item .grow, .item .caption, .txt, .picker :global(.icon), .nudge b, .nudge .caption, .plan { display: none; }
    .item { justify-content: center; padding: 0; }
    .picker { justify-content: center; padding: 6px; }
    .nudge { padding: 6px; justify-items: center; }
    .nudge .btn { font-size: 0; gap: 0; width: 30px; padding: 0; }
  }
</style>
