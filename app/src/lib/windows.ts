// Opens the projector and stage display windows, on the second screen when the browser allows.
import { app } from './state.svelte';
import { toast } from './ui.svelte';
import { invoke, isTauri } from '@tauri-apps/api/core';

type ScreenInfo = { isPrimary: boolean; availLeft: number; availTop: number; availWidth: number; availHeight: number; label?: string };
const wins: Record<string, Window | null> = {};

async function place(w: Window) {
  try {
    const sd = await (window as unknown as { getScreenDetails: () => Promise<{ screens: ScreenInfo[] }> }).getScreenDetails();
    const s = sd.screens.find(x => !x.isPrimary);
    if (s) { w.moveTo(s.availLeft, s.availTop); w.resizeTo(s.availWidth, s.availHeight); }
  } catch { /* single screen or permission denied: stays a window; double-click it for full screen */ }
}

export async function openWindow(kind: 'projector' | 'stage') {
  // Desktop app: Rust opens a borderless full-screen window on the second monitor.
  if (isTauri()) {
    let second: boolean;
    try { second = await invoke<boolean>('open_output', { kind }); } catch (e) { toast('err', 'Could not open the window', String(e)); return; }
    if (!second) toast('warn', 'Only one screen found', 'Plug in the projector and press Win+P → Extend (not Duplicate), then press the button again.');
    if (kind === 'projector' && !app.projectorOpen) {
      app.projectorOpen = true;
      const poll = setInterval(async () => { if (!(await invoke<boolean>('output_open', { kind }))) { app.projectorOpen = false; clearInterval(poll); } }, 1000);
    }
    return;
  }
  const w = wins[kind];
  if (w && !w.closed) { w.focus(); return; }
  const nw = window.open(`/${kind}.html`, 'bc-' + kind, 'popup,width=960,height=540');
  if (!nw) { toast('warn', 'The browser blocked the window', 'Allow pop-ups for BreezeCast, then try again.'); return; }
  wins[kind] = nw;
  if (kind === 'projector') {
    app.projectorOpen = true;
    const poll = setInterval(() => { if (nw.closed) { app.projectorOpen = false; clearInterval(poll); } }, 1000);
  }
  await place(nw);
}

export async function listScreens(): Promise<ScreenInfo[]> {
  if (isTauri()) {
    const ms = await invoke<{ label: string; isPrimary: boolean; width: number; height: number }[]>('list_screens');
    return ms.map(m => ({ isPrimary: m.isPrimary, availLeft: 0, availTop: 0, availWidth: m.width, availHeight: m.height, label: m.label }));
  }
  try { return (await (window as unknown as { getScreenDetails: () => Promise<{ screens: ScreenInfo[] }> }).getScreenDetails()).screens; }
  catch { return [{ isPrimary: true, availLeft: 0, availTop: 0, availWidth: screen.width, availHeight: screen.height, label: 'This screen' }]; }
}
