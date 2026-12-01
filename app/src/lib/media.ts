// Turns stored media (IndexedDB blobs) into <img>/<video> elements, loaded once per window.
import { get } from './db';
import type { MediaItem } from './types';

type El = HTMLImageElement | HTMLVideoElement;
const els = new Map<string, El>();
const loading = new Set<string>();

/** Returns the element if ready, otherwise starts loading it and returns null (next frame will have it). */
export function mediaEl(id: string): El | null {
  const el = els.get(id);
  if (el) return el;
  if (!loading.has(id)) {
    loading.add(id);
    get<MediaItem>('media', id).then(m => {
      if (!m) return;
      const url = URL.createObjectURL(m.blob);
      if (m.kind === 'video') {
        const v = document.createElement('video');
        Object.assign(v, { src: url, loop: true, muted: true, playsInline: true, preload: 'auto' });
        els.set(id, v);
      } else {
        const i = new Image();
        i.onload = () => els.set(id, i);
        i.src = url;
      }
    }).finally(() => loading.delete(id));
  }
  return null;
}

/** Play only the videos in use; pause the rest so idle backgrounds cost nothing. */
export function syncPlayback(inUse: Set<string>) {
  for (const [id, el] of els) {
    if (!(el instanceof HTMLVideoElement)) continue;
    if (inUse.has(id)) { if (el.paused) el.play().catch(() => {}); }
    else if (!el.paused) el.pause();
  }
}

export function forgetMedia(id: string) {
  const el = els.get(id);
  if (el) { URL.revokeObjectURL(el.src); els.delete(id); }
}
