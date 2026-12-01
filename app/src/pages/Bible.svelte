<script lang="ts">
  import ScripturePanel from '../components/ScripturePanel.svelte';
</script>

<div class="page">
  <header><span class="eyebrow marked">King James Version</span><h1 class="h-l">The <span class="accent">Bible</span></h1>
    <p class="caption muted">Type a reference like <b>jn 3:16</b> or <b>ps 23:1-6</b>, or search words. Enter adds it to the service; Shift+Enter also shows it Live.</p></header>
  <section class="card"><ScripturePanel /></section>
</div>

<style>
  .page { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 16px; padding: 20px 24px; }
  header { display: grid; gap: 4px; }
  .card { flex: 1; padding: 8px; }
</style>
