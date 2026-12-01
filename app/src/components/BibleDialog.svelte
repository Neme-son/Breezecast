<script lang="ts">
  import { X } from '@lucide/svelte';
  import Modal from './Modal.svelte';
  import ScripturePanel from './ScripturePanel.svelte';
  let { onclose }: { onclose: () => void } = $props();
</script>

<Modal {onclose} wide>
  <div class="dlg">
    <div class="dlg-head">
      <div><span class="eyebrow marked">King James Version</span><h2 class="h-l">Add <span class="accent">scripture</span></h2></div>
      <button class="btn ghost icon-only" aria-label="Close" onclick={onclose}><X class="icon" /></button>
    </div>
    <div class="panel"><ScripturePanel /></div>
  </div>
</Modal>

<style>.panel { height: 56vh; display: flex; flex-direction: column; min-height: 0; }</style>
