<script lang="ts">
  import { Check, TriangleAlert, X } from '@lucide/svelte';
  import { toasts, dismiss, confirmState, answer } from '../lib/ui.svelte';

  let d: HTMLDialogElement | undefined = $state();
  $effect(() => { if (!d) return; if (confirmState.open && !d.open) d.showModal(); else if (!confirmState.open && d.open) d.close(); });
</script>

<div class="toasts" role="status" aria-live="polite">
  {#each toasts as t (t.id)}
    <div class="toast">
      <span class="ic {t.kind}">{#if t.kind === 'ok'}<Check class="icon" />{:else}<TriangleAlert class="icon" />{/if}</span>
      <div class="grow">
        <b>{t.title}</b>
        {#if t.detail}<p class="caption muted">{t.detail}</p>{/if}
        {#if t.action}<button class="link caption" onclick={() => { t.action!.run(); dismiss(t.id); }}>{t.action.label}</button>{/if}
      </div>
      <button class="btn ghost icon-only sm" aria-label="Dismiss" onclick={() => dismiss(t.id)}><X class="icon" /></button>
    </div>
  {/each}
</div>

<dialog bind:this={d} class="confirm" onclose={() => confirmState.open && answer(false)}>
  {#if confirmState.ask}
    {@const a = confirmState.ask}
    <div class="dlg">
      <span class="warn"><TriangleAlert class="icon md" /></span>
      <h2 class="h-m">{a.title}</h2>
      <p class="muted">{a.body}</p>
      <div class="row end">
        <button class="btn" autofocus onclick={() => answer(false)}>{a.cancel ?? 'Cancel'}</button>
        <button class="btn {a.danger ? 'danger' : 'primary'}" onclick={() => answer(true)}>{a.confirm}</button>
      </div>
    </div>
  {/if}
</dialog>

<style>
  .toasts { position: fixed; right: 20px; bottom: 44px; display: grid; gap: 10px; z-index: 50; width: 380px; }
  .toast { display: flex; gap: 12px; align-items: flex-start; padding: 14px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-card); box-shadow: var(--shadow-dialog); }
  .toast b { font-weight: 500; }
  .ic { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; flex: none; color: #fff; }
  .ic.ok { background: var(--preview); } .ic.err { background: var(--live); } .ic.warn { background: var(--butter); color: var(--on-butter); }
  .link { background: none; border: 0; padding: 0; color: var(--crimson-text); font-weight: 500; cursor: pointer; }
  .confirm { width: min(460px, 94vw); }
  .warn { width: 44px; height: 44px; border-radius: 50%; background: var(--butter); color: var(--on-butter); display: grid; place-items: center; }
</style>
