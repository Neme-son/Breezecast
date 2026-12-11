// App + show state for the web build. The main window owns it and broadcasts Live to the projector and stage windows.
// Shortcut: in the Tauri build this moves to the Rust core (ARCHITECTURE §4).
import * as db from './db';
import { FALLBACK_THEME } from './render';
import { forgetMedia } from './media';
import { bible, loadBible, passage, scriptureSlides, formatVerses } from './scripture';
import { buildBackupBlob, type Backup } from './backup';
import type { BgSource, ItemRef, LowerThird, MediaItem, NameTag, Scene, ScheduleItem, Service, Slide, Song, Theme, Ticker } from './types';
import { SEGMENTS, uid } from './types';

export interface Input { id: string; name: string; kind: 'camera' | 'screen'; el: HTMLVideoElement; stream: MediaStream; lost: boolean; stop?: () => void }
export type MediaMeta = Omit<MediaItem, 'blob'>;
export type Page = 'studio' | 'planner' | 'hymns' | 'bible' | 'media' | 'backgrounds' | 'recordings' | 'settings';

const STARTER_THEMES: Theme[] = [
  FALLBACK_THEME,
  { ...FALLBACK_THEME, id: 'sunrise', name: 'Sunrise', bg: { kind: 'gradient', from: '#930031', to: '#FFA500', angle: 120 } },
  { ...FALLBACK_THEME, id: 'midnight', name: 'Midnight', bg: { kind: 'color', color: '#05070D' } },
  { ...FALLBACK_THEME, id: 'sky', name: 'Sky', bg: { kind: 'gradient', from: '#12325C', to: '#BEDEFF', angle: 160 } },
  { ...FALLBACK_THEME, id: 'clean', name: 'Clean White', bg: { kind: 'color', color: '#FFFFFF' }, color: '#14161B', shadow: false },
];

export const DEFAULT_LOWER_THIRD: LowerThird = { template: 'split', bg: '#930031', box: '#FFFFFF', accent: '#FFA500', text: '#FFFFFF', position: 'left', margin: 6 };
export const DEFAULT_TICKER: Ticker = { messages: ['Welcome to our first-time guests!'], label: 'NOTICES', speed: 80, bg: '#930031', text: '#FFFFFF', labelBg: '#FFA500', position: 'bottom', onProjector: true, onStream: true, separator: '•' };
const DEFAULT_LENGTH: Record<string, number> = { song: 240, scripture: 120, text: 120, media: 60 };

export const app = $state({
  page: 'studio' as Page,
  songs: [] as Song[],
  media: [] as MediaMeta[],
  themes: [] as Theme[],
  services: [] as Service[],
  activeServiceId: '',
  selectedId: null as string | null,
  preview: null as Scene | null,
  live: null as Scene | null,
  black: false,
  fade: true,
  streamStyle: 'lower' as 'full' | 'lower',
  defaultThemeId: 'default',
  appearance: 'light' as 'dark' | 'light',
  lastBackup: 0,
  firstRunDone: false,
  hymnsSeeded: false,
  lowerThird: { ...DEFAULT_LOWER_THIRD } as LowerThird,
  nameTag: { line1: '', line2: '' } as NameTag,
  nameTagOn: false,
  ticker: { ...DEFAULT_TICKER } as Ticker,
  tickerOn: false,
  sessions: [] as StudioSession[],
  sessionId: '',
  dockLayout: freshLayout(),
  monitorSize: 34, // monitor height, % of the window
  stageMessage: '',
  projectorOpen: false,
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

const SETTINGS = ['defaultThemeId', 'appearance', 'fade', 'streamStyle', 'lastBackup', 'activeServiceId', 'firstRunDone', 'hymnsSeeded', 'lowerThird', 'nameTag', 'ticker', 'nameTagOn', 'tickerOn', 'stageMessage', 'sessions', 'sessionId', 'dockLayout', 'monitorSize'] as const;

// ---------- sessions: a whole saved setup ("Sabbath morning", "Wedding") ----------
// A session keeps its own running order (a service) and the Studio look: overlays, text style, background, panel layout.
const SETUP = ['lowerThird', 'nameTag', 'nameTagOn', 'ticker', 'tickerOn', 'streamStyle', 'fade', 'defaultThemeId', 'dockLayout', 'monitorSize'] as const;
export type StudioSetup = { [K in typeof SETUP[number]]: (typeof app)[K] };
export interface StudioSession { id: string; name: string; serviceId: string; setup: StudioSetup; updated: number }
export const studioSetup = (): StudioSetup => $state.snapshot(Object.fromEntries(SETUP.map(k => [k, app[k]]))) as StudioSetup;
const defaultSetup = (): StudioSetup => ({
  lowerThird: { ...DEFAULT_LOWER_THIRD }, nameTag: { line1: '', line2: '' }, nameTagOn: false,
  ticker: { ...DEFAULT_TICKER, messages: [...DEFAULT_TICKER.messages] }, tickerOn: false,
  streamStyle: 'lower', fade: true, defaultThemeId: app.defaultThemeId, dockLayout: freshLayout(), monitorSize: 34,
});
export const currentSession = () => app.sessions.find(s => s.id === app.sessionId);
const sessionName = (name: string, fallback: string) => name.trim().slice(0, 80) || fallback;

/** Starts a blank session: an empty running order and the default Studio look. */
export async function newSession(name: string) {
  const svc = newService(sessionName(name, 'New session'));
  app.services.push(svc);
  const s: StudioSession = { id: uid(), name: svc.name, serviceId: svc.id, setup: defaultSetup(), updated: Date.now() };
  app.sessions.push(s);
  await openSession(s.id);
}
/** Saves what is set up now (running order and look) as a new session, and keeps working in it. */
export function saveSessionAs(name: string) {
  const s: StudioSession = { id: uid(), name: sessionName(name, activeService().name), serviceId: app.activeServiceId, setup: studioSetup(), updated: Date.now() };
  app.sessions.push(s); app.sessionId = s.id;
}
/** Brings back everything the session was saved with. Changes made afterwards save into it automatically. */
export async function openSession(id: string) {
  const s = app.sessions.find(x => x.id === id);
  if (!s) return;
  app.sessionId = id;
  Object.assign(app, { ...defaultSetup(), ...structuredClone($state.snapshot(s.setup)) });
  if (!validLayout(app.dockLayout)) app.dockLayout = freshLayout();
  if (!app.services.some(v => v.id === s.serviceId)) { const svc = newService(s.name); app.services.push(svc); s.serviceId = svc.id; }
  app.preview = null;
  await openService(s.serviceId);
}
export function deleteSession(id: string) {
  app.sessions = app.sessions.filter(s => s.id !== id);
  if (app.sessionId === id) app.sessionId = '';
}
/** One file with the running order, the hymns, backgrounds and media it uses, and the Studio look. */
export async function makeSessionFile(): Promise<{ blob: Blob; name: string }> {
  const svc = $state.snapshot(activeService()) as Service, setup = studioSetup();
  const name = currentSession()?.name ?? svc.name;
  const songIds = new Set(svc.items.flatMap(i => i.ref.kind === 'song' ? [i.ref.songId] : []));
  const themeIds = new Set([setup.defaultThemeId, ...svc.items.flatMap(i => i.themeId ? [i.themeId] : [])]);
  const themes = app.themes.filter(t => themeIds.has(t.id));
  const mediaIds = new Set([...svc.items.flatMap(i => i.ref.kind === 'media' ? [i.ref.mediaId] : []), ...themes.flatMap(t => t.bg.kind === 'media' ? [t.bg.mediaId] : [])]);
  const media = (await db.getAll<MediaItem>('media')).filter(m => mediaIds.has(m.id));
  const blob = await buildBackupBlob({
    songs: $state.snapshot(app.songs.filter(x => songIds.has(x.id))), themes: $state.snapshot(themes), services: [svc],
    settings: setup, session: { name },
  }, media);
  return { blob, name };
}
/** Adds a session file's running order, hymns, backgrounds and media here, then opens it as a new session. */
export async function importSession(b: Backup) {
  if (!b.session || b.services.length !== 1) throw new Error('This file is a full backup, not a session. Open it from Backup & restore instead.');
  // Hymns this PC already has (same book and number) are reused rather than duplicated.
  const key = (s: { book?: string; number?: number }) => s.number !== undefined ? `${s.book ?? ''}#${s.number}` : '';
  const have = new Map(app.songs.filter(key).map(s => [key(s), s.id]));
  const songMap = new Map<string, string>();
  const songs = b.songs.filter(s => { const id = have.get(key(s)) ?? (app.songs.some(x => x.id === s.id) ? s.id : ''); if (id) songMap.set(s.id, id); return !id; });
  const svc: Service = { ...b.services[0], id: uid(), items: b.services[0].items.map(i => ({ ...i, id: uid(), ref: i.ref.kind === 'song' ? { ...i.ref, songId: songMap.get(i.ref.songId) ?? i.ref.songId } : i.ref })) };
  // Backgrounds and media already here are kept as they are, never overwritten.
  const themes = b.themes.filter(t => !app.themes.some(x => x.id === t.id));
  const media = b.media.filter(m => !app.media.some(x => x.id === m.id));
  await restoreLibrary({ ...b, songs, themes, media, services: [svc], settings: {} }, 'merge');
  const setup = Object.fromEntries(SETUP.filter(k => k in b.settings).map(k => [k, b.settings[k]])) as Partial<StudioSetup>;
  let name = b.session.name;
  for (let n = 2; app.sessions.some(x => x.name === name); n++) name = `${b.session.name} (${n})`; // keep names distinct
  const s: StudioSession = { id: uid(), name, serviceId: svc.id, setup: { ...defaultSetup(), ...setup }, updated: Date.now() };
  app.sessions.push(s);
  await openSession(s.id);
  return s.name;
}

import { nextSabbath } from './dates';
import { freshLayout, validLayout } from './docks';
export const DEFAULT_SERVICE_NAME = 'Sabbath Worship';
export const newService = (name = DEFAULT_SERVICE_NAME, date = nextSabbath(), time = '09:00', items: ScheduleItem[] = []): Service => ({ id: uid(), name, date, time, status: 'draft', items });

export async function load() {
  await db.persist();
  const [songs, media, themes, services, oldSchedule, settings] = await Promise.all([
    db.getAll<Song>('songs'), db.getAll<MediaItem>('media'), db.getAll<Theme>('themes'),
    db.get<Service[]>('kv', 'services'), db.get<ScheduleItem[]>('kv', 'schedule'), db.get<Record<string, unknown>>('kv', 'settings'),
  ]);
  app.songs = songs.sort(songOrder);
  app.media = media.map(({ blob: _, ...m }) => m);
  if (!themes.length) { await db.putMany('themes', STARTER_THEMES); app.themes = STARTER_THEMES; } else app.themes = themes;
  Object.assign(app, settings ?? {});
  app.lowerThird = { ...DEFAULT_LOWER_THIRD, ...app.lowerThird };
  app.ticker = { ...DEFAULT_TICKER, ...app.ticker };
  if (!validLayout(app.dockLayout)) app.dockLayout = freshLayout();
  // First run of this version: the old single schedule becomes the first service.
  app.services = services?.length ? services : [newService(DEFAULT_SERVICE_NAME, nextSabbath(), '09:00', oldSchedule ?? [])];
  // The old built-in default was "Sunday Worship"; rename it once.
  const renamed = app.services.filter(s => s.name === 'Sunday Worship');
  renamed.forEach(s => (s.name = DEFAULT_SERVICE_NAME));
  if (!app.services.some(s => s.id === app.activeServiceId)) app.activeServiceId = app.services[0].id;
  if (!services?.length || renamed.length) await saveServices();
  app.selectedId = orderedItems()[0]?.id ?? null;
  app.ready = true;
  if (!app.hymnsSeeded) seedHymns(); // not awaited: the app is usable while 674 hymns load
  if (app.services.some(s => s.items.some(i => i.ref.kind === 'scripture'))) ensureBible();
}

const songOrder = (a: Song, b: Song) => (a.book ?? '').localeCompare(b.book ?? '') || (a.number ?? 1e9) - (b.number ?? 1e9) || a.title.localeCompare(b.title);
export const saveSettings = () => db.put('kv', $state.snapshot(Object.fromEntries(SETTINGS.map(k => [k, app[k]]))), 'settings');
export const saveServices = () => db.put('kv', $state.snapshot(app.services), 'services');

// ---------- services ----------
export const activeService = (): Service => app.services.find(s => s.id === app.activeServiceId) ?? app.services[0];
const segIndex = (s?: string) => { const i = SEGMENTS.indexOf((s ?? 'Worship') as typeof SEGMENTS[number]); return i < 0 ? 1 : i; };
/** Items in running order: grouped by segment, keeping their order inside each segment. */
export const orderedItems = (svc: Service | undefined = activeService()): ScheduleItem[] =>
  svc ? svc.items.map((it, i) => ({ it, i })).sort((a, b) => segIndex(a.it.segment) - segIndex(b.it.segment) || a.i - b.i).map(x => x.it) : [];
export const itemLength = (it: ScheduleItem) => it.length ?? DEFAULT_LENGTH[it.ref.kind] ?? 120;
/** Start time ("9:08") of every item, counted from the service start. */
export function itemTimes(svc: Service): Map<string, string> {
  const [h, m] = svc.time.split(':').map(Number);
  let t = (h || 0) * 3600 + (m || 0) * 60;
  const out = new Map<string, string>();
  for (const it of orderedItems(svc)) { out.set(it.id, `${Math.floor(t / 3600) % 24}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}`); t += itemLength(it); }
  return out;
}
export const fmtLength = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export async function createService(name: string, date: string, time: string, copyFrom?: Service) {
  const s = newService(name, date, time, copyFrom ? structuredClone($state.snapshot(copyFrom.items)).map(i => ({ ...i, id: uid() })) : []);
  app.services.push(s);
  await openService(s.id);
  return s;
}
export async function updateService(id: string, fields: Partial<Omit<Service, 'id' | 'items'>>) {
  const s = app.services.find(x => x.id === id); if (!s) return;
  Object.assign(s, fields); await saveServices();
}
export async function deleteService(id: string) {
  if (app.services.length <= 1) return;
  app.services = app.services.filter(s => s.id !== id);
  if (app.activeServiceId === id) await openService(app.services[0].id);
  await saveServices();
}
export async function openService(id: string) {
  app.activeServiceId = id;
  app.selectedId = orderedItems()[0]?.id ?? null;
  await saveSettings();
}

// ---------- backup ----------
export async function mediaBytes() { return (await db.getAll<MediaItem>('media')).reduce((n, m) => n + m.blob.size, 0); }

export async function makeBackupFile(includeMedia: boolean): Promise<Blob> {
  const media = includeMedia ? await db.getAll<MediaItem>('media') : [];
  return buildBackupBlob({
    songs: $state.snapshot(app.songs), themes: $state.snapshot(app.themes), services: $state.snapshot(app.services),
    settings: $state.snapshot(Object.fromEntries(SETTINGS.filter(k => k !== 'lastBackup').map(k => [k, app[k]]))),
  }, media);
}

export async function markBackedUp() { app.lastBackup = Date.now(); await saveSettings(); }

/** merge: add backup items, replacing ones with the same id; current services stay.
 *  replace: the library becomes exactly the backup (services and settings included). */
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
    await db.put('kv', b.services, 'services');
    await db.put('kv', { ...$state.snapshot(Object.fromEntries(SETTINGS.map(k => [k, app[k]]))), ...b.settings }, 'settings');
  } else if (b.services.length) {
    const ids = new Set(app.services.map(s => s.id));
    await db.put('kv', [...$state.snapshot(app.services), ...b.services.filter(s => !ids.has(s.id))], 'services');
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
  for (const s of app.services) s.items = s.items.filter(i => !(i.ref.kind === 'song' && i.ref.songId === id));
  await saveServices();
}
/** Adds the built-in SDAH hymnal once. Hymns already in the library (same number) are kept; deleted ones stay deleted. */
async function seedHymns() {
  try {
    const r = await fetch('/hymns/sdah.json');
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    await importSongs((await r.json()) as Omit<Song, 'id' | 'updated'>[], false);
    app.hymnsSeeded = true;
  } catch (e) { console.warn('Built-in hymns not loaded; will retry next start', e); }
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

// ---------- service items ----------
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

const findItem = (id: string) => activeService()?.items.find(i => i.id === id);

export async function addItem(ref: ItemRef, segment?: string) {
  const svc = activeService();
  const last = orderedItems(svc).at(-1);
  const item: ScheduleItem = { id: uid(), ref, segment: segment ?? last?.segment ?? (ref.kind === 'scripture' ? 'The Word' : 'Worship') };
  svc.items.push(item);
  app.selectedId = item.id;
  await saveServices();
  return item;
}
export async function updateItem(item: ScheduleItem) {
  const svc = activeService(); const i = svc.items.findIndex(x => x.id === item.id);
  if (i >= 0) svc.items[i] = item;
  await saveServices();
}
export async function removeItem(id: string) {
  const svc = activeService(); svc.items = svc.items.filter(i => i.id !== id);
  if (app.selectedId === id) app.selectedId = null;
  await saveServices();
}
/** Move an item into a segment, before another item (or to the end of that segment). */
export async function moveItem(id: string, segment: string, beforeId: string | null) {
  const svc = activeService();
  const from = svc.items.findIndex(i => i.id === id); if (from < 0) return;
  const [it] = svc.items.splice(from, 1);
  it.segment = segment;
  let to = beforeId ? svc.items.findIndex(i => i.id === beforeId) : -1;
  if (to < 0) { const lastInSeg = svc.items.map(i => i.segment ?? 'Worship').lastIndexOf(segment); to = lastInSeg + 1; if (lastInSeg < 0) to = svc.items.length; }
  svc.items.splice(to, 0, it);
  await saveServices();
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
  const item = findItem(itemId);
  if (!item) return;
  // A camera stays as background behind text; a media item replaces it.
  const keep = app.preview?.bg?.kind === 'input' ? app.preview.bg : null;
  app.preview = sceneFor(item, index, keep);
}

/** Text taken off Live by Clear / the eye toggle, so the same slide can be shown again. */
export const hiddenText = $state({ text: null as Scene['text'], ref: null as Scene['ref'] });

export function setLive(scene: Scene | null, transition: boolean) {
  if (transition && app.fade) beforeLive();
  if (scene?.text) hiddenText.text = null; // new words on Live: nothing to bring back
  app.live = scene ? structuredClone($state.snapshot(scene)) as Scene : null;
}

export function take() {
  if (!app.preview) return;
  app.black = false;
  setLive(app.preview, true);
  // Keep the next slide waiting in Preview, like an operator would.
  const r = app.live?.ref, item = r && findItem(r.itemId);
  if (item && r && r.index + 1 < itemInfo(item).slides.length) cue(item.id, r.index + 1);
}

export function step(d: 1 | -1) {
  const r = app.live?.ref, item = r && findItem(r.itemId);
  if (!item || !r) return;
  const i = r.index + d;
  if (i < 0 || i >= itemInfo(item).slides.length) return;
  setLive(sceneFor(item, i, app.live!.bg), false);
  if (i + 1 < itemInfo(item).slides.length) cue(item.id, i + 1);
}

/** Text of the slide after the live one, for the stage display. */
export function nextSlide(): { label: string; text: string } | null {
  const r = app.live?.ref, item = r && findItem(r.itemId);
  const s = item && r ? itemInfo(item).slides[r.index + 1] : undefined;
  return s ? { label: s.label, text: s.text } : null;
}

export function setPreviewBg(bg: BgSource) { app.preview = { ...(app.preview ?? emptyScene()), bg }; }
export function sendBgLive(bg: BgSource) { setLive({ ...(app.live ?? emptyScene()), bg }, true); }
export function clearText() {
  if (!app.live?.text) return;
  const { text, ref } = app.live;
  setLive({ ...app.live, text: null, ref: null }, true);
  hiddenText.text = text; hiddenText.ref = ref;
}
/** Hide the words on Live, or show the hidden ones again. */
export function toggleText() {
  if (app.live?.text) return clearText();
  if (app.live && hiddenText.text) setLive({ ...app.live, text: hiddenText.text, ref: hiddenText.ref }, true);
}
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
