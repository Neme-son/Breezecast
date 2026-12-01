<script lang="ts">
  import { Plus, List, LayoutGrid, Printer, Play, Trash2, GripVertical, ListMusic, BookOpen, Megaphone, Image, Film } from '@lucide/svelte';
  import { app, activeService, orderedItems, itemInfo, itemTimes, itemLength, fmtLength, openService, updateService, deleteService, updateItem, removeItem, moveItem } from '../lib/state.svelte';
  import { openDialog, ask } from '../lib/ui.svelte';
  import { SEGMENTS, type ScheduleItem } from '../lib/types';

  let mode = $state<'list' | 'blocks'>('list');
  let drag = '';
  const svc = $derived(activeService());
  const items = $derived(orderedItems(svc));
  const times = $derived(itemTimes(svc));
  const total = $derived(items.reduce((n, i) => n + itemLength(i), 0));
  const bySeg = (seg: string) => items.filter(i => (i.segment ?? 'Worship') === seg);
  const icons = { song: ListMusic, scripture: BookOpen, text: Megaphone, image: Image, video: Film };
  const nice = (d: string) => new Date(d + 'T00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

  const edit = (it: ScheduleItem, f: Partial<ScheduleItem>) => updateItem({ ...$state.snapshot(it), ...f });
  function setLen(it: ScheduleItem, v: string) { const [m, s] = v.split(':').map(Number); if (!isNaN(m)) edit(it, { length: Math.max(0, m * 60 + (s || 0)) }); }
  function drop(seg: string, before: string | null) { if (drag) moveItem(drag, seg, before); drag = ''; }
  async function del() { if (await ask({ title: `Delete “${svc.name}”?`, body: 'The running order is removed. Hymns, media and backgrounds stay in your library.', confirm: 'Delete service', danger: true })) deleteService(svc.id); }
  const studio = () => { app.selectedId = items[0]?.id ?? null; app.page = 'studio'; };
</script>

<div class="page">
  <header class="ph">
    <div><span class="eyebrow marked">Service planner</span><h1 class="h-l">Plan the <span class="accent">service</span></h1></div>
    <button class="btn primary" onclick={() => openDialog('newService')}><Plus class="icon" /> New service</button>
  </header>

  <div class="body">
    <aside class="card services">
      <div class="card-head"><span class="title">Services</span><span class="caption muted">{app.services.length}</span></div>
      <ul class="scroll">
        {#each [...app.services].sort((a, b) => b.date.localeCompare(a.date)) as s (s.id)}
          <li><button class:sel={s.id === svc.id} onclick={() => openService(s.id)}>
            <span class="grow"><b>{s.name}</b><span class="caption muted">{nice(s.date)} · {s.time} · {s.items.length} items</span></span>
            <span class="chip {s.status === 'ready' ? 'sky' : ''}">{s.status === 'ready' ? 'Ready' : 'Draft'}</span>
          </button></li>
        {/each}
      </ul>
    </aside>

    <section class="card sheet">
      <div class="sh">
        <input class="title-in h-m" value={svc.name} aria-label="Service name" onchange={(e) => updateService(svc.id, { name: (e.currentTarget as HTMLInputElement).value.trim() || 'Service' })} />
        <input class="field sm" type="date" value={svc.date} aria-label="Date" onchange={(e) => updateService(svc.id, { date: (e.currentTarget as HTMLInputElement).value })} />
        <input class="field sm" type="time" value={svc.time} aria-label="Start time" onchange={(e) => updateService(svc.id, { time: (e.currentTarget as HTMLInputElement).value })} />
        <span class="chip tabnum">{fmtLength(total)} total</span>
        <span class="grow"></span>
        <div class="seg" role="group" aria-label="View">
          <button class:on={mode === 'list'} onclick={() => (mode = 'list')}><List class="icon" /> List</button>
          <button class:on={mode === 'blocks'} onclick={() => (mode = 'blocks')}><LayoutGrid class="icon" /> Blocks</button>
        </div>
      </div>
      <div class="sh">
        <label class="caption muted st"><input type="checkbox" class="switch" checked={svc.status === 'ready'} onchange={(e) => updateService(svc.id, { status: (e.currentTarget as HTMLInputElement).checked ? 'ready' : 'draft' })} /> Ready</label>
        <span class="grow"></span>
        <button class="btn ghost sm" onclick={del} disabled={app.services.length <= 1}><Trash2 class="icon" /> Delete</button>
        <button class="btn sm" onclick={() => window.print()}><Printer class="icon" /> Print</button>
        <button class="btn sm" onclick={() => openDialog('add')}><Plus class="icon" /> Add item</button>
        <button class="btn accent sm" onclick={studio}><Play class="icon" /> Open in Studio</button>
      </div>

      <div class="scroll content">
        {#if mode === 'list'}
          <table>
            <thead><tr><th class="w-t">Time</th><th>Item</th><th class="w-l">Lead</th><th>Notes</th><th class="w-n">Length</th><th class="w-x"></th></tr></thead>
            {#each SEGMENTS as seg (seg)}
              <tbody ondragover={(e) => e.preventDefault()} ondrop={() => drop(seg, null)}>
                <tr class="segrow"><td colspan="6"><span class="eyebrow marked">{seg}</span></td></tr>
                {#each bySeg(seg) as it (it.id)}
                  {@const info = itemInfo(it)}
                  {@const Icon = icons[info.kind as keyof typeof icons] ?? ListMusic}
                  <tr draggable="true" ondragstart={() => (drag = it.id)} ondrop={(e) => { e.stopPropagation(); drop(seg, it.id); }}>
                    <td class="tabnum muted"><GripVertical class="icon grip" /> {times.get(it.id)}</td>
                    <td><span class="it"><span class="ic"><Icon class="icon" /></span><b>{info.title}</b></span></td>
                    <td><input class="cell" value={it.lead ?? ''} placeholder="Who" aria-label="Lead" onchange={(e) => edit(it, { lead: (e.currentTarget as HTMLInputElement).value })} /></td>
                    <td><input class="cell" value={it.notes ?? ''} placeholder="Notes" aria-label="Notes" onchange={(e) => edit(it, { notes: (e.currentTarget as HTMLInputElement).value })} /></td>
                    <td><input class="cell tabnum" value={fmtLength(itemLength(it))} aria-label="Length (m:ss)" onchange={(e) => setLen(it, (e.currentTarget as HTMLInputElement).value)} /></td>
                    <td><button class="btn ghost icon-only sm" aria-label="Remove {info.title}" onclick={() => removeItem(it.id)}><Trash2 class="icon" /></button></td>
                  </tr>
                {:else}<tr><td colspan="6" class="caption muted drop">Drag items here</td></tr>{/each}
              </tbody>
            {/each}
          </table>
        {:else}
          <div class="blocks">
            {#each SEGMENTS as seg (seg)}
              <div class="col" role="list" aria-label={seg} ondragover={(e) => e.preventDefault()} ondrop={() => drop(seg, null)}>
                <span class="eyebrow marked">{seg} <span class="caption muted">{fmtLength(bySeg(seg).reduce((n, i) => n + itemLength(i), 0))}</span></span>
                {#each bySeg(seg) as it (it.id)}
                  {@const info = itemInfo(it)}
                  {@const Icon = icons[info.kind as keyof typeof icons] ?? ListMusic}
                  <div class="blk" role="listitem" draggable="true" ondragstart={() => (drag = it.id)} ondrop={(e) => { e.stopPropagation(); drop(seg, it.id); }}>
                    <span class="row"><span class="ic"><Icon class="icon" /></span><span class="caption muted tabnum grow">{times.get(it.id)} · {fmtLength(itemLength(it))}</span></span>
                    <b>{info.title}</b>
                    {#if it.lead}<span class="caption muted">{it.lead}</span>{/if}
                    {#if it.notes}<span class="caption note">{it.notes}</span>{/if}
                  </div>
                {:else}<p class="caption muted drop">Drag items here</p>{/each}
              </div>
            {/each}
          </div>
        {/if}
      </div>
    </section>
  </div>
</div>

<style>
  .page { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 16px; padding: 20px 24px; }
  .ph { display: flex; align-items: flex-end; gap: 12px; }
  .ph > div { flex: 1; display: grid; gap: 4px; }
  .body { flex: 1; min-height: 0; display: grid; grid-template-columns: 280px 1fr; gap: 16px; }
  .services ul { list-style: none; margin: 0; padding: 0 8px 8px; display: grid; gap: 2px; align-content: start; }
  .services button { width: 100%; display: flex; gap: 8px; align-items: center; padding: 10px; border: 0; background: none; border-radius: var(--r-control); cursor: pointer; text-align: left; }
  .services button span.grow { display: grid; gap: 2px; }
  .services button:hover { background: var(--surface-2); }
  .services button.sel { background: var(--sky); color: var(--on-sky); }
  .services button.sel .muted { color: inherit; opacity: .8; }
  .sheet { min-height: 0; }
  .sh { display: flex; align-items: center; gap: 8px; padding: 12px 16px 0; flex-wrap: wrap; }
  .title-in { border: 0; background: none; padding: 0; min-width: 180px; flex: 0 1 280px; }
  .title-in:hover, .title-in:focus { background: var(--surface-2); border-radius: 6px; }
  .field.sm { height: 30px; width: auto; font-size: 12px; }
  .st { display: inline-flex; align-items: center; gap: 8px; }
  .content { flex: 1; padding: 12px 16px 16px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 11px; font-weight: 600; letter-spacing: .5px; text-transform: uppercase; color: var(--text-dim); padding: 6px 8px; border-bottom: 1px solid var(--border); }
  td { padding: 4px 8px; border-bottom: 1px solid var(--border); vertical-align: middle; }
  .segrow td { padding: 14px 8px 6px; border-bottom: 0; }
  .w-t { width: 80px; } .w-l { width: 160px; } .w-n { width: 80px; } .w-x { width: 40px; }
  tr[draggable] { cursor: grab; }
  tr[draggable]:hover { background: var(--surface-2); }
  :global(.grip) { color: var(--text-dim); vertical-align: -3px; }
  .it { display: flex; align-items: center; gap: 10px; }
  .it b { font-weight: 500; }
  .ic { width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center; background: var(--sky); color: var(--on-sky); flex: none; }
  .cell { width: 100%; height: 30px; border: 1px solid transparent; background: none; border-radius: 6px; padding: 0 8px; }
  .cell:hover, .cell:focus { border-color: var(--border); background: var(--surface); }
  .drop { padding: 10px 8px; text-align: center; }
  .blocks { display: grid; grid-template-columns: repeat(5, minmax(140px, 1fr)); gap: 12px; align-items: start; }
  .col { display: grid; gap: 8px; padding: 12px; border-radius: var(--r-card); background: var(--surface-2); min-height: 120px; align-content: start; }
  .blk { display: grid; gap: 6px; padding: 12px; border-radius: var(--r-control); background: var(--surface); border: 1px solid var(--border); cursor: grab; }
  .blk b { font-weight: 500; font-size: 13px; }
  .note { background: var(--butter); color: var(--on-butter); padding: 4px 8px; border-radius: 6px; }
  @media print { .ph, .services, .sh .seg, .sh .btn, .w-x, td:last-child { display: none !important; } .body { display: block; } }
</style>
