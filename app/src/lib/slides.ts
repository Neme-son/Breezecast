import type { Slide } from './types';

/** Editor text format: slides separated by a blank line; an optional first line "[Chorus]" names the slide. */
export const slidesToText = (slides: Slide[]) => slides.map(s => `[${s.label}]\n${s.text}`).join('\n\n');

export function textToSlides(text: string): Slide[] {
  let verse = 0;
  return text.replace(/\r/g, '').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(block => {
    const lines = block.split('\n');
    const m = /^\[(.+)\]$/.exec(lines[0].trim());
    const body = (m ? lines.slice(1) : lines).join('\n').trim();
    return { label: m ? m[1].trim() : `Verse ${++verse}`, text: body };
  }).filter(s => s.text);
}
