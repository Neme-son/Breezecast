<script lang="ts">
  import { onMount } from 'svelte';
  import { BookOpen, ListPlus, Play } from '@lucide/svelte';
  import { app, ensureBible, addItem, cue, take } from '../lib/state.svelte';
  import { bible, parseRef, passage, formatVerses, searchBible, BOOKS, type Ref, type Verse } from '../lib/scripture';

  let q = $state('');
  let perSlide = $state(1);
  let input: HTMLInputElement | undefined = $state();

  onMount(() => { ensureBible(); input?.focus(); });

  const b = $derived(app.bibleReady ? bible() : null);
  const ref = $derived(parseRef(q));
  const typed = $derived(b && ref ? passage(b, ref) : []);
  // Whole chapter(s) around the typed reference, so a range can be picked by clicking.
  const shown = $derived(b && ref && typed.length ? passage(b, { book: ref.book, chapter: ref.chapter, endChapter: typed[typed.length - 1].chapter }) : []);
  const idx = (v: Verse) => shown.findIndex(x => x.chapter === v.chapter && x.verse === v.verse);
  let sel = $state<{ a: number; z: number } | null>(null); // picked by clicking; null = what was typed
  const range = $derived(sel ?? (typed.length ? { a: idx(typed[0]), z: idx(typed[typed.length - 1]) } : { a: 0, z: -1 }));
  const lo = $derived(Math.min(range.a, range.z)), hi = $derived(Math.max(range.a, range.z));
  const verses = $derived(shown.slice(lo, hi + 1));
  const label = (v: Verse) => `${shown[0] && shown[0].chapter !== shown[shown.length - 1].chapter ? v.chapter + ':' : ''}${v.verse}`;

  function pick(i: number, e: MouseEvent) { sel = e.shiftKey ? { a: range.a, z: i } : { a: i, z: i }; }
  let list: HTMLOListElement | undefined = $state();
  $effect(() => { void typed; list?.querySelector('li.sel')?.scrollIntoView({ block: 'nearest' }); });
  const hits = $derived(b && !ref && q.trim().length >= 3 ? searchBible(b, q, 50) : []);

  async function add(show: boolean) {
    if (!ref || !verses.length) return;
    const f = verses[0], l = verses[verses.length - 1];
    const r: Ref = { book: ref.book, chapter: f.chapter, verse: f.verse, endChapter: l.chapter, endVerse: l.verse };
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
      <input bind:this={input} class="field" list="bc-books" placeholder="jn 3:16 · ps 23 · or words" bind:value={q} oninput={() => (sel = null)} onkeydown={onKey} aria-label="Bible reference or words" />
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
    <div class="bar range">
      <label class="caption muted">From <select class="field mini2" value={lo} onchange={(e) => (sel = { a: +(e.currentTarget as HTMLSelectElement).value, z: hi })} aria-label="First verse">
        {#each shown as v, i (i)}<option value={i} disabled={i > hi}>{label(v)}</option>{/each}</select></label>
      <label class="caption muted">to <select class="field mini2" value={hi} onchange={(e) => (sel = { a: lo, z: +(e.currentTarget as HTMLSelectElement).value })} aria-label="Last verse">
        {#each shown as v, i (i)}<option value={i} disabled={i < lo}>{label(v)}</option>{/each}</select></label>
      <button class="btn ghost sm" onclick={() => (sel = { a: 0, z: shown.length - 1 })}>Whole chapter</button>
      <span class="caption muted grow hint">Click a verse · Shift+click to pick a range</span>
    </div>
    <div class="bar">
      <button class="btn primary grow" onclick={() => add(false)}><ListPlus class="icon" /> Add to service</button>
      <button class="btn grow" onclick={() => add(true)} title="Shift+Enter"><Play class="icon" /> Show now</button>
    </div>
    <ol class="verses" bind:this={list} aria-label="Verses; click to pick, Shift+click to pick a range">
      {#each shown as v, i (v.chapter * 1000 + v.verse)}
        <li class:sel={i >= lo && i <= hi}><button onclick={(e) => pick(i, e)} ondblclick={() => add(false)} title="Double-click to add to the service" aria-pressed={i >= lo && i <= hi}><sup>{label(v)}</sup> {v.text}</button></li>
      {/each}
    </ol>
  {:else if ref}
    <p class="msg muted">{BOOKS[ref.book]} {ref.chapter}{ref.verse ? ':' + ref.verse : ''} isn't in the Bible. Check the chapter and verse.</p>
  {:else if hits.length}
    <p class="caption muted count">{hits.length === 50 ? 'First 50 verses' : `${hits.length} verse${hits.length === 1 ? '' : 's'}`} containing “{q.trim()}”</p>
    <ul class="hits">
      {#each hits as h (h.book * 1e6 + h.verse.chapter * 1000 + h.verse.verse)}
        <li><button onclick={() => { sel = null; q = `${BOOKS[h.book]} ${h.verse.chapter}:${h.verse.verse}`; input?.focus(); }}>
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
  .verses li button { display: block; width: 100%; text-align: left; border: 0; background: none; padding: 6px 10px; border-radius: 6px; line-height: 1.5; cursor: pointer; user-select: none; }
  .verses li button:hover { background: var(--surface-2); }
  .verses li.sel button { background: var(--sky); color: var(--on-sky); }
  .verses li.sel + li.sel button { border-top-left-radius: 0; border-top-right-radius: 0; }
  .range { flex-wrap: wrap; }
  .range label { display: inline-flex; align-items: center; gap: 6px; }
  .mini2 { width: 72px; height: 28px; font-size: 12px; }
  .hint { text-align: right; }
  sup { color: var(--primary-text); font-weight: 700; margin-right: 2px; }
  .hits button { display: block; width: 100%; text-align: left; background: none; border: 0; padding: var(--s2); border-radius: 6px; cursor: pointer; line-height: 1.4; }
  .hits button:hover { background: var(--surface-2); }
  .hits b { color: var(--primary-text); margin-right: 4px; }
  code, kbd { font-family: inherit; background: var(--surface-2); border: 1px solid var(--border); padding: 0 4px; border-radius: 4px; }
</style>
