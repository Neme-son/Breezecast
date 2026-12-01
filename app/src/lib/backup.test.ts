import { describe, expect, it } from 'vitest';
import { buildBackupBlob, validateBackup } from './backup';
import { FALLBACK_THEME } from './render';

const song = { id: 's1', book: 'SDAH', number: 100, title: 'Great Is Thy Faithfulness', slides: [{ label: 'Verse 1', text: 'Great is Thy faithfulness' }], updated: 1 };
const data = {
  songs: [song],
  themes: [FALLBACK_THEME],
  schedule: [{ id: 'i1', ref: { kind: 'song' as const, songId: 's1' } }, { id: 'i2', ref: { kind: 'scripture' as const, book: 42, chapter: 3, verse: 16, endVerse: 18, perSlide: 1 } }],
  settings: { defaultThemeId: 'default', appearance: 'dark', fade: true, streamStyle: 'lower' },
};

describe('backup', () => {
  it('round-trips through the file format, media included', async () => {
    const blob = await buildBackupBlob(data, [{ id: 'm1', name: 'bg.png', kind: 'image', blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }) }]);
    const { backup, skipped } = validateBackup(JSON.parse(await blob.text()));
    expect(skipped).toBe(0);
    expect(backup.songs).toEqual([song]);
    expect(backup.themes).toEqual([FALLBACK_THEME]);
    expect(backup.schedule).toEqual(data.schedule);
    expect(backup.settings).toEqual(data.settings);
    expect(backup.media[0]).toMatchObject({ id: 'm1', kind: 'image' });
    expect(backup.media[0].data.startsWith('data:image/png;base64,')).toBe(true);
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
      schedule: [{ id: 'i', ref: { kind: 'evil' } }],
      settings: { appearance: 'purple', fade: false, injected: '<script>' },
      media: [{ id: 'm', name: 'x', kind: 'image', data: 'javascript:alert(1)' }, { id: 'm2', name: 'y', kind: 'image', data: 'data:text/html;base64,PGI+' }],
    });
    expect(backup.songs.map(s => s.id)).toEqual(['s1']);
    expect(backup.themes).toEqual([]);
    expect(backup.schedule).toEqual([]);
    expect(backup.settings).toEqual({ fade: false });
    expect(backup.media).toEqual([]);
    expect(skipped).toBe(6);
  });
});
