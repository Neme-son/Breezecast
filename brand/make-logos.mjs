// Builds the two BreezeCast logo variations as self-contained SVGs (fonts embedded, so they render anywhere).
// Run from the repo root: node brand/make-logos.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const font = f => readFileSync(new URL(`../app/node_modules/@fontsource/${f}`, import.meta.url)).toString('base64');
const fonts = `<style>
@font-face{font-family:BCInter;font-weight:700;src:url(data:font/woff2;base64,${font('inter/files/inter-latin-700-normal.woff2')}) format('woff2')}
@font-face{font-family:BCSerif;font-style:italic;src:url(data:font/woff2;base64,${font('instrument-serif/files/instrument-serif-latin-400-italic.woff2')}) format('woff2')}
</style>`;

const CRIMSON = '#930031', ORANGE = '#FFA500', INK = '#14161B';

// A · "Breeze lines": three wind strokes; the middle one ends in the orange live light.
const markA = `
  <rect width="120" height="120" rx="30" fill="${CRIMSON}"/>
  <g fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round">
    <path d="M26 42 H70 a12 12 0 1 0 -12 -12"/>
    <path d="M26 62 H76"/>
    <path d="M26 82 H62 a12 12 0 1 1 -12 12"/>
  </g>
  <circle cx="92" cy="62" r="11" fill="${ORANGE}"/>`;

// B · "Signal" (chosen): the orange live light broadcasting two waves, which also read as a C for Cast.
const markB = `
  <circle cx="60" cy="60" r="60" fill="${CRIMSON}"/>
  <circle cx="44" cy="76" r="12" fill="${ORANGE}"/>
  <g fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round">
    <path d="M44 50 A26 26 0 0 1 70 76"/>
    <path d="M44 28 A48 48 0 0 1 92 76"/>
  </g>`;

const svg = (w, h, body, title) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${title}"><title>${title}</title>${body.includes('<text') ? fonts : ''}${body}</svg>\n`;

// Wordmarks: A is one weight with "Cast" in crimson; B pairs the Figma serif italic with bold sans.
const wordA = (x, y, ink) => `<text x="${x}" y="${y}" font-family="BCInter, 'Segoe UI', sans-serif" font-weight="700" font-size="56" letter-spacing="-1.5" fill="${ink}">Breeze<tspan fill="${ink === '#fff' ? ORANGE : CRIMSON}">Cast</tspan></text>`;
const wordB = (x, y, ink) => `<text x="${x}" y="${y}" fill="${ink}"><tspan font-family="BCSerif, Georgia, serif" font-style="italic" font-size="64">Breeze</tspan><tspan font-family="BCInter, 'Segoe UI', sans-serif" font-weight="700" font-size="54" letter-spacing="-1.2" dx="4">Cast</tspan></text>`;

const out = new URL('./', import.meta.url);
const files = {
  'breezecast-logo-a-mark.svg': svg(120, 120, markA, 'BreezeCast'),
  'breezecast-logo-a.svg': svg(470, 120, markA + wordA(142, 80, INK), 'BreezeCast'),
  'breezecast-logo-a-dark.svg': svg(470, 120, markA + wordA(142, 80, '#fff'), 'BreezeCast'),
  'breezecast-logo-b-mark.svg': svg(120, 120, markB, 'BreezeCast'),
  'breezecast-logo-b.svg': svg(450, 120, markB + wordB(142, 80, INK), 'BreezeCast'),
  'breezecast-logo-b-dark.svg': svg(450, 120, markB + wordB(142, 80, '#fff'), 'BreezeCast'),
};
for (const [name, body] of Object.entries(files)) writeFileSync(new URL(name, out), body);
console.log(Object.keys(files).join('\n'));
