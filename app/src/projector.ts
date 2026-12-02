// Projector window: draws Live itself from BroadcastChannel messages (no video piped in), full-screen text, no cameras.
import '@fontsource/montserrat/500.css';
import '@fontsource/montserrat/600.css';
import '@fontsource/montserrat/700.css';
import { drawScene, projectorOpts, FALLBACK_THEME, type Resolve } from './lib/render';
import { mediaEl, syncPlayback } from './lib/media';
import type { Scene, Theme, Ticker } from './lib/types';

export interface Msg { type: 'live'; live: Scene | null; black: boolean; theme: Theme; fade: boolean; ticker: Ticker | null; next: { label: string; text: string } | null; message: string }

const cv = document.getElementById('out') as HTMLCanvasElement;
const ctx = cv.getContext('2d')!;
const snap = document.createElement('canvas');
const resolve: Resolve = { media: id => mediaEl(id), input: () => null };
let state: Msg = { type: 'live', live: null, black: false, theme: FALLBACK_THEME, fade: true, ticker: null, next: null, message: '' };
let fadeStart = 0, dirty = true, lastKey = '';

function resize() {
  cv.width = Math.round(innerWidth * devicePixelRatio);
  cv.height = Math.round(innerHeight * devicePixelRatio);
  snap.width = cv.width; snap.height = cv.height;
  dirty = true;
  bc?.postMessage({ type: 'size', w: cv.width, h: cv.height }); // the Studio's Live monitor copies this shape
}
let bc: BroadcastChannel | undefined;
addEventListener('resize', resize);
resize();

bc = new BroadcastChannel('breezecast');
bc.onmessage = e => {
  const m = e.data as Msg;
  if (m.type !== 'live') return;
  // Fade only when what is live changes (not when the ticker or a message is edited).
  const key = JSON.stringify([m.live, m.black, m.theme.id]);
  if (m.fade && key !== lastKey && lastKey) { snap.getContext('2d')!.drawImage(cv, 0, 0); fadeStart = performance.now(); }
  lastKey = key;
  state = m; dirty = true;
  const ids = new Set<string>();
  if (m.live?.bg?.kind === 'media') ids.add(m.live.bg.id);
  if (m.theme.bg.kind === 'media') ids.add(m.theme.bg.mediaId);
  ids.forEach(id => mediaEl(id));
  setTimeout(() => syncPlayback(ids), 300);
};
bc.postMessage({ type: 'hello' });
bc.postMessage({ type: 'size', w: cv.width, h: cv.height });

function hasVideo() {
  const ids = [state.live?.bg?.kind === 'media' ? state.live.bg.id : '', state.theme.bg.kind === 'media' ? state.theme.bg.mediaId : ''];
  return ids.some(id => id && mediaEl(id) instanceof HTMLVideoElement);
}

// Redraw only when something changed, a fade is running, a video is showing, or media is still loading.
let settle = 0;
function frame() {
  if (!dirty && !fadeStart && !hasVideo() && !state.ticker && settle <= 0) return;
  settle = dirty ? 30 : settle - 1;
  dirty = false;
  drawScene(ctx, state.live, state.theme, resolve, projectorOpts(state.ticker), state.black);
  if (fadeStart) {
    const t = (performance.now() - fadeStart) / 500;
    if (t >= 1) fadeStart = 0;
    else { ctx.globalAlpha = 1 - t; ctx.drawImage(snap, 0, 0); ctx.globalAlpha = 1; }
  }
}
new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33)']))).onmessage = frame;

document.addEventListener('dblclick', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
document.fonts.ready.then(() => { dirty = true; });
