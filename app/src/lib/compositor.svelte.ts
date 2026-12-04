// Draws Preview and Program in the main window on a worker clock (rAF and timers stall when the window is covered).
// Shortcut: 2D canvas on the main thread; move to OffscreenCanvas in a worker (ARCHITECTURE D5) if pacing suffers.
import { app, mediaInUse, onBeforeLive, themeOf, take } from './state.svelte';
import { drawScene, projectorOpts, type Opts, type Resolve } from './render';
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
// The projector's picture, drawn here too so the Live monitor shows exactly what is projected.
const proj = document.createElement('canvas');
proj.width = 1280; proj.height = 720;
const pctx = proj.getContext('2d')!;
const projSnap = document.createElement('canvas');
projSnap.width = proj.width; projSnap.height = proj.height;
let previewCtx: CanvasRenderingContext2D | null = null;
let monitorCtx: CanvasRenderingContext2D | null = null;
let fadeStart = 0, n = 0;

export const programStream = program.captureStream(FPS);

/** What the Studio monitors show: the projector's picture (default) or the stream/recording picture. */
export const monitor = $state({ view: 'projector' as 'projector' | 'stream', aspect: 16 / 9 });
// The projector window reports its real shape (a 4:3 projector, say) so the monitor matches it.
new BroadcastChannel('breezecast').onmessage = e => {
  const m = e.data as { type?: string; w?: number; h?: number };
  if (m?.type === 'size' && m.w && m.h && m.w > 0 && m.h > 0) monitor.aspect = Math.min(3, Math.max(1, m.w / m.h));
};
const fit = (c: HTMLCanvasElement, w: number, h: number) => { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } };

/** T-bar position, 0 = Program only, 1 = Preview fully mixed in. */
export const tbar = $state({ value: 0 });
/** Releasing the T-bar near the end commits the TAKE; otherwise it springs back. */
export function releaseTbar() {
  if (tbar.value >= 0.95) { const f = app.fade; app.fade = false; take(); app.fade = f; }
  tbar.value = 0;
}

onBeforeLive(() => {
  snap.getContext('2d')!.drawImage(program, 0, 0);
  projSnap.getContext('2d')!.drawImage(proj, 0, 0);
  fadeStart = performance.now();
});

/** Program renders off-DOM at full size; the on-screen monitor gets a scaled copy. */
export function attach(preview: HTMLCanvasElement, monitor: HTMLCanvasElement) {
  previewCtx = preview.getContext('2d');
  monitorCtx = monitor.getContext('2d');
}
export function detach() { previewCtx = null; monitorCtx = null; }

/** What the stream/recording output shows on top of the scene. */
const streamOpts = (): Opts => ({
  lowerThird: app.lowerThird,
  nameTag: app.nameTagOn ? app.nameTag : null,
  ticker: app.tickerOn && app.ticker.onStream ? app.ticker : null,
  now: Date.now(), // wall clock, like the projector, so the ticker lines up
});

function frame() {
  if (!app.ready) return;
  const now = performance.now(), o = streamOpts();
  const po = projectorOpts(o.lowerThird!, o.nameTag ?? null, app.tickerOn && app.ticker.onProjector ? app.ticker : null);
  const fadeT = fadeStart ? (now - fadeStart) / FADE_MS : 1;
  if (fadeT >= 1) fadeStart = 0;

  // Stream / recording picture.
  drawScene(gctx, app.live, themeOf(app.live?.themeId), resolve, o, app.black);
  if (fadeStart) { gctx.globalAlpha = 1 - fadeT; gctx.drawImage(snap, 0, 0); gctx.globalAlpha = 1; }
  if (tbar.value > 0) {
    drawScene(mixCtx, app.preview, themeOf(app.preview?.themeId), resolve, o);
    gctx.globalAlpha = tbar.value; gctx.drawImage(mixCanvas, 0, 0); gctx.globalAlpha = 1;
  }

  // Projector picture, at the projector's shape.
  const ph = Math.round(1280 / monitor.aspect);
  if (proj.height !== ph) { proj.height = ph; projSnap.height = ph; }
  drawScene(pctx, app.live, themeOf(app.live?.themeId), resolve, po, app.black);
  if (fadeStart) { pctx.globalAlpha = 1 - fadeT; pctx.drawImage(projSnap, 0, 0); pctx.globalAlpha = 1; }

  const asProjector = monitor.view === 'projector';
  if (previewCtx) {
    fit(previewCtx.canvas, 640, asProjector ? Math.round(640 / monitor.aspect) : 360);
    drawScene(previewCtx, app.preview, themeOf(app.preview?.themeId), resolve, asProjector ? po : o);
  }
  if (monitorCtx) {
    fit(monitorCtx.canvas, 640, asProjector ? Math.round(640 / monitor.aspect) : 360);
    monitorCtx.drawImage(asProjector ? proj : program, 0, 0, monitorCtx.canvas.width, monitorCtx.canvas.height);
  }
  if (++n % 15 === 0) syncPlayback(mediaInUse());
}

new Worker(URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${1000 / FPS})`]))).onmessage = frame;
