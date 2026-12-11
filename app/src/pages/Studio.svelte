<script lang="ts">
  import { GripVertical } from '@lucide/svelte';
  import StudioHeader from '../components/studio/StudioHeader.svelte';
  import MonitorRow from '../components/studio/MonitorRow.svelte';
  import ServiceCard from '../components/studio/ServiceCard.svelte';
  import SlidesCard from '../components/studio/SlidesCard.svelte';
  import ScenesCard from '../components/studio/ScenesCard.svelte';
  import SourcesCard from '../components/studio/SourcesCard.svelte';
  import AudioCard from '../components/studio/AudioCard.svelte';
  import StatusBar from '../components/studio/StatusBar.svelte';
  import { app } from '../lib/state.svelte';
  import { DOCK_NAMES, moveDock, type DockId } from '../lib/docks';

  const CARDS = { service: ServiceCard, slides: SlidesCard, scenes: ScenesCard, sources: SourcesCard, audio: AudioCard };
  let dragging = $state<DockId | null>(null);
  let over = $state(''); // "column:panel" being hovered, for the drop highlight

  const move = (id: DockId, col: number, before: DockId | null) => { app.dockLayout = moveDock($state.snapshot(app.dockLayout), id, col, before); };
  function drop(e: DragEvent, col: number, before: DockId | null) {
    if (!dragging) return; // a hymn or service item being dragged, not a panel
    e.preventDefault(); e.stopPropagation();
    move(dragging, col, before);
    dragging = null; over = '';
  }
  function hover(e: DragEvent, key: string) { if (dragging) { e.preventDefault(); e.stopPropagation(); over = key; } }
  function start(e: DragEvent, id: DockId) {
    dragging = id;
    e.dataTransfer?.setData('text/plain', DOCK_NAMES[id]);
    const card = (e.currentTarget as HTMLElement).closest('.dock');
    if (card) e.dataTransfer?.setDragImage(card, 20, 18);
  }
  // Keyboard: arrows move the focused panel to the next column, or up / down in its column.
  function key(e: KeyboardEvent, id: DockId, ci: number, i: number) {
    const col = app.dockLayout[ci];
    if (e.key === 'ArrowLeft' && ci > 0) move(id, ci - 1, null);
    else if (e.key === 'ArrowRight' && ci < app.dockLayout.length - 1) move(id, ci + 1, null);
    else if (e.key === 'ArrowUp' && i > 0) move(id, ci, col[i - 1]);
    else if (e.key === 'ArrowDown' && i < col.length - 1) move(id, ci, col[i + 2] ?? null);
    else return;
    e.preventDefault();
  }
  // The column holding Slides takes the spare width; empty columns only open up while a panel is dragged.
  const cols = $derived(app.dockLayout.map(c => !c.length ? (dragging ? '90px' : '0px') : c.includes('slides') ? 'minmax(360px, 1fr)' : 'minmax(230px, 290px)').join(' '));

  // Drag the bar under the monitors to make them bigger or smaller.
  function resize(e: PointerEvent) {
    const y0 = e.clientY, s0 = app.monitorSize, el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const onMove = (ev: PointerEvent) => { app.monitorSize = Math.round(Math.min(62, Math.max(16, s0 + ((ev.clientY - y0) / innerHeight) * 100))); };
    const onUp = () => { el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerup', onUp); };
    el.addEventListener('pointermove', onMove); el.addEventListener('pointerup', onUp);
  }
  function resizeKey(e: KeyboardEvent) {
    const d = e.key === 'ArrowDown' ? 2 : e.key === 'ArrowUp' ? -2 : 0;
    if (d) { e.preventDefault(); app.monitorSize = Math.min(62, Math.max(16, app.monitorSize + d)); }
  }
</script>

<div class="studio" style:--mon-h="{app.monitorSize}vh">
  <StudioHeader />
  <MonitorRow />
  <div class="sizer" role="slider" tabindex="0" aria-label="Monitor size" aria-orientation="vertical" aria-valuemin={16} aria-valuemax={62} aria-valuenow={app.monitorSize}
    title="Drag to make the Preview and Live monitors bigger or smaller" onpointerdown={resize} onkeydown={resizeKey}><span></span></div>
  <div class="docks" style:grid-template-columns={cols}>
    {#each app.dockLayout as col, ci (ci)}
      <div class="col" class:target={over === `${ci}:`} class:open={dragging && !col.length} role="list"
        ondragover={(e) => hover(e, `${ci}:`)} ondrop={(e) => drop(e, ci, null)}>
        {#each col as id, i (id)}
          {@const Card = CARDS[id]}
          <div class="dock" class:target={over === `${ci}:${id}`} class:moving={dragging === id} role="listitem"
            ondragover={(e) => hover(e, `${ci}:${id}`)} ondrop={(e) => drop(e, ci, id)}>
            <button class="grip" draggable="true" aria-label="Move {DOCK_NAMES[id]} (drag, or use the arrow keys)" title="Drag to move this panel"
              ondragstart={(e) => start(e, id)} ondragend={() => { dragging = null; over = ''; }} onkeydown={(e) => key(e, id, ci, i)}><GripVertical class="icon" /></button>
            <Card />
          </div>
        {/each}
      </div>
    {/each}
  </div>
  <StatusBar />
</div>

<style>
  /* Scrolls instead of crushing the panels when the window is short (small laptops, display scaling). */
  .studio { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; padding: 10px 14px 0; overflow-y: auto; }
  .sizer { height: 10px; margin: -6px 0 -4px; cursor: ns-resize; display: grid; place-items: center; flex: none; touch-action: none; }
  .sizer span { width: 56px; height: 4px; border-radius: 4px; background: var(--border); }
  .sizer:hover span, .sizer:focus-visible span { background: var(--crimson); }
  .docks { flex: 1; min-height: 360px; display: grid; gap: 10px; overflow-x: auto; }
  .col { display: flex; flex-direction: column; gap: 10px; min-height: 0; min-width: 0; border-radius: var(--r-card); }
  .col.open { outline: 2px dashed var(--border); }
  .col.target { outline: 2px dashed var(--crimson); }
  .dock { position: relative; flex: 1 1 0; min-height: 150px; display: flex; border-radius: var(--r-card); }
  .dock > :global(.card) { flex: 1; }
  .dock :global(.card-head) { padding-left: 30px; }
  .dock.target { box-shadow: 0 -4px 0 0 var(--crimson); }
  .dock.moving { opacity: .45; }
  .grip { position: absolute; top: 9px; left: 6px; z-index: 1; width: 22px; height: 22px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--text-dim); cursor: grab; }
  .grip:hover, .grip:focus-visible { background: var(--surface-2); color: var(--crimson-text); }
  .grip:active { cursor: grabbing; }
  .grip :global(.icon) { width: 15px; height: 15px; }
</style>
