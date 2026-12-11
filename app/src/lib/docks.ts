// Studio panel layout: four columns, each holding a stack of panels the operator can drag around.
export const DOCKS = ['service', 'slides', 'scenes', 'audio', 'sources'] as const;
export type DockId = typeof DOCKS[number];
export const DOCK_NAMES: Record<DockId, string> = { service: 'Service', slides: 'Slides', scenes: 'Scenes', audio: 'Audio mixer', sources: 'Sources & overlays' };
export const DEFAULT_LAYOUT: DockId[][] = [['service'], ['slides'], ['scenes'], ['audio', 'sources']];
export const freshLayout = (): DockId[][] => DEFAULT_LAYOUT.map(c => [...c]);

/** A saved layout is used only if it has four columns holding every panel exactly once. */
export function validLayout(l: unknown): l is DockId[][] {
  if (!Array.isArray(l) || l.length !== DEFAULT_LAYOUT.length || !l.every(Array.isArray)) return false;
  const all = (l as unknown[][]).flat();
  return all.length === DOCKS.length && DOCKS.every(d => all.includes(d));
}

/** The layout with `id` moved into column `col`, before `before` (or at the end of the column). */
export function moveDock(l: DockId[][], id: DockId, col: number, before: DockId | null): DockId[][] {
  const out = l.map(c => c.filter(d => d !== id));
  const c = out[Math.max(0, Math.min(out.length - 1, col))];
  const i = before ? c.indexOf(before) : -1;
  c.splice(i < 0 ? c.length : i, 0, id);
  return out;
}
