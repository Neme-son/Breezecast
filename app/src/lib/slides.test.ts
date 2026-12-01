import { expect, it } from 'vitest';
import { slidesToText, textToSlides } from './slides';

it('round-trips slides through the editor text format', () => {
  const slides = [{ label: 'Verse 1', text: 'a\nb' }, { label: 'Chorus', text: 'c' }];
  expect(textToSlides(slidesToText(slides))).toEqual(slides);
  expect(textToSlides('one\n\n\n two \n\n[Bridge]\nthree').map(s => s.label)).toEqual(['Verse 1', 'Verse 2', 'Bridge']);
});
