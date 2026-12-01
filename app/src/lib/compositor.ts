// Draws Preview and Program in the main window on a worker clock (rAF and timers stall when the window is covered).
// Shortcut: 2D canvas on the main thread; move to OffscreenCanvas in a worker (ARCHITECTURE D5) if pacing suffers.
import { app, mediaInUse, onBeforeLive, themeOf } from './state.svelte';
import { drawScene, type Resolve } from './render';
import { mediaEl, syncPlayback } from './media';

export const FPS = 30;
const FADE_MS = 500;

const resolve: Resolve = {
  media: id => mediaEl(id),
  input: id => { const i = app.inputs.find(x => x.id === id); return i && !i.lost ? i.el : null; },
};

const program = document.createElement('canvas');
program.width = 1280; program.height = 720;
const gctx = program.getContext('2d')!;
const snap = document.createElement('canvas');
snap.width = program.width; snap.height = program.height;
let previewCtx: CanvasRenderingContext2D | null = null;
let monitorCtx: CanvasRenderingContext2D | null = null;
let fadeStart = 0, n = 0;

export const programStream = program.captureStream(FPS);

onBeforeLive(() => { snap.getContext('2d')!.drawImage(program, 0, 0); fadeStart = performance.now(); });

/** Program renders off-DOM at full size; the on-screen monitor gets a scaled copy. */
export function attach(preview: HTMLCanvasElement, monitor: HTMLCanvasElement) {
  previewCtx = preview.getContext('2d');
  monitorCtx = monitor.getContext('2d');
}

function frame() {
  if (!app.ready) return;
  if (previewCtx) drawScene(previewCtx, app.preview, themeOf(app.preview?.themeId), resolve);
  drawScene(gctx, app.live, themeOf(app.live?.themeId), resolve, {}, app.black);
  if (fadeStart) {
    const t = (performance.now() - fadeStart) / FADE_MS;
    if (t >= 1) fadeStart = 0;
    else { gctx.globalAlpha = 1 - t; gctx.drawImage(snap, 0, 0); gctx.globalAlpha = 1; }
  }
  monitorCtx?.drawImage(program, 0, 0, monitorCtx.canvas.width, monitorCtx.canvas.height);
  if (++n % 15 === 0) syncPlayback(mediaInUse());
}

new Worker(URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${1000 / FPS})`]))).onmessage = frame;
