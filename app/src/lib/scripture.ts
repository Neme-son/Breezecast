// Bible references, passages and word search. KJV is bundled (public domain) and loaded on first use.
import type { Slide } from './types';

export interface Bible { name: string; abbrev: string; licence: string; books: { name: string; chapters: string[][] }[] }
export interface Ref { book: number; chapter: number; verse?: number; endChapter?: number; endVerse?: number }

export const BOOKS = [
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth', '1 Samuel', '2 Samuel',
  '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra', 'Nehemiah', 'Esther', 'Job', 'Psalms', 'Proverbs',
  'Ecclesiastes', 'Song of Solomon', 'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos',
  'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi', 'Matthew',
  'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians', 'Philippians',
  'Colossians', '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews', 'James', '1 Peter',
  '2 Peter', '1 John', '2 John', '3 John', 'Jude', 'Revelation',
];

// Short forms that are not simple prefixes of the book name (or that a prefix would get wrong).
const ALIASES: Record<string, string> = {
  jn: 'John', jhn: 'John', mt: 'Matthew', mk: 'Mark', mrk: 'Mark', lk: 'Luke', jas: 'James', jm: 'James',
  rm: 'Romans', dt: 'Deuteronomy', jb: 'Job', jl: 'Joel', jdg: 'Judges', jdgs: 'Judges', jude: 'Jude',
  ps: 'Psalms', psa: 'Psalms', psalm: 'Psalms', pss: 'Psalms', pslm: 'Psalms', pr: 'Proverbs', prv: 'Proverbs',
  sos: 'Song of Solomon', song: 'Song of Solomon', songs: 'Song of Solomon', songofsongs: 'Song of Solomon', canticles: 'Song of Solomon',
  ezk: 'Ezekiel', php: 'Philippians', phil: 'Philippians', phm: 'Philemon', philem: 'Philemon', ti: 'Titus',
  qoh: 'Ecclesiastes', ec: 'Ecclesiastes', eccl: 'Ecclesiastes', re: 'Revelation', rev: 'Revelation', revelations: 'Revelation',
  am: 'Amos', na: 'Nahum', hb: 'Habakkuk', zp: 'Zephaniah', hg: 'Haggai', zc: 'Zechariah', ml: 'Malachi', ob: 'Obadiah',
};

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export function findBook(raw: string): number {
  let s = raw.trim().toLowerCase().replace(/\./g, '');
  s = s.replace(/^(iii|3rd|third)\s+/, '3').replace(/^(ii|2nd|second)\s+/, '2').replace(/^(i|1st|first)\s+(?=[a-z])/, '1');
  const k = key(s);
  if (k.length < 2) return -1;
  const num = /^[1-3]/.test(k) ? k[0] : '';
  const rest = num ? k.slice(1) : k;
  const alias = ALIASES[rest];
  if (alias) { const i = BOOKS.findIndex(b => key(b) === num + key(alias).replace(/^[1-3]/, '')); if (i >= 0) return i; }
  return BOOKS.findIndex(b => key(b).startsWith(k));
}

const REF = /^\s*((?:[1-3]|i{1,3}|1st|2nd|3rd|first|second|third)?\s*[a-z][a-z.\s]*?)\s*(\d{1,3})(?:\s*[:.\s]\s*(\d{1,3}))?(?:\s*[-–]\s*(\d{1,3})(?:\s*[:.]\s*(\d{1,3}))?)?\s*$/i;

/** "jn 3:16", "john 3 16-18", "1 cor 13", "1co13:4-7", "ps 23", "jn 3:16-4:2" → Ref (not yet checked against a Bible). */
export function parseRef(input: string): Ref | null {
  const m = REF.exec(input);
  if (!m) return null;
  const book = findBook(m[1]);
  if (book < 0) return null;
  const r: Ref = { book, chapter: +m[2] };
  if (m[3]) r.verse = +m[3];
  if (m[4] && m[5]) { r.endChapter = +m[4]; r.endVerse = +m[5]; }
  else if (m[4]) { if (r.verse) r.endVerse = +m[4]; else r.endChapter = +m[4]; }
  return r;
}

export interface Verse { chapter: number; verse: number; text: string }

/** Verses for a reference, clamped to what exists; [] if the chapter doesn't exist. */
export function passage(b: Bible, r: Ref): Verse[] {
  const book = b.books[r.book];
  if (!book || !book.chapters[r.chapter - 1]) return [];
  const endCh = Math.min(r.endChapter ?? r.chapter, book.chapters.length);
  const out: Verse[] = [];
  for (let c = r.chapter; c <= endCh; c++) {
    const vs = book.chapters[c - 1];
    const from = c === r.chapter ? (r.verse ?? 1) : 1;
    const to = c === endCh ? (r.endVerse ?? (r.endChapter ? vs.length : r.verse ?? vs.length)) : vs.length;
    for (let v = from; v <= Math.min(to, vs.length); v++) out.push({ chapter: c, verse: v, text: vs[v - 1] });
  }
  return out;
}

const bookName = (i: number, singleChapter: boolean) => BOOKS[i] === 'Psalms' && singleChapter ? 'Psalm' : BOOKS[i];

export function formatVerses(book: number, vs: Verse[]): string {
  if (!vs.length) return BOOKS[book];
  const a = vs[0], z = vs[vs.length - 1];
  const name = bookName(book, a.chapter === z.chapter);
  if (a.chapter !== z.chapter) return `${name} ${a.chapter}:${a.verse}–${z.chapter}:${z.verse}`;
  return a.verse === z.verse ? `${name} ${a.chapter}:${a.verse}` : `${name} ${a.chapter}:${a.verse}–${z.verse}`;
}

/** One slide per `perSlide` verses; verse numbers shown when a slide holds more than one verse. */
export function scriptureSlides(book: number, vs: Verse[], perSlide: number): Slide[] {
  const slides: Slide[] = [];
  for (let i = 0; i < vs.length; i += perSlide) {
    const group = vs.slice(i, i + perSlide);
    slides.push({
      label: formatVerses(book, group),
      text: group.length === 1 ? group[0].text : group.map(v => `${v.verse} ${v.text}`).join(' '),
    });
  }
  return slides;
}

/** Word search across the whole Bible, all words must appear. */
export function searchBible(b: Bible, q: string, limit = 50): { book: number; verse: Verse }[] {
  const words = q.toLowerCase().split(/\s+/).filter(w => w.length > 1);
  if (!words.length) return [];
  const hits: { book: number; verse: Verse }[] = [];
  b.books.forEach((bk, bi) => bk.chapters.forEach((vs, ci) => vs.forEach((t, vi) => {
    if (hits.length >= limit) return;
    const l = t.toLowerCase();
    if (words.every(w => l.includes(w))) hits.push({ book: bi, verse: { chapter: ci + 1, verse: vi + 1, text: t } });
  })));
  return hits;
}

let kjv: Bible | null = null, loading: Promise<Bible> | null = null;
export const bible = () => kjv;
export function loadBible(): Promise<Bible> {
  return loading ??= fetch('/bibles/kjv.json').then(r => {
    if (!r.ok) throw new Error('Bible file missing');
    return r.json();
  }).then((b: Bible) => {
    if (b.books.length !== BOOKS.length) throw new Error('Bible file is incomplete');
    return (kjv = b);
  }).catch(e => { loading = null; throw e; });
}
