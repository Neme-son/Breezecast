<script lang="ts">
  import { X } from '@lucide/svelte';
  import Modal from './Modal.svelte';
  import { app, createService, newService, DEFAULT_SERVICE_NAME } from '../lib/state.svelte';

  let { onclose }: { onclose: () => void } = $props();
  const d = newService();
  let name = $state(DEFAULT_SERVICE_NAME);
  let date = $state(d.date);
  let time = $state(d.time);
  let copy = $state('');

  async function save(e: SubmitEvent) {
    e.preventDefault();
    await createService(name.trim() || 'Service', date, time, app.services.find(s => s.id === copy));
    onclose();
  }
</script>

<Modal {onclose}>
  <form class="dlg" onsubmit={save}>
    <div class="dlg-head">
      <div><span class="eyebrow marked">Service planner</span><h2 class="h-l">New <span class="accent">service</span></h2></div>
      <button type="button" class="btn ghost icon-only" aria-label="Close" onclick={onclose}><X class="icon" /></button>
    </div>
    <label class="lbl">Service name <input class="field" bind:value={name} maxlength="80" required placeholder="e.g. Sabbath Worship, Vespers, Youth Program" /></label>
    <div class="row">
      <label class="lbl grow">Date <input class="field" type="date" bind:value={date} required /></label>
      <label class="lbl grow">Starts <input class="field" type="time" bind:value={time} required /></label>
    </div>
    <label class="lbl">Start from
      <select class="field" bind:value={copy}>
        <option value="">An empty service</option>
        {#each app.services as s (s.id)}<option value={s.id}>A copy of {s.name} · {s.date}</option>{/each}
      </select>
    </label>
    <div class="row end">
      <button type="button" class="btn" onclick={onclose}>Cancel</button>
      <button class="btn primary">Create service</button>
    </div>
  </form>
</Modal>
