// Cameras (USB, capture cards, DroidCam/Iriun phones) and screen capture. Each device is opened once.
import { app, type Input } from './state.svelte';
import { uid } from './types';

function track(inp: Input) {
  const t = inp.stream.getVideoTracks()[0];
  t.onended = () => { inp.lost = true; };
  t.onmute = () => { inp.lost = true; };
  t.onunmute = () => { inp.lost = false; };
}

function videoFor(stream: MediaStream) {
  const v = document.createElement('video');
  Object.assign(v, { muted: true, playsInline: true, srcObject: stream });
  v.play().catch(() => {});
  return v;
}

/** Ask for camera permission once, then open every camera not already open. Returns how many were added. */
export async function connectCameras(): Promise<number> {
  (await navigator.mediaDevices.getUserMedia({ video: true })).getTracks().forEach(t => t.stop()); // permission → labels
  const devices = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
  const open = new Set(app.inputs.map(i => i.stream.getVideoTracks()[0]?.getSettings().deviceId));
  let added = 0;
  for (const d of devices) {
    if (open.has(d.deviceId)) continue;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: d.deviceId }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
      const inp: Input = { id: uid(), name: d.label || `Camera ${app.inputs.length + 1}`, kind: 'camera', el: videoFor(stream), stream, lost: false };
      app.inputs.push(inp);
      track(app.inputs[app.inputs.length - 1]);
      added++;
    } catch (e) { console.warn('Camera skipped', d.label, e); }
  }
  return added;
}

export async function addScreen() {
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false });
  const inp: Input = { id: uid(), name: stream.getVideoTracks()[0]?.label || 'Screen', kind: 'screen', el: videoFor(stream), stream, lost: false };
  app.inputs.push(inp);
  track(app.inputs[app.inputs.length - 1]);
}

export function removeInput(id: string) {
  const inp = app.inputs.find(i => i.id === id);
  inp?.stream.getTracks().forEach(t => t.stop());
  app.inputs = app.inputs.filter(i => i.id !== id);
  for (const s of [app.preview, app.live]) if (s?.bg?.kind === 'input' && s.bg.id === id) s.bg = null;
}
