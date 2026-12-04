// Builds public/hymns/sdah.json (the built-in SDAH hymnal) from EasyWorship .ews files with the app's own reader.
// Usage: node scripts/build-hymns.mjs "<folder with SDAH 001-100.ews … SDAH 601-695.ews>"
import { registerHooks } from 'node:module';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The app imports without extensions ('./rtf'); point those at the .ts files (Node strips the types).
registerHooks({ resolve: (spec, ctx, next) => { try { return next(spec, ctx); } catch (e) { if (spec.startsWith('.')) return next(spec + '.ts', ctx); throw e; } } });
const { parseEws } = await import('../src/lib/ews.ts');

const dir = process.argv[2];
if (!dir) throw new Error('Pass the folder that holds the SDAH .ews files');
const files = readdirSync(dir).filter(f => /^SDAH .*\.ews$/i.test(f)).sort();
const songs = [];
for (const f of files) {
  const b = readFileSync(join(dir, f));
  const r = await parseEws(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), f);
  console.log(f, r.songs.length, r.warnings.join(' '));
  songs.push(...r.songs.filter(s => s.slides.length));
}
songs.sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
const seen = new Set();
const unique = songs.filter(s => !seen.has(s.number) && seen.add(s.number));
writeFileSync(new URL('../public/hymns/sdah.json', import.meta.url), JSON.stringify(unique));
console.log('total', unique.length, 'hymns');
