import { expect, it } from 'vitest';
import { laterSaysWait } from '@/components/UpdateCheck';

it('✕ Later keeps the new-version banner away for that version, and for 6 hours for any', () => {
  const now = 1_000_000_000_000;
  expect(laterSaysWait(null, 'b2', now)).toBe(false);
  expect(laterSaysWait({ id: 'b2', at: now - 7 * 3600e3 }, 'b2', now)).toBe(true);
  expect(laterSaysWait({ id: 'b2', at: now - 3600e3 }, 'b3', now)).toBe(true);
  expect(laterSaysWait({ id: 'b2', at: now - 7 * 3600e3 }, 'b3', now)).toBe(false);
});
