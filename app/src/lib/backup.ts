// Library backup file (*.breezecast): JSON with songs, backgrounds, the service, settings and (optionally) media.
// A restore file is untrusted input: everything is checked and size-limited before it touches the library.
import type { Background, ItemRef, ScheduleItem, Slide, Song, Theme } from './types';

export const FORMAT = 1;
export const MAX_FILE = 500 * 1024 * 1024;

export interface BackupMedia { id: string; name: string; kind: 'image' | 'video'; data: string } // data: URL
export interface Backup {
  app: 'BreezeCast';
  format: number;
  exported: string;
  songs: Song[];
  themes: Theme[];
  schedule: ScheduleItem[];
  settings: Record<string, unknown>;
  media: BackupMedia[];
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const hex = (v: unknown) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const num = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const ID = 64;

function slides(v: unknown): Slide[] | null {
  if (!Array.isArray(v) || v.length > 500) return null;
  return v.every(s => isObj(s) && str(s.label, 100) && str(s.text, 20_000)) ? v.map(s => ({ label: s.label, text: s.text })) : null;
}

function song(v: unknown): Song | null {
  if (!isObj(v) || !str(v.id, ID) || !str(v.title, 300)) return null;
  const sl = slides(v.slides);
  if (!sl) return null;
  return {
    id: v.id, title: v.title, slides: sl, updated: num(v.updated, 0, 1e14) ? v.updated as number : Date.now(),
    book: str(v.book, 20) ? v.book : undefined,
    number: num(v.number, 0, 99_999) ? v.number as number : undefined,
    author: str(v.author, 300) ? v.author : undefined,
    copyright: str(v.copyright, 300) ? v.copyright : undefined,
  };
}

function background(v: unknown): Background | null {
  if (!isObj(v)) return null;
  if (v.kind === 'color' && hex(v.color)) return { kind: 'color', color: v.color as string };
  if (v.kind === 'gradient' && hex(v.from) && hex(v.to) && num(v.angle, 0, 360)) return { kind: 'gradient', from: v.from as string, to: v.to as string, angle: v.angle as number };
  if (v.kind === 'media' && str(v.mediaId, ID)) return { kind: 'media', mediaId: v.mediaId };
  return null;
}

function theme(v: unknown): Theme | null {
  if (!isObj(v) || !str(v.id, ID) || !str(v.name, 100)) return null;
  const bg = background(v.bg);
  if (!bg || !str(v.font, 80) || !hex(v.color) || !num(v.maxSize, 2, 20) || !num(v.dim, 0, 1)) return null;
  return { id: v.id, name: v.name, bg, font: v.font, color: v.color as string, maxSize: v.maxSize as number, shadow: v.shadow === true, align: v.align === 'left' ? 'left' : 'center', dim: v.dim as number };
}

function ref(v: unknown): ItemRef | null {
  if (!isObj(v)) return null;
  if (v.kind === 'song' && str(v.songId, ID)) return { kind: 'song', songId: v.songId };
  if (v.kind === 'text' && str(v.title, 300) && str(v.text, 50_000)) return { kind: 'text', title: v.title, text: v.text };
  if (v.kind === 'media' && str(v.mediaId, ID)) return { kind: 'media', mediaId: v.mediaId };
  if (v.kind === 'scripture' && num(v.book, 0, 65) && num(v.chapter, 1, 150) && num(v.perSlide, 1, 3)) {
    const o = (k: string) => num(v[k], 1, 176) ? v[k] as number : undefined;
    return { kind: 'scripture', book: v.book as number, chapter: v.chapter as number, verse: o('verse'), endChapter: o('endChapter'), endVerse: o('endVerse'), perSlide: v.perSlide as number };
  }
  return null;
}

function media(v: unknown): BackupMedia | null {
  if (!isObj(v) || !str(v.id, ID) || !str(v.name, 300) || (v.kind !== 'image' && v.kind !== 'video') || typeof v.data !== 'string') return null;
  if (!v.data.startsWith(`data:${v.kind}/`) || !/^data:[a-z]+\/[a-z0-9.+-]+;base64,/i.test(v.data)) return null;
  return { id: v.id, name: v.name, kind: v.kind, data: v.data };
}

const SETTING_RULES: Record<string, (v: unknown) => boolean> = {
  defaultThemeId: v => str(v, ID), appearance: v => v === 'dark' || v === 'light', fade: v => typeof v === 'boolean',
  streamStyle: v => v === 'full' || v === 'lower', lastBackup: v => num(v, 0, 1e14),
};

/** Checks a parsed backup. Bad entries are dropped and counted, not fatal; a wrong file type is fatal. */
export function validateBackup(raw: unknown): { backup: Backup; skipped: number } {
  if (!isObj(raw) || raw.app !== 'BreezeCast') throw new Error('This is not a BreezeCast backup file.');
  if (raw.format !== FORMAT) throw new Error(`This backup was made by a ${num(raw.format, 1, 1e6) && (raw.format as number) > FORMAT ? 'newer' : 'different'} version of BreezeCast (format ${String(raw.format)}).`);
  let skipped = 0;
  const list = <T>(v: unknown, fn: (x: unknown) => T | null, max: number): T[] => {
    if (!Array.isArray(v)) return [];
    const out: T[] = [];
    for (const x of v.slice(0, max)) { const r = fn(x); if (r) out.push(r); else skipped++; }
    skipped += Math.max(0, v.length - max);
    return out;
  };
  const schedule = list(raw.schedule, x => isObj(x) && str(x.id, ID) ? (r => r ? { id: x.id as string, ref: r, themeId: str(x.themeId, ID) ? x.themeId : undefined } : null)(ref(x.ref)) : null, 2000);
  const settings: Record<string, unknown> = {};
  if (isObj(raw.settings)) for (const [k, rule] of Object.entries(SETTING_RULES)) if (rule(raw.settings[k])) settings[k] = raw.settings[k];
  return {
    backup: {
      app: 'BreezeCast', format: FORMAT, exported: str(raw.exported, 40) ? raw.exported : '',
      songs: list(raw.songs, song, 50_000), themes: list(raw.themes, theme, 500), schedule, settings,
      media: list(raw.media, media, 5000),
    },
    skipped,
  };
}

export async function blobToDataUrl(b: Blob): Promise<string> {
  if (typeof FileReader !== 'undefined') { // native and memory-friendly in the browser
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.onerror = () => reject(r.error);
      r.readAsDataURL(b);
    });
  }
  const bytes = new Uint8Array(await b.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${b.type || 'application/octet-stream'};base64,${btoa(s)}`;
}

/** Builds the file as Blob parts so large media never has to sit in one giant string. */
export async function buildBackupBlob(data: Omit<Backup, 'app' | 'format' | 'exported' | 'media'>, mediaItems: { id: string; name: string; kind: 'image' | 'video'; blob: Blob }[]): Promise<Blob> {
  const head = JSON.stringify({ app: 'BreezeCast', format: FORMAT, exported: new Date().toISOString(), ...data });
  const parts: BlobPart[] = [head.slice(0, -1), ',"media":['];
  for (let i = 0; i < mediaItems.length; i++) {
    const m = mediaItems[i];
    parts.push((i ? ',' : '') + JSON.stringify({ id: m.id, name: m.name, kind: m.kind, data: await blobToDataUrl(m.blob) }));
  }
  parts.push(']}');
  return new Blob(parts, { type: 'application/json' });
}
