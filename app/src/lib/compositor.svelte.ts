// Draws Preview and Program in the main window on a worker clock (rAF and timers stall when the window is covered).
// Shortcut: 2D canvas on the main thread; move to OffscreenCanvas in a worker (ARCHITECTURE D5) if pacing suffers.
import { app, mediaInUse, onBeforeLive, themeOf, take } from './state.svelte';
import { drawScene, type Opts, type Resolve } from './render';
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
const mixCanvas = document.createElement('canvas');
mixCanvas.width = program.width; mixCanvas.height = program.height;
const mixCtx = mixCanvas.getContext('2d')!;
let previewCtx: CanvasRenderingContext2D | null = null;
let monitorCtx: CanvasRenderingContext2D | null = null;
let fadeStart = 0, n = 0;

export const programStream = program.captureStream(FPS);

/** T-bar position, 0 = Program only, 1 = Preview fully mixed in. */
export const tbar = $state({ value: 0 });
/** Releasing the T-bar near the end commits the TAKE; otherwise it springs back. */
export function releaseTbar() {
  if (tbar.value >= 0.95) { const f = app.fade; app.fade = false; take(); app.fade = f; }
  tbar.value = 0;
}

onBeforeLive(() => { snap.getContext('2d')!.drawImage(program, 0, 0); fadeStart = performance.now(); });

/** Program renders off-DOM at full size; the on-screen monitor gets a scaled copy. */
export function attach(preview: HTMLCanvasElement, monitor: HTMLCanvasElement) {
  previewCtx = preview.getContext('2d');
  monitorCtx = monitor.getContext('2d');
}
export function detach() { previewCtx = null; monitorCtx = null; }

/** What the stream/recording output shows on top of the scene. */
const streamOpts = (now: number): Opts => ({
  lowerThird: app.lowerThird,
  nameTag: app.nameTagOn ? app.nameTag : null,
  ticker: app.tickerOn && app.ticker.onStream ? app.ticker : null,
  now,
});

function frame() {
  if (!app.ready) return;
  const now = performance.now(), o = streamOpts(now);
  if (previewCtx) drawScene(previewCtx, app.preview, themeOf(app.preview?.themeId), resolve, o);
  drawScene(gctx, app.live, themeOf(app.live?.themeId), resolve, o, app.black);
  if (fadeStart) {
    const t = (now - fadeStart) / FADE_MS;
    if (t >= 1) fadeStart = 0;
    else { gctx.globalAlpha = 1 - t; gctx.drawImage(snap, 0, 0); gctx.globalAlpha = 1; }
  }
  if (tbar.value > 0) {
    drawScene(mixCtx, app.preview, themeOf(app.preview?.themeId), resolve, o);
    gctx.globalAlpha = tbar.value; gctx.drawImage(mixCanvas, 0, 0); gctx.globalAlpha = 1;
  }
  monitorCtx?.drawImage(program, 0, 0, monitorCtx.canvas.width, monitorCtx.canvas.height);
  if (++n % 15 === 0) syncPlayback(mediaInUse());
}

new Worker(URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${1000 / FPS})`]))).onmessage = frame;
