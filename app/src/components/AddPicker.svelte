<script lang="ts">
  import { Music, Megaphone, Image, Camera, MonitorUp, Upload, BookOpen, Timer } from '@lucide/svelte';
  import Modal from './Modal.svelte';
  import { addMedia, addItem } from '../lib/state.svelte';
  import { connectCameras, addScreen } from '../lib/inputs';

  let { onclose, onSong, onScripture, onNotice, onImport }:
    { onclose: () => void; onSong: () => void; onScripture: () => void; onNotice: () => void; onImport: () => void } = $props();
  let fileIn: HTMLInputElement;

  async function media(files: FileList) {
    for (const m of await addMedia(files)) await addItem({ kind: 'media', mediaId: m.id });
    onclose();
  }

  const tiles = [
    { icon: Music, name: 'Hymn / Song', hint: 'Pick from your library', run: () => onSong() },
    { icon: BookOpen, name: 'Scripture', hint: 'KJV · type jn 3:16', run: () => onScripture() },
    { icon: Megaphone, name: 'Text / Notice', hint: 'Announcements, sermon points', run: () => onNotice() },
    { icon: Image, name: 'Image / Video', hint: 'Adds to the service', run: () => fileIn.click() },
    { icon: Camera, name: 'Camera', hint: 'USB, capture card, phone app', run: async () => { try { await connectCameras(); } catch {} onclose(); } },
    { icon: MonitorUp, name: 'Screen', hint: 'Share a window or screen', run: async () => { try { await addScreen(); } catch {} onclose(); } },
    { icon: Upload, name: 'Import hymns', hint: '.ews hymn files', run: () => onImport() },
    { icon: Timer, name: 'Countdown', hint: 'Coming later', soon: true, run: () => {} },
  ];
</script>

<Modal {onclose}>
  <div class="body">
    <h2>Add to the service</h2>
    <div class="grid">
      {#each tiles as t (t.name)}
        <button class="tile" disabled={t.soon} onclick={t.run}>
          <t.icon class="big" />
          <b>{t.name}</b>
          <span class="caption muted">{t.hint}</span>
        </button>
      {/each}
    </div>
    <input bind:this={fileIn} type="file" accept="image/*,video/mp4,video/webm" multiple hidden onchange={(e) => media((e.currentTarget as HTMLInputElement).files!)} />
  </div>
</Modal>

<style>
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--s3); }
  .tile {
    display: grid; justify-items: center; gap: var(--s1); padding: var(--s4) var(--s2); text-align: center; cursor: pointer;
    border: 1px solid var(--border); border-radius: 10px; background: var(--surface-2);
  }
  .tile:hover:not(:disabled) { border-color: var(--primary); background: var(--primary-tint); }
  .tile:disabled { opacity: .5; cursor: default; }
  .tile :global(.big) { width: 28px; height: 28px; color: var(--primary-text); }
  @media (max-width: 700px) { .grid { grid-template-columns: repeat(2, 1fr); } }
</style>
