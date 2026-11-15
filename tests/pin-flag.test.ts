import { expect, it } from 'vitest';
import { isPinned, pinPatch } from '@/lib/config';

it('📌 pinned is its own flag: a PIN code never counts; an early pin (a time in `pin`) still does', () => {
  expect(isPinned({ pin: '122001' })).toBe(false);
  expect(isPinned({ pin: 122001 })).toBe(false);
  expect(isPinned({ pinned: 1763200000000 })).toBe(true);
  expect(isPinned({ pin: 1763200000000 })).toBe(true);
  expect(pinPatch({ pin: '122001' }).pinned).toBeGreaterThan(0);
  expect(pinPatch({ pinned: 5, pin: '122001' })).toEqual({ pinned: undefined });
  expect(pinPatch({ pin: 1763200000000 })).toEqual({ pinned: undefined, pin: undefined });
});
