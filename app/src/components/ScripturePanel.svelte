<script lang="ts">
  import { onMount } from 'svelte';
  import { BookOpen, ListPlus, Play } from '@lucide/svelte';
  import { app, ensureBible, addItem, cue, take } from '../lib/state.svelte';
  import { bible, parseRef, passage, formatVerses, searchBible, BOOKS, type Ref } from '../lib/scripture';

  let q = $state('');
  let perSlide = $state(1);
  let input: HTMLInputElement | undefined = $state();

  onMount(() => { ensureBible(); input?.focus(); });

  const b = $derived(app.bibleReady ? bible() : null);
  const ref = $derived(parseRef(q));
  const verses = $derived(b && ref ? passage(b, ref) : []);
  const hits = $derived(b && !ref && q.trim().length >= 3 ? searchBible(b, q, 50) : []);

  async function add(show: boolean) {
    if (!ref || !verses.length) return;
    const r: Ref = { ...ref };
    const item = await addItem({ kind: 'scripture', ...r, perSlide });
    if (show) { cue(item.id, 0); take(); }
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Enter') { e.preventDefault(); add(e.shiftKey); }
  }
</script>

<div class="wrap">
  <div class="bar">
    <label class="search grow"><BookOpen class="icon" />
      <input bind:this={input} class="field" list="bc-books" placeholder="jn 3:16 · ps 23 · or words" bind:value={q} onkeydown={onKey} aria-label="Bible reference or words" />
    </label>
    <datalist id="bc-books">{#each BOOKS as name (name)}<option value={name}></option>{/each}</datalist>
  </div>

  {#if app.bibleError}
    <p class="msg warn">Could not load the Bible: {app.bibleError}</p>
  {:else if !b}
    <p class="msg muted">Loading King James Version…</p>
  {:else if ref && verses.length}
    <div class="bar opts">
      <b class="grow">{formatVerses(ref.book, verses)}</b>
      <label class="caption muted">Verses per slide
        <select class="field mini" bind:value={perSlide}><option value={1}>1</option><option value={2}>2</option><option value={3}>3</option></select>
      </label>
    </div>
    <div class="bar">
      <button class="btn primary grow" onclick={() => add(false)}><ListPlus class="icon" /> Add to service</button>
      <button class="btn grow" onclick={() => add(true)} title="Shift+Enter"><Play class="icon" /> Show now</button>
    </div>
    <ol class="verses">
      {#each verses as v (v.chapter * 1000 + v.verse)}
        <li><sup>{v.chapter !== verses[0].chapter || verses[0].chapter !== verses[verses.length - 1].chapter ? `${v.chapter}:` : ''}{v.verse}</sup> {v.text}</li>
      {/each}
    </ol>
  {:else if ref}
    <p class="msg muted">{BOOKS[ref.book]} {ref.chapter}{ref.verse ? ':' + ref.verse : ''} isn't in the Bible. Check the chapter and verse.</p>
  {:else if hits.length}
    <p class="caption muted count">{hits.length === 50 ? 'First 50 verses' : `${hits.length} verse${hits.length === 1 ? '' : 's'}`} containing “{q.trim()}”</p>
    <ul class="hits">
      {#each hits as h (h.book * 1e6 + h.verse.chapter * 1000 + h.verse.verse)}
        <li><button onclick={() => { q = `${BOOKS[h.book]} ${h.verse.chapter}:${h.verse.verse}`; input?.focus(); }}>
          <b>{BOOKS[h.book]} {h.verse.chapter}:{h.verse.verse}</b> <span class="muted">{h.verse.text}</span>
        </button></li>
      {/each}
    </ul>
  {:else}
    <div class="msg muted">
      <p>Type a reference and press <kbd>Enter</kbd> to add it, or <kbd>Shift</kbd>+<kbd>Enter</kbd> to show it straight away.</p>
      <p class="caption">Examples: <code>jn 3:16</code> · <code>john 3 16-18</code> · <code>ps 23</code> · <code>1 cor 13:4-7</code> · <code>rom 8:28-9:1</code>. Or type words to search, like <code>love one another</code>.</p>
      <p class="caption">King James Version (public domain), works offline.</p>
    </div>
  {/if}
</div>

<style>
  .wrap { display: flex; flex-direction: column; min-height: 0; flex: 1; }
  .bar { display: flex; gap: var(--s2); padding: var(--s2) var(--s3) 0; align-items: center; }
  .opts b { font-size: var(--fs-body); }
  .search { position: relative; display: block; }
  .search :global(.icon) { position: absolute; left: 8px; top: 7px; color: var(--text-dim); }
  .search input { padding-left: 32px; }
  .mini { width: 56px; height: 28px; margin-left: var(--s1); }
  .msg { padding: var(--s4); margin: 0; }
  .msg p { margin: 0 0 var(--s2); }
  .warn { color: var(--warning); }
  .count { margin: var(--s2) var(--s3) 0; }
  .verses, .hits { list-style: none; margin: var(--s2) 0 0; padding: 0 var(--s3) var(--s3); overflow: auto; flex: 1; }
  .verses li { padding: var(--s1) 0; line-height: 1.5; }
  sup { color: var(--primary-text); font-weight: 700; margin-right: 2px; }
  .hits button { display: block; width: 100%; text-align: left; background: none; border: 0; padding: var(--s2); border-radius: 6px; cursor: pointer; line-height: 1.4; }
  .hits button:hover { background: var(--surface-2); }
  .hits b { color: var(--primary-text); margin-right: 4px; }
  code, kbd { font-family: inherit; background: var(--surface-2); border: 1px solid var(--border); padding: 0 4px; border-radius: 4px; }
</style>
