// Sends the camera or screen share that is on Live to the projector window as JPEG frames over a BroadcastChannel.
// Windows can't share a MediaStream (in the desktop app each window is its own webview), and a WebRTC link
// needs a working network to connect even on one PC, so frames are encoded here and drawn there.
import { app } from './state.svelte';

const bc = new BroadcastChannel('breezecast-feed');
const cv = new OffscreenCanvas(1280, 720);
const ctx = cv.getContext('2d')!;
let busy = false;

async function tick() {
  const bg = app.live?.bg;
  const inp = bg?.kind === 'input' && app.projectorOpen ? app.inputs.find(i => i.id === bg.id && !i.lost) : undefined;
  if (busy || !inp || !inp.el.videoWidth) return;
  busy = true;
  try {
    const { videoWidth: w, videoHeight: h } = inp.el, k = Math.min(1, 1280 / w); // keep the source's shape
    if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
    ctx.drawImage(inp.el, 0, 0, cv.width, cv.height);
    bc.postMessage({ type: 'frame', blob: await cv.convertToBlob({ type: 'image/jpeg', quality: 0.85 }) });
  } finally { busy = false; }
}
// Worker clock: timers in a minimised window are throttled, the projector must keep moving.
new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33)']))).onmessage = tick;
