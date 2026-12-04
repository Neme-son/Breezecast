<script lang="ts">
  import { untrack } from 'svelte';
  import Modal from './Modal.svelte';
  import { saveSong, addItem } from '../lib/state.svelte';
  import { slidesToText, textToSlides } from '../lib/slides';
  import { uid, type Song } from '../lib/types';

  // Edits a library song, or (notice = true) creates a text notice straight into the service.
  let { song = null, notice = false, onclose }: { song?: Song | null; notice?: boolean; onclose: () => void } = $props();
  const init = untrack(() => song); // the dialog is re-created for each song, so the initial value is all we need

  let title = $state(init?.title ?? '');
  let book = $state(init?.book ?? '');
  let number = $state(init?.number?.toString() ?? '');
  let author = $state(init?.author ?? '');
  let copyright = $state(init?.copyright ?? '');
  let text = $state(init ? slidesToText(init.slides) : '');
  let addToService = $state(!init);
  const count = $derived(textToSlides(text).length);

  async function save(e: SubmitEvent) {
    e.preventDefault();
    if (notice) {
      await addItem({ kind: 'text', title: title.trim(), text: text.trim() });
    } else {
      const s: Song = {
        id: song?.id ?? uid(), title: title.trim(), book: book.trim().toUpperCase() || undefined,
        number: number.trim() ? Number(number) : undefined, author: author.trim() || undefined,
        copyright: copyright.trim() || undefined, slides: textToSlides(text), updated: Date.now(),
      };
      await saveSong(s);
      if (addToService) await addItem({ kind: 'song', songId: s.id });
    }
    onclose();
  }
</script>

<Modal {onclose}>
  <form onsubmit={save}>
    <h2>{notice ? 'Custom text' : song ? 'Edit hymn / song' : 'New hymn / song'}</h2>
    <div class="row">
      <label class="lbl grow">Title <input class="field" bind:value={title} required maxlength="200" placeholder={notice ? 'e.g. Sermon points' : 'e.g. Great Is Thy Faithfulness'} /></label>
      {#if !notice}
        <label class="lbl small">Book <input class="field" bind:value={book} maxlength="10" placeholder="SDAH" /></label>
        <label class="lbl small">Number <input class="field" bind:value={number} inputmode="numeric" pattern="\d*" maxlength="5" /></label>
      {/if}
    </div>
    <label class="lbl">{notice ? 'Text' : 'Lyrics'}
      <textarea class="field" rows="14" bind:value={text} required placeholder={'[Verse 1]\nFirst line\nSecond line\n\n[Chorus]\nChorus line'}></textarea>
      <span class="hint">Leave a blank line between slides. Optional first line like <code>[Chorus]</code> names the slide. · {count} slide{count === 1 ? '' : 's'}</span>
    </label>
    {#if !notice}
      <div class="row">
        <label class="lbl grow">Author <input class="field" bind:value={author} maxlength="200" /></label>
        <label class="lbl grow">Copyright / CCLI <input class="field" bind:value={copyright} maxlength="200" /></label>
      </div>
      {#if !song}<label class="check"><input type="checkbox" bind:checked={addToService} /> Add to the service now</label>{/if}
    {/if}
    <div class="row end">
      <button type="button" class="btn" onclick={onclose}>Cancel</button>
      <button class="btn primary" disabled={!count}>Save</button>
    </div>
  </form>
</Modal>

<style>
  .small { width: 96px; }
  .hint { font-weight: 400; }
  code { background: var(--surface-2); padding: 0 4px; border-radius: 4px; }
  .check { display: flex; gap: var(--s2); align-items: center; }
</style>
