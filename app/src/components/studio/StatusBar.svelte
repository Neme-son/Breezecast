<script lang="ts">
  import { app } from '../../lib/state.svelte';
  import { rec, clock } from '../../lib/recorder.svelte';
  import { mixer } from '../../lib/audio.svelte';
  import { live } from '../../lib/streamer.svelte';
</script>

<footer class="caption">
  <span class:on={app.projectorOpen}>● Projector {app.projectorOpen ? 'on' : 'off'}</span>
  {#if live.state === 'live'}<span class="rec tabnum">● LIVE {live.targets.map(t => t === 'youtube' ? 'YouTube' : 'Facebook').join(' + ')} {clock(live.seconds)}</span>{:else}<span>Not streaming</span>{/if}
  {#if rec.state !== 'idle'}<span class="rec tabnum">● REC {clock(rec.seconds)}</span>{/if}
  <span>{mixer.channels.filter(c => c.ok).length} audio input{mixer.channels.length === 1 ? '' : 's'}</span>
  <span>30 fps</span>
  <span class="grow"></span>
  <span>Saved automatically</span>
  <span>BreezeCast 0.2 · Free plan</span>
</footer>

<style>
  footer { display: flex; gap: 18px; padding: 4px 2px 8px; color: var(--text-dim); }
  .on { color: var(--preview-line); }
  .rec { color: var(--live-line); }
</style>
