import { describe, it, expect } from 'vitest';
import { nextSabbath } from './dates';

describe('nextSabbath', () => {
  it('is today on a Saturday', () => expect(nextSabbath(new Date(2026, 11, 5, 9))).toBe('2026-12-05'));
  it('moves forward to Saturday', () => expect(nextSabbath(new Date(2026, 11, 1, 23, 30))).toBe('2026-12-05'));
  it('goes from Sunday to the next Saturday', () => expect(nextSabbath(new Date(2026, 11, 6))).toBe('2026-12-12'));
  it('crosses month and year ends', () => expect(nextSabbath(new Date(2026, 11, 28))).toBe('2027-01-02'));
});
