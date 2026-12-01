import { describe, expect, it } from 'vitest';
import { buildBackupBlob, validateBackup } from './backup';
import { FALLBACK_THEME } from './render';

const song = { id: 's1', book: 'SDAH', number: 108, title: 'Amazing Grace', slides: [{ label: 'Verse 1', text: 'Amazing grace! How sweet the sound' }], updated: 1 };
const items = [
  { id: 'i1', ref: { kind: 'song' as const, songId: 's1' }, segment: 'Worship', lead: 'Choir', notes: 'All verses', length: 240 },
  { id: 'i2', ref: { kind: 'scripture' as const, book: 42, chapter: 3, verse: 16, endVerse: 18, perSlide: 1 }, segment: 'The Word' },
];
const data = {
  songs: [song],
  themes: [FALLBACK_THEME],
  services: [{ id: 'sv1', name: 'Sabbath Worship', date: '2026-12-06', time: '09:00', status: 'ready' as const, items }],
  settings: {
    defaultThemeId: 'default', appearance: 'dark', fade: true, streamStyle: 'lower',
    lowerThird: { template: 'split', bg: '#930031', box: '#FFFFFF', accent: '#FFA500', text: '#FFFFFF', position: 'left', margin: 6 },
    ticker: { messages: ['Youth night Friday'], label: 'NOTICES', speed: 80, bg: '#930031', text: '#FFFFFF', labelBg: '#FFA500', position: 'bottom', onProjector: true, onStream: false, separator: '•' },
  },
};
const strip = (o: object) => JSON.parse(JSON.stringify(o)); // undefined fields vanish in a real file too

describe('backup', () => {
  it('round-trips through the file format, media included', async () => {
    const blob = await buildBackupBlob(data, [{ id: 'm1', name: 'bg.png', kind: 'image', blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }) }]);
    const { backup, skipped } = validateBackup(JSON.parse(await blob.text()));
    expect(skipped).toBe(0);
    expect(backup.songs).toEqual([song]);
    expect(backup.themes).toEqual([FALLBACK_THEME]);
    expect(strip(backup.services)).toEqual(data.services);
    expect(backup.settings).toEqual(data.settings);
    expect(backup.media[0]).toMatchObject({ id: 'm1', kind: 'image' });
    expect(backup.media[0].data.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('turns an older single-schedule backup into one service', () => {
    const { backup } = validateBackup({ app: 'BreezeCast', format: 1, schedule: [{ id: 'i1', ref: { kind: 'song', songId: 's1' } }] });
    expect(backup.services).toHaveLength(1);
    expect(backup.services[0].items.map(i => i.id)).toEqual(['i1']);
  });

  it('rejects files that are not BreezeCast backups or from another version', () => {
    expect(() => validateBackup({ hello: 1 })).toThrow(/not a BreezeCast backup/);
    expect(() => validateBackup({ app: 'BreezeCast', format: 99 })).toThrow(/newer version/);
  });

  it('drops bad entries instead of trusting them', () => {
    const { backup, skipped } = validateBackup({
      app: 'BreezeCast', format: 1,
      songs: [song, { id: 'x', title: 7, slides: [] }, { id: 'y', title: 'ok', slides: [{ label: 'a', text: 'x'.repeat(30_000) }] }],
      themes: [{ ...FALLBACK_THEME, color: 'red;background:url(x)' }],
      services: [{ id: 'sv', name: 'S', date: 'not-a-date', time: '9:00', items: [] }, { id: 'sv2', name: 'S2', date: '2026-01-01', time: '9:00', items: [{ id: 'i', ref: { kind: 'evil' } }] }],
      settings: { appearance: 'purple', fade: false, injected: '<script>', ticker: { messages: ['x'], label: 'L', speed: 9999 } },
      media: [{ id: 'm', name: 'x', kind: 'image', data: 'javascript:alert(1)' }, { id: 'm2', name: 'y', kind: 'image', data: 'data:text/html;base64,PGI+' }],
    });
    expect(backup.songs.map(s => s.id)).toEqual(['s1']);
    expect(backup.themes).toEqual([]);
    expect(backup.services.map(s => [s.id, s.items.length])).toEqual([['sv2', 0]]);
    expect(backup.settings).toEqual({ fade: false });
    expect(backup.media).toEqual([]);
    expect(skipped).toBe(7);
  });
});
