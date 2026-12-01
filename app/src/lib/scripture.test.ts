import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BOOKS, findBook, formatVerses, parseRef, passage, scriptureSlides, searchBible, type Bible } from './scripture';

const kjv: Bible = JSON.parse(readFileSync(new URL('../../public/bibles/kjv.json', import.meta.url), 'utf8'));
const name = (s: string) => BOOKS[findBook(s)];

describe('book names', () => {
  it.each([
    ['jn', 'John'], ['john', 'John'], ['joh', 'John'], ['jon', 'Jonah'], ['josh', 'Joshua'], ['judg', 'Judges'], ['jude', 'Jude'],
    ['gen', 'Genesis'], ['ex', 'Exodus'], ['ps', 'Psalms'], ['psalm', 'Psalms'], ['prov', 'Proverbs'], ['song', 'Song of Solomon'],
    ['1 cor', '1 Corinthians'], ['1co', '1 Corinthians'], ['ii kings', '2 Kings'], ['2nd tim', '2 Timothy'], ['first john', '1 John'],
    ['3 jn', '3 John'], ['phil', 'Philippians'], ['phm', 'Philemon'], ['ez', 'Ezra'], ['ezek', 'Ezekiel'], ['rev', 'Revelation'],
    ['mt', 'Matthew'], ['heb', 'Hebrews'], ['isa', 'Isaiah'], ['is', 'Isaiah'],
  ])('%s → %s', (input, out) => expect(name(input)).toBe(out));

  it('rejects nonsense', () => { expect(findBook('xyz')).toBe(-1); expect(parseRef('hello')).toBeNull(); });
});

describe('references', () => {
  const show = (s: string) => { const r = parseRef(s); return r ? formatVerses(r.book, passage(kjv, r)) : null; };
  it.each([
    ['jn 3:16', 'John 3:16'], ['john 3 16-18', 'John 3:16–18'], ['jn 3:16-4:2', 'John 3:16–4:2'], ['ps 23', 'Psalm 23:1–6'],
    ['1co13:4-7', '1 Corinthians 13:4–7'], ['1 cor 13', '1 Corinthians 13:1–13'], ['gen 1-2', 'Genesis 1:1–2:25'],
    ['jude 1:3', 'Jude 1:3'],
  ])('%s → %s', (input, out) => expect(show(input)).toBe(out));

  it('returns nothing for verses or chapters that do not exist', () => {
    expect(passage(kjv, parseRef('jn 3:999')!)).toEqual([]);
    expect(passage(kjv, parseRef('jn 99:1')!)).toEqual([]);
  });

  it('builds slides: one verse each, or several with verse numbers', () => {
    const vs = passage(kjv, parseRef('jn 3:16-18')!);
    expect(scriptureSlides(42, vs, 1).map(s => s.label)).toEqual(['John 3:16', 'John 3:17', 'John 3:18']);
    const two = scriptureSlides(42, vs, 2);
    expect(two.map(s => s.label)).toEqual(['John 3:16–17', 'John 3:18']);
    expect(two[0].text.startsWith('16 For God so loved the world')).toBe(true);
  });

  it('searches words', () => {
    const hits = searchBible(kjv, 'god so loved');
    expect(hits.some(h => h.book === 42 && h.verse.chapter === 3 && h.verse.verse === 16)).toBe(true);
  });

  it('has the whole KJV', () => {
    expect(kjv.books.map(b => b.name)).toEqual(BOOKS);
    expect(kjv.books.reduce((n, b) => n + b.chapters.reduce((m, c) => m + c.length, 0), 0)).toBe(31102);
  });
});
