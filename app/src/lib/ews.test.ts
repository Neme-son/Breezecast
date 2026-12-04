import { describe, expect, it } from 'vitest';
import { deflateSync } from 'node:zlib';
import { existsSync, readFileSync } from 'node:fs';
import { hymnSlides, parseEws, splitTitle } from './ews';
import { rtfToParagraphs } from './rtf';

const RTF = String.raw`{\rtf1\ansi{\fonttbl{\f0 Arial;}}{\*\pnseclvl1\pnucrm{\pntxta{.}}}{\pard\plain\f1 001 - Praise to the Lord\par
\par
1\par
Praise to the Lord,\line The Almighty\par
\par
Refrain\par
O come let us adore\'92 Him\line Christ the Lord\u8217?s\par
2\par
Second verse\par}}`;

function ewsFile(items: { title: string; rtf: string; jpeg?: boolean }[]): ArrayBuffer {
  const head = new Uint8Array(0x3e + items.length * 1816);
  head.set(new TextEncoder().encode('EasyWorship Schedule File Version    5'));
  new DataView(head.buffer).setUint32(0x38, items.length, true);
  items.forEach((it, i) => head.set(new TextEncoder().encode(it.title), 0x3e + i * 1816));
  const blocks: Uint8Array[] = [head];
  for (const it of items) {
    const z = deflateSync(Buffer.from(it.rtf, 'latin1'));
    const blk = new Uint8Array(4 + z.length + 10);
    new DataView(blk.buffer).setUint32(0, z.length + 10, true);
    blk.set(z, 4); blk.set([0x51, 0x4b, 3, 4], 4 + z.length);
    blocks.push(blk);
    if (it.jpeg) { const j = new Uint8Array(4 + 6); new DataView(j.buffer).setUint32(0, 6, true); j.set([0xff, 0xd8, 0xff, 0xe0, 0, 0], 4); blocks.push(j); }
  }
  const out = new Uint8Array(blocks.reduce((n, b) => n + b.length, 0));
  let o = 0; for (const b of blocks) { out.set(b, o); o += b.length; }
  return out.buffer;
}

describe('splitTitle variants', () => {
  it('reads numbers without a dash', () => {
    expect(splitTitle('057 Now All the Woods Are Sleeping')).toEqual({ number: 57, title: 'Now All the Woods Are Sleeping' });
    expect(splitTitle('417   O Solemn Thought')).toEqual({ number: 417, title: 'O Solemn Thought' });
    expect(splitTitle('530arraanged - It Is Well With My Soul')).toEqual({ number: 530, title: 'It Is Well With My Soul' });
    expect(splitTitle('10,000 Reasons')).toEqual({ title: '10,000 Reasons' });
  });
});

describe('rtf', () => {
  it('keeps paragraphs and line breaks, drops tables and \\* groups, decodes escapes', () => {
    const p = rtfToParagraphs(RTF);
    expect(p[0]).toBe('001 - Praise to the Lord');
    expect(p).toContain('Praise to the Lord,\nThe Almighty');
    expect(p).toContain('O come let us adore’ Him\nChrist the Lord’s');
    expect(p.join(' ')).not.toMatch(/Arial|pnseclvl/);
  });
});

describe('ews', () => {
  it('splits titles', () => {
    expect(splitTitle('001 - Praise to the Lord')).toEqual({ number: 1, title: 'Praise to the Lord' });
    expect(splitTitle('004 - "Praise My Soul, the King of Heaven"').title).toBe('Praise My Soul, the King of Heaven');
  });

  it('turns hymn paragraphs into labelled slides', () => {
    const s = hymnSlides(rtfToParagraphs(RTF), '001 - Praise to the Lord');
    expect(s.map(x => x.label)).toEqual(['Verse 1', 'Chorus', 'Verse 2']);
  });

  it('parses a synthetic file, skipping embedded images', async () => {
    const r = await parseEws(ewsFile([{ title: '001 - Praise to the Lord', rtf: RTF, jpeg: true }, { title: '003 - Third', rtf: RTF }]), 'SDAH 001-100.ews');
    expect(r.songs.map(s => [s.number, s.title, s.book, s.slides.length])).toEqual([[1, 'Praise to the Lord', 'SDAH', 3], [3, 'Third', 'SDAH', 3]]);
    expect(r.warnings).toContain('Numbers missing from this file: 2.');
  });

  it('rejects other files', async () => {
    await expect(parseEws(new TextEncoder().encode('hello world').buffer)).rejects.toThrow(/supported hymn file/);
  });

  // Runs only where the real hymn files exist (never committed: copyrighted).
  // Set BREEZECAST_SAMPLE_EWS to the full path of "SDAH 001-100.ews" to enable it.
  const real = process.env.BREEZECAST_SAMPLE_EWS ?? '';
  it.runIf(!!real && existsSync(real))('reads the real SDAH 001-100 file', async () => {
    const b = readFileSync(real);
    const r = await parseEws(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), 'SDAH 001-100.ews');
    expect(r.songs.length).toBe(99);
    expect(r.songs[0].title).toBe('Praise to the Lord');
    expect(r.songs[0].slides[0].label).toBe('Verse 1');
    expect(r.songs.filter(s => s.slides.length === 0)).toEqual([]);
  });
});
