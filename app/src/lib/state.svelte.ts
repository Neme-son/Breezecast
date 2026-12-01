// App + show state for the web build. The main window owns it and broadcasts Live to the projector window.
// Shortcut: in the Tauri build this moves to the Rust core (ARCHITECTURE §4).
import * as db from './db';
import { FALLBACK_THEME } from './render';
import { forgetMedia } from './media';
import { bible, loadBible, passage, scriptureSlides, formatVerses } from './scripture';
import { buildBackupBlob, type Backup } from './backup';
import type { BgSource, ItemRef, MediaItem, Scene, ScheduleItem, Slide, Song, Theme } from './types';
import { uid } from './types';

export interface Input { id: string; name: string; kind: 'camera' | 'screen'; el: HTMLVideoElement; stream: MediaStream; lost: boolean }
export type MediaMeta = Omit<MediaItem, 'blob'>;

const STARTER_THEMES: Theme[] = [
  FALLBACK_THEME,
  { ...FALLBACK_THEME, id: 'sunrise', name: 'Sunrise', bg: { kind: 'gradient', from: '#1D4ED8', to: '#FFC21A', angle: 120 } },
  { ...FALLBACK_THEME, id: 'midnight', name: 'Midnight', bg: { kind: 'color', color: '#05070D' } },
  { ...FALLBACK_THEME, id: 'clean', name: 'Clean White', bg: { kind: 'color', color: '#FFFFFF' }, color: '#0F172A', shadow: false },
];

export const app = $state({
  songs: [] as Song[],
  media: [] as MediaMeta[],
  themes: [] as Theme[],
  schedule: [] as ScheduleItem[],
  selectedId: null as string | null,
  preview: null as Scene | null,
  live: null as Scene | null,
  black: false,
  fade: true,
  streamStyle: 'lower' as 'full' | 'lower',
  defaultThemeId: 'default',
  appearance: 'dark' as 'dark' | 'light',
  lastBackup: 0,
  inputs: [] as Input[],
  ready: false,
  bibleReady: false,
  bibleError: '',
});

/** Loads the bundled KJV once; flips app.bibleReady so scripture items re-render. */
export function ensureBible() {
  if (app.bibleReady) return Promise.resolve();
  return loadBible().then(() => { app.bibleReady = true; app.bibleError = ''; }, e => { app.bibleError = (e as Error).message; });
}

const SETTINGS = ['defaultThemeId', 'appearance', 'fade', 'streamStyle', 'lastBackup'] as const;

export async function load() {
  await db.persist();
  const [songs, media, themes, schedule, settings] = await Promise.all([
    db.getAll<Song>('songs'), db.getAll<MediaItem>('media'), db.getAll<Theme>('themes'),
    db.get<ScheduleItem[]>('kv', 'schedule'), db.get<Record<string, unknown>>('kv', 'settings'),
  ]);
  app.songs = songs.sort(songOrder);
  app.media = media.map(({ blob: _, ...m }) => m);
  if (!themes.length) { await db.putMany('themes', STARTER_THEMES); app.themes = STARTER_THEMES; } else app.themes = themes;
  app.schedule = schedule ?? [];
  app.selectedId = app.schedule[0]?.id ?? null;
  Object.assign(app, settings ?? {});
  app.ready = true;
  if (app.schedule.some(i => i.ref.kind === 'scripture')) ensureBible();
}

const songOrder = (a: Song, b: Song) => (a.book ?? '').localeCompare(b.book ?? '') || (a.number ?? 1e9) - (b.number ?? 1e9) || a.title.localeCompare(b.title);
export const saveSettings = () => db.put('kv', Object.fromEntries(SETTINGS.map(k => [k, app[k]])), 'settings');
const saveSchedule = () => db.put('kv', $state.snapshot(app.schedule), 'schedule');

// ---------- backup ----------
export async function mediaBytes() { return (await db.getAll<MediaItem>('media')).reduce((n, m) => n + m.blob.size, 0); }

export async function makeBackupFile(includeMedia: boolean): Promise<Blob> {
  const media = includeMedia ? await db.getAll<MediaItem>('media') : [];
  return buildBackupBlob({
    songs: $state.snapshot(app.songs), themes: $state.snapshot(app.themes), schedule: $state.snapshot(app.schedule),
    settings: Object.fromEntries(SETTINGS.filter(k => k !== 'lastBackup').map(k => [k, app[k]])),
  }, media);
}

export async function markBackedUp() { app.lastBackup = Date.now(); await saveSettings(); }

/** merge: add backup items, replacing ones with the same id; the current service stays.
 *  replace: the library becomes exactly the backup (service and settings included). */
export async function restoreLibrary(b: Backup, mode: 'merge' | 'replace') {
  if (mode === 'replace') {
    for (const s of ['songs', 'media', 'themes'] as const) await db.clear(s);
    for (const m of app.media) forgetMedia(m.id);
  }
  await db.putMany('songs', b.songs);
  await db.putMany('themes', b.themes);
  for (const m of b.media) {
    const blob = await (await fetch(m.data)).blob();
    await db.put('media', { id: m.id, name: m.name, kind: m.kind, blob });
    forgetMedia(m.id);
  }
  if (mode === 'replace') {
    await db.put('kv', b.schedule, 'schedule');
    await db.put('kv', { ...Object.fromEntries(SETTINGS.map(k => [k, app[k]])), ...b.settings }, 'settings');
  }
  app.live = null; app.preview = null; app.black = false;
  await load();
}

// ---------- songs ----------
export async function saveSong(s: Song) {
  s.updated = Date.now();
  await db.put('songs', $state.snapshot(s));
  const i = app.songs.findIndex(x => x.id === s.id);
  if (i >= 0) app.songs[i] = s; else app.songs.push(s);
  app.songs.sort(songOrder);
}
export async function deleteSong(id: string) {
  await db.del('songs', id);
  app.songs = app.songs.filter(s => s.id !== id);
  app.schedule = app.schedule.filter(i => !(i.ref.kind === 'song' && i.ref.songId === id));
  await saveSchedule();
}
export async function importSongs(list: Omit<Song, 'id' | 'updated'>[], replaceSameNumber: boolean) {
  const key = (s: { book?: string; number?: number }) => s.number !== undefined ? `${s.book ?? ''}#${s.number}` : '';
  const existing = new Map(app.songs.filter(key).map(s => [key(s), s]));
  const out: Song[] = [];
  for (const s of list) {
    const old = existing.get(key(s));
    if (old && !replaceSameNumber) continue;
    out.push({ ...s, id: old?.id ?? uid(), updated: Date.now() });
  }
  await db.putMany('songs', out);
  const ids = new Set(out.map(s => s.id));
  app.songs = [...app.songs.filter(s => !ids.has(s.id)), ...out].sort(songOrder);
  return out.length;
}

export function searchSongs(q: string): Song[] {
  const t = q.trim().toLowerCase();
  if (!t) return app.songs;
  const num = /^(?:([a-z]+)\s*)?(\d+)$/.exec(t); // "100" or "sdah 100"
  return app.songs.filter(s =>
    num ? s.number === +num[2] && (!num[1] || (s.book ?? '').toLowerCase() === num[1])
      : s.title.toLowerCase().includes(t) || s.slides.some(x => x.text.toLowerCase().includes(t)));
}

// ---------- media ----------
export async function addMedia(files: FileList | File[]) {
  const added: MediaMeta[] = [];
  for (const f of files) {
    const kind = f.type.startsWith('video') ? 'video' : f.type.startsWith('image') ? 'image' : null;
    if (!kind) continue;
    const m = { id: uid(), name: f.name, kind } as const;
    await db.put('media', { ...m, blob: f });
    app.media.push(m); added.push(m);
  }
  return added;
}
export async function deleteMedia(id: string) {
  await db.del('media', id);
  forgetMedia(id);
  app.media = app.media.filter(m => m.id !== id);
}

// ---------- themes ----------
export const themeOf = (id?: string) => app.themes.find(t => t.id === id) ?? app.themes.find(t => t.id === app.defaultThemeId) ?? app.themes[0] ?? FALLBACK_THEME;
export async function saveTheme(t: Theme) {
  await db.put('themes', $state.snapshot(t));
  const i = app.themes.findIndex(x => x.id === t.id);
  if (i >= 0) app.themes[i] = t; else app.themes.push(t);
}
export async function deleteTheme(id: string) {
  if (app.themes.length <= 1) return;
  await db.del('themes', id);
  app.themes = app.themes.filter(t => t.id !== id);
  if (app.defaultThemeId === id) { app.defaultThemeId = app.themes[0].id; await saveSettings(); }
}

// ---------- schedule ----------
export function itemInfo(item: ScheduleItem): { title: string; slides: Slide[]; kind: string } {
  const r = item.ref;
  if (r.kind === 'song') {
    const s = app.songs.find(x => x.id === r.songId);
    return { title: s ? (s.number !== undefined ? `${s.book ? s.book + ' ' : ''}${s.number} · ${s.title}` : s.title) : 'Missing song', slides: s?.slides ?? [], kind: 'song' };
  }
  if (r.kind === 'scripture') {
    const b = app.bibleReady ? bible() : null;
    if (!b) { ensureBible(); return { title: 'Loading scripture…', slides: [], kind: 'scripture' }; }
    const vs = passage(b, r);
    return { title: `${formatVerses(r.book, vs)} · KJV`, slides: scriptureSlides(r.book, vs, r.perSlide), kind: 'scripture' };
  }
  if (r.kind === 'text') return { title: r.title, slides: r.text.split(/\n\s*\n/).map(t => t.trim()).filter(Boolean).map((text, i) => ({ label: `Slide ${i + 1}`, text })), kind: 'text' };
  const m = app.media.find(x => x.id === r.mediaId);
  return { title: m?.name ?? 'Missing media', slides: [{ label: m?.kind === 'video' ? 'Video' : 'Image', text: '' }], kind: m?.kind ?? 'image' };
}

export async function addItem(ref: ItemRef) {
  const item: ScheduleItem = { id: uid(), ref };
  app.schedule.push(item);
  app.selectedId = item.id;
  await saveSchedule();
  return item;
}
export async function updateItem(item: ScheduleItem) { const i = app.schedule.findIndex(x => x.id === item.id); if (i >= 0) app.schedule[i] = item; await saveSchedule(); }
export async function removeItem(id: string) { app.schedule = app.schedule.filter(i => i.id !== id); if (app.selectedId === id) app.selectedId = null; await saveSchedule(); }
export async function moveItem(from: number, to: number) {
  const [it] = app.schedule.splice(from, 1);
  app.schedule.splice(to, 0, it);
  await saveSchedule();
}

// ---------- show control ----------
let beforeLive = () => {};
export const onBeforeLive = (fn: () => void) => { beforeLive = fn; };

function sceneFor(item: ScheduleItem, index: number, keepBg: BgSource): Scene {
  const info = itemInfo(item), slide = info.slides[index];
  const isMedia = item.ref.kind === 'media';
  return {
    bg: isMedia ? { kind: 'media', id: (item.ref as { mediaId: string }).mediaId } : keepBg,
    // Scripture shows the reference of the verses on screen ("John 3:17 · KJV"), not the whole passage.
    text: isMedia || !slide ? null : { title: item.ref.kind === 'scripture' ? `${slide.label} · KJV` : info.title, body: slide.text, label: slide.label },
    themeId: themeOf(item.themeId).id,
    style: app.streamStyle,
    ref: { itemId: item.id, index },
  };
}

const emptyScene = (): Scene => ({ bg: null, text: null, themeId: themeOf().id, style: app.streamStyle, ref: null });

export function cue(itemId: string, index: number) {
  const item = app.schedule.find(i => i.id === itemId);
  if (!item) return;
  // A camera stays as background behind text; a media item replaces it.
  const keep = app.preview?.bg?.kind === 'input' ? app.preview.bg : null;
  app.preview = sceneFor(item, index, keep);
}

export function setLive(scene: Scene | null, transition: boolean) {
  if (transition && app.fade) beforeLive();
  app.live = scene ? structuredClone($state.snapshot(scene)) as Scene : null;
}

export function take() {
  if (!app.preview) return;
  app.black = false;
  setLive(app.preview, true);
  // Keep the next slide waiting in Preview, like an operator would.
  const r = app.live?.ref, item = r && app.schedule.find(i => i.id === r.itemId);
  if (item && r && r.index + 1 < itemInfo(item).slides.length) cue(item.id, r.index + 1);
}

export function step(d: 1 | -1) {
  const r = app.live?.ref, item = r && app.schedule.find(i => i.id === r.itemId);
  if (!item || !r) return;
  const i = r.index + d;
  if (i < 0 || i >= itemInfo(item).slides.length) return;
  setLive(sceneFor(item, i, app.live!.bg), false);
  if (i + 1 < itemInfo(item).slides.length) cue(item.id, i + 1);
}

export function setPreviewBg(bg: BgSource) { app.preview = { ...(app.preview ?? emptyScene()), bg }; }
export function sendBgLive(bg: BgSource) { setLive({ ...(app.live ?? emptyScene()), bg }, true); }
export function clearText() { if (app.live) setLive({ ...app.live, text: null, ref: null }, true); }
export function toggleBlack() { if (app.fade) beforeLive(); app.black = !app.black; }
export function setStreamStyle(s: 'full' | 'lower') {
  app.streamStyle = s;
  if (app.preview) app.preview.style = s;
  if (app.live) app.live.style = s;
  saveSettings();
}

/** Media ids currently visible in Preview or Live (including theme backgrounds), so only those videos play. */
export function mediaInUse(): Set<string> {
  const ids = new Set<string>();
  for (const s of [app.preview, app.live]) {
    if (!s) continue;
    if (s.bg?.kind === 'media') ids.add(s.bg.id);
    const t = themeOf(s.themeId);
    if (t.bg.kind === 'media') ids.add(t.bg.mediaId);
  }
  return ids;
}
