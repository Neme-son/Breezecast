<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  let { onclose, wide = false, children }: { onclose: () => void; wide?: boolean; children: Snippet } = $props();
  let d: HTMLDialogElement;
  onMount(() => d.showModal());
</script>

<dialog bind:this={d} class:wide onclose={onclose} onclick={(e) => { if (e.target === d) d.close(); }}>
  {@render children()}
</dialog>

<style>
  dialog.wide { width: min(980px, 96vw); }
</style>
