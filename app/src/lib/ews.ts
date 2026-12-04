// EasyWorship 2009 schedule (.ews, format v5) importer.
// Layout (verified on the SDAH files): ASCII magic, u32 item count at 0x38, fixed 1816-byte records from 0x3E
// (title first, null-terminated cp1252), then a run of length-prefixed blocks: each item's lyrics as zlib RTF,
// sometimes followed by an embedded JPEG background, which we skip.
import { rtfToParagraphs } from './rtf';
import type { Slide } from './types';

const MAGIC = 'EasyWorship Schedule File Version';
const RECORD = 1816, FIRST = 0x3e;
const MAX_ITEM = 10 * 1024 * 1024, MAX_TOTAL = 200 * 1024 * 1024; // zip-bomb guards
const cp1252 = new TextDecoder('windows-1252');

export interface ImportedSong { number?: number; title: string; book?: string; slides: Slide[] }
export interface EwsResult { songs: ImportedSong[]; declared: number; warnings: string[] }

async function inflate(data: Uint8Array, limit: number): Promise<Uint8Array> {
  const reader = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) { await reader.cancel(); throw new Error('Lyrics block too large'); }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export function splitTitle(raw: string): { number?: number; title: string } {
  // "001 - Title", "057 Title", "530arranged - Title" (all seen in the SDAH files)
  const m = /^\s*(\d{1,4})(?:\s*[-.:]\s*|\s+|[a-z]+\s*-\s*)(.+?)\s*$/i.exec(raw);
  return m ? { number: Number(m[1]), title: m[2].replace(/^"(.*)"$/, '$1') } : { title: raw.trim() };
}

const MAX_LINES = 8;

/**
 * Hymn paragraphs → slides. Blank paragraphs separate verses (files mix one-paragraph-per-line and \line styles).
 * A verse's first line may be a label: "1", "(1)", "1 First words…", "Refrain", "Chorus".
 * Leading title lines ("001 - Title", "SDAH 103", the title itself) are dropped.
 */
export function hymnSlides(paras: string[], rawTitle: string): Slide[] {
  const titleKey = norm(rawTitle), shortKey = norm(splitTitle(rawTitle).title);
  const titleLike = (l: string) => {
    const n = norm(l);
    return !n || /^\d{1,4}\s*-\s*\S/.test(l) || /^[A-Za-z]{2,6}\s*\d{1,4}$/.test(l.trim()) || n === shortKey || (n.length >= 4 && titleKey.includes(n));
  };
  // "1", "(1)", "1.", "Verse 1", "Refrain", "(Chorus):" — optionally followed by the first lyric words.
  const LABEL = /^\(?(?:verse\s*)?(\d{1,2}|refrain|chorus)\)?[.:]?(?:\s+(.*))?$/i;
  const labelOf = (k: string) => /^\d/.test(k) ? `Verse ${k}` : 'Chorus';

  // Blocks = lines separated by empty paragraphs; a bare label line inside a block also starts a new block.
  const blocks: string[][] = [[]];
  for (const p of paras) {
    if (!p) { if (blocks[blocks.length - 1].length) blocks.push([]); continue; }
    for (const line of p.split('\n').filter(Boolean)) {
      const cur = blocks[blocks.length - 1];
      if (cur.length && LABEL.test(line) && !LABEL.exec(line)![2]) blocks.push([line]);
      else cur.push(line);
    }
  }
  // Drop leading title lines ("001 - Title", "SDAH 103", the title itself), even inside the first block.
  while (blocks.length && blocks[0].length && titleLike(blocks[0][0]) && !LABEL.test(blocks[0][0])) {
    blocks[0].shift();
    if (!blocks[0].length) blocks.shift();
  }

  const slides: Slide[] = [];
  let pending = '';
  for (const lines of blocks) {
    if (!lines.length) continue;
    const m = LABEL.exec(lines[0]);
    let label = pending, body = lines;
    if (m) { label = labelOf(m[1]); body = m[2] ? [m[2], ...lines.slice(1)] : lines.slice(1); }
    if (!body.length) { pending = label; continue; } // label on its own: applies to the next block
    pending = '';
    const base = label || `Slide ${slides.length + 1}`;
    const half = Math.ceil(body.length / 2);
    const parts = body.length > MAX_LINES ? [body.slice(0, half), body.slice(half)] : [body];
    parts.forEach((part, k) => slides.push({ label: base + (k ? ' (cont.)' : ''), text: part.join('\n') }));
  }
  // Unnumbered verses: a first verse before "Verse 2" is verse 1; a hymn with no numbers at all gets Verse 1, 2, 3…
  if (slides[0]?.label === 'Slide 1' && slides.some(s => s.label === 'Verse 2'))
    for (const s of slides) if (s.label === 'Slide 1' || s.label === 'Slide 1 (cont.)') s.label = s.label.replace('Slide', 'Verse');
  if (!slides.some(s => s.label.startsWith('Verse'))) {
    let v = 0;
    for (const s of slides) if (s.label.startsWith('Slide')) s.label = s.label.endsWith('(cont.)') ? `Verse ${v} (cont.)` : `Verse ${++v}`;
  }
  return slides;
}

export async function parseEws(buf: ArrayBuffer, fileName = ''): Promise<EwsResult> {
  const d = new Uint8Array(buf), view = new DataView(buf);
  const head = cp1252.decode(d.subarray(0, 40));
  if (!head.startsWith(MAGIC)) throw new Error('This isn’t a supported hymn file (.ews).');
  const version = parseInt(head.slice(MAGIC.length), 10);
  if (version !== 5) throw new Error(`This .ews file uses format version ${version}, which isn’t supported yet.`);
  if (d.length < FIRST) throw new Error('File is truncated.');

  const declared = view.getUint32(0x38, true);
  const recordsEnd = FIRST + declared * RECORD;
  if (declared > 5000 || recordsEnd > d.length) throw new Error('File header is damaged.');

  const book = /^([A-Za-z]{2,10})\b/.exec(fileName)?.[1]?.toUpperCase();
  const warnings: string[] = [];
  const songs: ImportedSong[] = [];
  let pos = recordsEnd, total = 0;
  while (pos + 4 <= d.length) {
    const len = view.getUint32(pos, true);
    if (pos + 4 + len > d.length) { warnings.push('File ends early; some items may be missing.'); break; }
    let blk = d.subarray(pos + 4, pos + 4 + len);
    pos += 4 + len;
    if (blk[0] !== 0x78) continue; // not zlib: embedded background image
    const t = blk.length - 10; // 10-byte trailer 'QK\x03\x04' + sizes after the zlib stream
    if (t > 0 && blk[t] === 0x51 && blk[t + 1] === 0x4b && blk[t + 2] === 3 && blk[t + 3] === 4) blk = blk.subarray(0, t);

    const i = songs.length;
    const rec = d.subarray(FIRST + i * RECORD, FIRST + i * RECORD + 256);
    const nul = rec.indexOf(0);
    const rawTitle = i < declared ? cp1252.decode(rec.subarray(0, nul < 0 ? rec.length : nul)).trim() : `Item ${i + 1}`;
    try {
      const raw = await inflate(blk, MAX_ITEM);
      total += raw.length;
      if (total > MAX_TOTAL) throw new Error('File expands too large.');
      const paras = rtfToParagraphs(cp1252.decode(raw));
      const slides = hymnSlides(paras, rawTitle);
      songs.push({ ...splitTitle(rawTitle), book, slides });
      if (!slides.length) warnings.push(`"${rawTitle}" has no lyrics.`);
    } catch (e) {
      if ((e as Error).message === 'File expands too large.') throw e;
      songs.push({ ...splitTitle(rawTitle), book, slides: [] });
      warnings.push(`"${rawTitle}" could not be read.`);
    }
  }
  if (songs.length !== declared) warnings.push(`File says ${declared} items; found ${songs.length}.`);

  const nums = songs.map(s => s.number).filter((n): n is number => n !== undefined).sort((a, b) => a - b);
  if (nums.length >= 2) {
    const missing: number[] = [];
    for (let n = nums[0]; n <= nums[nums.length - 1] && missing.length < 20; n++) if (!nums.includes(n)) missing.push(n);
    if (missing.length) warnings.push(`Numbers missing from this file: ${missing.join(', ')}.`);
  }
  return { songs, declared, warnings };
}
