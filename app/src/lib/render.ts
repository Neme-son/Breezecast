// Draws one scene onto a 2D canvas. Shared by the main window (Preview, Program) and the projector window.
import type { Background, Scene, Theme } from './types';

export type Source = CanvasImageSource & { videoWidth?: number; videoHeight?: number; naturalWidth?: number; naturalHeight?: number };
export interface Resolve { media(id: string): Source | null; input(id: string): Source | null }
export interface Opts { style?: 'full' | 'lower'; ignoreInputs?: boolean }

export const FALLBACK_THEME: Theme = {
  id: 'default', name: 'Deep Blue', bg: { kind: 'gradient', from: '#14213D', to: '#0B1220', angle: 135 },
  font: 'Montserrat', color: '#FFFFFF', maxSize: 8, shadow: true, align: 'center', dim: 0.45,
};

function size(el: Source) {
  return { w: el.videoWidth || el.naturalWidth || 0, h: el.videoHeight || el.naturalHeight || 0 };
}

function cover(ctx: CanvasRenderingContext2D, el: Source, w: number, h: number) {
  const s = size(el);
  if (!s.w || !s.h) return false;
  const k = Math.max(w / s.w, h / s.h);
  ctx.drawImage(el, (w - s.w * k) / 2, (h - s.h * k) / 2, s.w * k, s.h * k);
  return true;
}

export function paintBackground(ctx: CanvasRenderingContext2D, bg: Background, w: number, h: number, r: Resolve) {
  if (bg.kind === 'color') { ctx.fillStyle = bg.color; ctx.fillRect(0, 0, w, h); return false; }
  if (bg.kind === 'gradient') {
    const a = (bg.angle * Math.PI) / 180, dx = Math.cos(a) * w / 2, dy = Math.sin(a) * h / 2;
    const g = ctx.createLinearGradient(w / 2 - dx, h / 2 - dy, w / 2 + dx, h / 2 + dy);
    g.addColorStop(0, bg.from); g.addColorStop(1, bg.to);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    return false;
  }
  const el = r.media(bg.mediaId);
  return !!el && cover(ctx, el, w, h); // true = picture background, text needs dimming
}

export function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const t = line ? line + ' ' + word : word;
      if (line && ctx.measureText(t).width > maxW) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  return out;
}

/** Largest font size (down to 10px) whose wrapped lines fit the box. */
function fit(ctx: CanvasRenderingContext2D, text: string, font: string, w: number, h: number, max: number) {
  let s = Math.round(max), lines: string[] = [];
  for (; s > 10; s -= 2) {
    ctx.font = `600 ${s}px "${font}", "Segoe UI", sans-serif`;
    lines = wrap(ctx, text, w);
    if (lines.length * s * 1.25 <= h) break;
  }
  return { size: s, lines };
}

function drawLines(ctx: CanvasRenderingContext2D, lines: string[], size: number, x: number, y: number, w: number, h: number, align: CanvasTextAlign) {
  const lh = size * 1.25, top = y + (h - lines.length * lh) / 2 + lh / 2;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  const tx = align === 'center' ? x + w / 2 : x;
  lines.forEach((l, i) => ctx.fillText(l, tx, top + i * lh));
}

export function drawScene(ctx: CanvasRenderingContext2D, s: Scene | null, theme: Theme, r: Resolve, o: Opts = {}, black = false) {
  const { width: w, height: h } = ctx.canvas;
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  if (black || !s) return;

  const style = o.style ?? s.style;
  let picture = false;
  if (s.bg?.kind === 'input' && !o.ignoreInputs) { const el = r.input(s.bg.id); picture = !!el && cover(ctx, el, w, h); }
  else if (s.bg?.kind === 'media') { const el = r.media(s.bg.id); picture = !!el && cover(ctx, el, w, h); }
  if (!picture) picture = paintBackground(ctx, theme.bg, w, h, r); // nothing else to show: theme background
  if (!s.text) return;

  if (style === 'full') {
    if (picture && theme.dim > 0) { ctx.fillStyle = `rgba(0,0,0,${theme.dim})`; ctx.fillRect(0, 0, w, h); }
    ctx.fillStyle = theme.color;
    if (theme.shadow) { ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowOffsetY = h * 0.003; }
    const box = { x: w * 0.06, y: h * 0.07, w: w * 0.88, h: h * 0.78 };
    const f = fit(ctx, s.text.body, theme.font, box.w, box.h, (h * theme.maxSize) / 100);
    ctx.shadowBlur = theme.shadow ? f.size / 5 : 0;
    drawLines(ctx, f.lines, f.size, box.x, box.y, box.w, box.h, theme.align);
    ctx.shadowBlur = 0;
    if (s.text.title) {
      ctx.font = `500 ${Math.round(h * 0.032)}px "${theme.font}", "Segoe UI", sans-serif`;
      ctx.fillStyle = theme.color; ctx.globalAlpha = 0.75; ctx.textAlign = 'center'; // theme colour: stays readable on any background
      ctx.fillText(s.text.title, w / 2, h * 0.935);
      ctx.globalAlpha = 1;
    }
  } else {
    const y = h * 0.68, bh = h * 0.27;
    ctx.fillStyle = 'rgba(8,12,22,.82)'; ctx.fillRect(0, y, w, bh);
    ctx.fillStyle = '#1D4ED8'; ctx.fillRect(0, y, Math.max(4, w * 0.005), bh);
    ctx.font = `700 ${Math.round(h * 0.028)}px "${theme.font}", "Segoe UI", sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = '#FFC21A';
    ctx.fillText(s.text.title.toUpperCase(), w * 0.04, y + h * 0.024);
    ctx.fillStyle = '#FFFFFF';
    const f = fit(ctx, s.text.body, theme.font, w * 0.92, bh - h * 0.085, h * 0.05);
    drawLines(ctx, f.lines, f.size, w * 0.04, y + h * 0.065, w * 0.92, bh - h * 0.085, 'left');
  }
}
