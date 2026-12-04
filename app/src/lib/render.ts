// Draws one scene onto a 2D canvas. Shared by the main window (Preview, Program) and the projector window.
import type { Background, LowerThird, NameTag, Scene, Theme, Ticker } from './types';

export type Source = CanvasImageSource & { videoWidth?: number; videoHeight?: number; naturalWidth?: number; naturalHeight?: number; width?: number; height?: number };
export interface Resolve { media(id: string): Source | null; input(id: string): Source | null }
export interface Opts {
  style?: 'full' | 'lower';
  ignoreInputs?: boolean;
  lowerThird?: LowerThird;
  nameTag?: NameTag | null; // shown when set
  ticker?: Ticker | null;   // shown when set
  now?: number;             // ms clock for the ticker scroll
}

export const FALLBACK_THEME: Theme = {
  id: 'default', name: 'Deep Crimson', bg: { kind: 'gradient', from: '#5C001F', to: '#14161B', angle: 135 },
  font: 'Montserrat', color: '#FFFFFF', maxSize: 8, shadow: true, align: 'center', dim: 0.45,
};

function size(el: Source) {
  return { w: el.videoWidth || el.naturalWidth || el.width || 0, h: el.videoHeight || el.naturalHeight || el.height || 0 }; // width: ImageBitmap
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

const DEFAULT_LT: LowerThird = { template: 'split', bg: '#930031', box: '#FFFFFF', accent: '#FFA500', text: '#FFFFFF', position: 'left', margin: 6 };

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
}

/**
 * Draws a lower-third block (lyrics, scripture or a name tag) in the chosen template.
 * `bottom` is the y the block sits on. Returns the block's top y so another block can stack above it.
 */
export function drawLowerThird(ctx: CanvasRenderingContext2D, lt: LowerThird, title: string, body: string, font: string, bottom: number, big = false): number {
  const { width: w, height: h } = ctx.canvas, k = h / 720;
  const maxW = lt.template === 'band' ? w : w * (lt.template === 'split' ? 0.72 : 0.62);
  const pad = 22 * k;
  const titleSize = Math.round(15 * k), bodyMax = (big ? 36 : 32) * k;
  const bodyBox = Math.min(h * 0.22, (big ? 1 : 3) * bodyMax * 1.3);
  const f = fit(ctx, body, font, maxW - pad * 2, bodyBox, bodyMax);
  ctx.font = `600 ${f.size}px "${font}", "Segoe UI", sans-serif`;
  const textW = Math.max(...f.lines.map(l => ctx.measureText(l).width), 0);
  ctx.font = `700 ${titleSize}px "${font}", "Segoe UI", sans-serif`;
  const titleW = title ? ctx.measureText(title.toUpperCase()).width : 0;
  const bodyH = f.lines.length * f.size * 1.25;
  const boxW = lt.template === 'band' ? w : Math.min(maxW, Math.max(textW, titleW) + pad * 2);
  const x = lt.position === 'center' ? (w - boxW) / 2 : lt.position === 'right' ? w - boxW - w * 0.05 : (lt.template === 'band' ? 0 : w * 0.05);
  const titleH = title ? titleSize * 1.9 : 0;
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.shadowBlur = 0;
  const lines = (color: string, lx: number, top: number) => { ctx.fillStyle = color; ctx.font = `600 ${f.size}px "${font}", "Segoe UI", sans-serif`; f.lines.forEach((l, i) => ctx.fillText(l, lx, top + f.size * 1.25 * (i + 0.5))); };
  const caps = (color: string, lx: number, cy: number) => { if (!title) return; ctx.fillStyle = color; ctx.font = `700 ${titleSize}px "${font}", "Segoe UI", sans-serif`; ctx.fillText(title.toUpperCase(), lx, cy); };

  switch (lt.template) {
    case 'band': {
      const bh = bodyH + titleH + pad * 1.4, top = bottom - bh;
      ctx.globalAlpha = 0.92; ctx.fillStyle = lt.bg; ctx.fillRect(0, top, w, bh); ctx.globalAlpha = 1;
      ctx.fillStyle = lt.accent; ctx.fillRect(0, top, 6 * k, bh);
      caps(lt.accent, w * 0.04, top + pad * 0.7 + titleSize / 2);
      lines(lt.text, w * 0.04, top + pad * 0.7 + titleH);
      return top;
    }
    case 'line': {
      const top = bottom - bodyH - titleH - 10 * k;
      ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 10 * k;
      caps(lt.accent, x, top + titleSize / 2);
      lines(lt.text, x, top + titleH);
      ctx.shadowBlur = 0; ctx.fillStyle = lt.accent; ctx.fillRect(x, bottom - 4 * k, Math.min(boxW * 0.3, 120 * k), 4 * k);
      return top;
    }
    case 'pill': {
      const bh = bodyH + titleH + pad, top = bottom - bh, r = Math.min(bh / 2, 28 * k);
      ctx.fillStyle = lt.box; roundRect(ctx, x, top, boxW + 24 * k, bh, r);
      ctx.fillStyle = lt.bg; ctx.beginPath(); ctx.arc(x + 22 * k, top + bh / 2, 7 * k, 0, Math.PI * 2); ctx.fill();
      caps(lt.bg, x + 40 * k, top + pad / 2 + titleSize / 2);
      lines('#14161B', x + 40 * k, top + pad / 2 + titleH);
      return top;
    }
    case 'tag': {
      const bh = bodyH + titleH + pad, top = bottom - bh;
      ctx.fillStyle = lt.box; roundRect(ctx, x, top, boxW, bh, 8 * k);
      caps(lt.bg, x + pad, top + pad / 2 + titleSize / 2);
      lines(lt.bg, x + pad, top + pad / 2 + titleH);
      return top;
    }
    default: { // split card: coloured block with the text, white box with the title under it
      const mainH = bodyH + pad, titleBoxH = title ? titleSize * 2 : 0, top = bottom - mainH - titleBoxH;
      ctx.fillStyle = lt.bg; roundRect(ctx, x, top, boxW, mainH, 5 * k);
      ctx.fillStyle = lt.accent; ctx.fillRect(x + boxW - 6 * k, top, 6 * k, mainH);
      lines(lt.text, x + pad, top + pad / 2);
      if (title) {
        ctx.font = `700 ${titleSize}px "${font}", "Segoe UI", sans-serif`;
        const tw = Math.min(boxW, ctx.measureText(title.toUpperCase()).width + pad * 1.4);
        ctx.fillStyle = lt.box; roundRect(ctx, x, top + mainH, tw, titleBoxH, 5 * k);
        caps(lt.bg, x + pad * 0.7, top + mainH + titleBoxH / 2);
      }
      return top;
    }
  }
}

/** Scrolling ticker across the top or bottom of the frame. */
export function drawTicker(ctx: CanvasRenderingContext2D, t: Ticker, now: number, font = 'Montserrat') {
  const { width: w, height: h } = ctx.canvas, k = h / 720, bh = Math.round(40 * k);
  const y = t.position === 'top' ? 0 : h - bh;
  ctx.shadowBlur = 0; ctx.fillStyle = t.bg; ctx.fillRect(0, y, w, bh);
  ctx.font = `700 ${Math.round(14 * k)}px "${font}", "Segoe UI", sans-serif`;
  const lw = t.label ? ctx.measureText(t.label).width + 32 * k : 0;
  const msg = t.messages.filter(Boolean).join(`   ${t.separator}   `);
  if (msg) {
    ctx.save(); ctx.beginPath(); ctx.rect(lw, y, w - lw, bh); ctx.clip();
    ctx.font = `600 ${Math.round(17 * k)}px "${font}", "Segoe UI", sans-serif`;
    const gap = 80 * k, mw = ctx.measureText(msg).width + gap;
    const off = ((now / 1000) * t.speed * k) % mw;
    ctx.fillStyle = t.text; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    // Copies placed one message-width apart scroll right to left, so the loop is seamless.
    for (let x = lw - off; x < w; x += mw) ctx.fillText(msg, x, y + bh / 2);
    ctx.restore();
  }
  if (t.label) {
    ctx.fillStyle = t.labelBg; ctx.fillRect(0, y, lw, bh);
    ctx.fillStyle = '#231400'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(14 * k)}px "${font}", "Segoe UI", sans-serif`; ctx.fillText(t.label, lw / 2, y + bh / 2);
  }
}

/** How the projector draws Live: the stream's overlays with the projector's own ticker choice.
 *  The Studio's Live monitor uses the same, so it shows exactly what is projected.
 *  Wall-clock time keeps the ticker in the same place in every window. */
export const projectorOpts = (lowerThird: LowerThird, nameTag: NameTag | null, ticker: Ticker | null): Opts => ({ lowerThird, nameTag, ticker, now: Date.now() });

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

  const tickerH = o.ticker && o.ticker.position === 'bottom' ? Math.round(40 * h / 720) : 0;
  const lt = o.lowerThird ?? DEFAULT_LT;
  let bottom = h - tickerH - (h * lt.margin) / 100;

  if (s.text && style === 'full') {
    if (picture && theme.dim > 0) { ctx.fillStyle = `rgba(0,0,0,${theme.dim})`; ctx.fillRect(0, 0, w, h); }
    ctx.fillStyle = theme.color;
    if (theme.shadow) { ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowOffsetY = h * 0.003; }
    const box = { x: w * 0.06, y: h * 0.07, w: w * 0.88, h: h * 0.78 - tickerH };
    const f = fit(ctx, s.text.body, theme.font, box.w, box.h, (h * theme.maxSize) / 100);
    ctx.shadowBlur = theme.shadow ? f.size / 5 : 0;
    drawLines(ctx, f.lines, f.size, box.x, box.y, box.w, box.h, theme.align);
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    if (s.text.title) {
      ctx.font = `500 ${Math.round(h * 0.032)}px "${theme.font}", "Segoe UI", sans-serif`;
      // theme colour: stays readable on any background
      ctx.fillStyle = theme.color; ctx.globalAlpha = 0.75; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(s.text.title, w / 2, h * 0.935 - tickerH);
      ctx.globalAlpha = 1;
    }
  } else if (s.text) {
    bottom = drawLowerThird(ctx, lt, s.text.title, s.text.body, theme.font, bottom) - 12 * h / 720;
  }
  if (o.nameTag && (o.nameTag.line1 || o.nameTag.line2)) drawLowerThird(ctx, lt, o.nameTag.line2, o.nameTag.line1, theme.font, bottom, true);
  if (o.ticker) drawTicker(ctx, o.ticker, o.now ?? performance.now(), theme.font);
}
