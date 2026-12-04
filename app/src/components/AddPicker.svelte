<script lang="ts">
  import { Music, Megaphone, Image, Camera, MonitorUp, Upload, BookOpen, Timer, X } from '@lucide/svelte';
  import Modal from './Modal.svelte';
  import { addMedia, addItem } from '../lib/state.svelte';
  import { connectCameras, addScreen } from '../lib/inputs';
  import { openDialog, toast } from '../lib/ui.svelte';

  let { onclose }: { onclose: () => void } = $props();
  let fileIn: HTMLInputElement;

  async function media(files: FileList) {
    const added = await addMedia(files);
    for (const m of added) await addItem({ kind: 'media', mediaId: m.id });
    if (added.length) toast('ok', `${added.length} added to the service`);
    onclose();
  }

  const tiles = [
    { icon: Music, name: 'Hymn or song', hint: 'Search by number or words', run: () => openDialog('hymnPicker') },
    { icon: BookOpen, name: 'Scripture', hint: 'KJV · type jn 3:16', run: () => openDialog('bible') },
    { icon: Megaphone, name: 'Custom text', hint: 'Notices, sermon points, prayers', run: () => openDialog('notice') },
    { icon: Image, name: 'Picture or video', hint: 'From this PC', run: () => fileIn.click() },
    { icon: Camera, name: 'Camera', hint: 'USB, DroidCam, Iriun', run: async () => { try { await connectCameras(); } catch (e) { toast('err', 'Camera access was blocked', (e as Error).message); } onclose(); } },
    { icon: MonitorUp, name: 'Screen', hint: 'Share a window', run: async () => { try { await addScreen(); } catch { /* cancelled */ } onclose(); } },
    { icon: Upload, name: 'Import hymns', hint: '.ews hymn files', run: () => openDialog('import') },
    { icon: Timer, name: 'Countdown', hint: 'Coming soon', soon: true, run: () => {} },
  ];
</script>

<Modal {onclose}>
  <div class="dlg">
    <div class="dlg-head">
      <div><span class="eyebrow marked">Add to the service</span><h2 class="h-l">What are we <span class="accent">adding?</span></h2></div>
      <button class="btn ghost icon-only" aria-label="Close" onclick={onclose}><X class="icon" /></button>
    </div>
    <div class="grid">
      {#each tiles as t (t.name)}
        <button class="tile" disabled={t.soon} onclick={t.run}>
          <span class="ic"><t.icon class="icon md" /></span>
          <b>{t.name}</b>
          <span class="caption muted">{t.hint}</span>
        </button>
      {/each}
    </div>
    <p class="caption muted">Tip: <b>Ctrl+N</b> opens this from anywhere · <b>Ctrl+B</b> goes straight to the Bible.</p>
    <input bind:this={fileIn} type="file" accept="image/*,video/mp4,video/webm" multiple hidden onchange={(e) => media((e.currentTarget as HTMLInputElement).files!)} />
  </div>
</Modal>

<style>
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
  .tile { display: grid; justify-items: start; gap: 4px; padding: 14px; text-align: left; cursor: pointer; border: 1px solid var(--border); border-radius: var(--r-card); background: var(--surface); }
  .tile:hover:not(:disabled) { border-color: var(--crimson); }
  .tile:disabled { opacity: .5; cursor: default; }
  .tile b { font-weight: 600; margin-top: 6px; }
  .ic { width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; background: var(--sky); color: var(--on-sky); }
  @media (max-width: 700px) { .grid { grid-template-columns: repeat(2, 1fr); } }
</style>
