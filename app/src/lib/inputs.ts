// Cameras (USB, capture cards, DroidCam/Iriun phones) and screen capture. Each device is opened once.
import { app, type Input } from './state.svelte';
import { uid } from './types';
import { invoke } from '@tauri-apps/api/core';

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
  // Chrome hides this browser's own tab and window from the picker unless asked; churches often share a browser window.
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false, selfBrowserSurface: 'include', surfaceSwitching: 'include', monitorTypeSurfaces: 'include' } as DisplayMediaStreamOptions);
  const t = stream.getVideoTracks()[0];
  if (t) t.contentHint = 'detail'; // keep text sharp
  const inp: Input = { id: uid(), name: stream.getVideoTracks()[0]?.label || 'Screen', kind: 'screen', el: videoFor(stream), stream, lost: false };
  app.inputs.push(inp);
  track(app.inputs[app.inputs.length - 1]);
}

/** "192.168.1.20" or "192.168.1.20:4747" (DroidCam) or a full http://…/video URL → host, port, path. */
export function cameraAddress(text: string) {
  const raw = text.trim();
  const u = new URL(raw.includes('://') ? raw : 'http://' + raw);
  if (u.protocol !== 'http:') throw new Error('Use an http:// address, e.g. 192.168.1.20:4747');
  const port = u.port ? Number(u.port) : raw.includes('://') ? 80 : 4747; // bare address: DroidCam's port
  return { host: u.hostname, port, path: u.pathname === '/' ? '/video' : u.pathname + u.search };
}

/** An IP camera (DroidCam over Wi-Fi, IP webcams). The desktop app reads its MJPEG stream; frames are drawn
 *  onto a canvas whose stream makes it an input like any USB camera. */
export async function addIpCamera(address: string) {
  const a = cameraAddress(address), id = uid();
  await invoke('ipcam_start', { id, ...a });
  const cv = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 });
  const ctx = cv.getContext('2d')!;
  const stream = cv.captureStream(30);
  const inp: Input = { id, name: `IP camera · ${a.host}`, kind: 'camera', el: videoFor(stream), stream, lost: false };
  let busy = false, last = Date.now();
  // Worker clock: keeps pulling frames while the window is minimised.
  const clock = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33)'])));
  clock.onmessage = async () => {
    if (busy) return;
    busy = true;
    try {
      const bytes = await invoke<ArrayBuffer>('ipcam_frame', { id });
      const live = app.inputs.find(i => i.id === id);
      if (bytes.byteLength) {
        const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
        if (cv.width !== bmp.width || cv.height !== bmp.height) { cv.width = bmp.width; cv.height = bmp.height; }
        ctx.drawImage(bmp, 0, 0); bmp.close();
        last = Date.now();
        if (live?.lost) live.lost = false;
      } else if (live && !live.lost && Date.now() - last > 3000) live.lost = true;
    } catch { /* a bad frame: skip it */ } finally { busy = false; }
  };
  inp.stop = () => { clock.terminate(); invoke('ipcam_stop', { id }); };
  app.inputs.push(inp);
}

export function removeInput(id: string) {
  const inp = app.inputs.find(i => i.id === id);
  inp?.stop?.();
  inp?.stream.getTracks().forEach(t => t.stop());
  app.inputs = app.inputs.filter(i => i.id !== id);
  for (const s of [app.preview, app.live]) if (s?.bg?.kind === 'input' && s.bg.id === id) s.bg = null;
}
