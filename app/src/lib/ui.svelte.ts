// Toasts and confirmation dialogs (replace the browser's alert/confirm with on-brand ones).
import { uid, type Song } from './types';

/** Which tab the Backgrounds page opens on. */
export const view = $state({ bgTab: 'themes' as 'themes' | 'lower' | 'ticker' });

/** Which dialog is open (one at a time). */
export type DialogKind = 'add' | 'song' | 'notice' | 'import' | 'backup' | 'hymnPicker' | 'bible' | 'newService' | 'firstRun' | 'goLive';
export const dialog = $state({ kind: null as DialogKind | null, song: null as Song | null });
export const openDialog = (kind: DialogKind, song: Song | null = null) => { dialog.kind = kind; dialog.song = song; };
export const closeDialog = () => { dialog.kind = null; dialog.song = null; };

export interface Toast { id: string; kind: 'ok' | 'warn' | 'err'; title: string; detail?: string; action?: { label: string; run: () => void } }
export const toasts = $state([] as Toast[]);

export function toast(kind: Toast['kind'], title: string, detail?: string, action?: Toast['action']) {
  const t = { id: uid(), kind, title, detail, action };
  toasts.push(t);
  if (kind !== 'err') setTimeout(() => dismiss(t.id), 5000); // errors stay until dismissed
}
export function dismiss(id: string) { const i = toasts.findIndex(t => t.id === id); if (i >= 0) toasts.splice(i, 1); }

export interface Ask { title: string; body: string; confirm: string; cancel?: string; danger?: boolean }
export const confirmState = $state({ open: false, ask: null as Ask | null });
let resolver: ((ok: boolean) => void) | null = null;

/** Resolves true when the user confirms. Cancel is the default (Esc / clicking outside). */
export function ask(a: Ask): Promise<boolean> {
  resolver?.(false);
  confirmState.ask = a; confirmState.open = true;
  return new Promise(r => { resolver = r; });
}
export function answer(ok: boolean) { confirmState.open = false; resolver?.(ok); resolver = null; }
