import { describe, expect, it } from 'vitest';
import { DEFAULT_LAYOUT, freshLayout, moveDock, validLayout } from './docks';

describe('docks', () => {
  it('default layout is valid and keeps Sources under the Audio mixer', () => {
    expect(validLayout(DEFAULT_LAYOUT)).toBe(true);
    expect(DEFAULT_LAYOUT[3]).toEqual(['audio', 'sources']);
  });
  it('rejects broken saved layouts', () => {
    expect(validLayout(null)).toBe(false);
    expect(validLayout([['service'], ['slides'], ['scenes']])).toBe(false);
    expect(validLayout([['service', 'service'], ['slides'], ['scenes'], ['audio']])).toBe(false);
  });
  it('moves a panel before another, or to the end of a column', () => {
    expect(moveDock(freshLayout(), 'sources', 2, 'scenes')).toEqual([['service'], ['slides'], ['sources', 'scenes'], ['audio']]);
    expect(moveDock(freshLayout(), 'service', 3, null)).toEqual([[], ['slides'], ['scenes'], ['audio', 'sources', 'service']]);
    expect(validLayout(moveDock(freshLayout(), 'service', 3, null))).toBe(true);
  });
  it('does not change the layout it was given', () => {
    const l = freshLayout();
    moveDock(l, 'audio', 0, null);
    expect(l).toEqual(DEFAULT_LAYOUT);
  });
});
