import { expect, it } from 'vitest';
import { isOffline, isRestricted, isRestrictedError, setRestricted } from '@/lib/offline';

it('a paused Supabase project (bandwidth used up) works like being offline', () => {
  setRestricted(false);
  const err = { message: 'Service for this project is restricted due to the following violations: exceed_egress_quota.' };
  expect(isRestrictedError(err)).toBe(true);
  expect(isRestrictedError({ status: 402 })).toBe(true);
  expect(isRestrictedError({ message: 'duplicate key value' })).toBe(false);
  expect(isOffline({ message: 'duplicate key value' })).toBe(false);
  // once seen, everything waits on this device until it's back
  expect(isOffline(err)).toBe(true);
  expect(isRestricted()).toBe(true);
  expect(isOffline()).toBe(true);
  setRestricted(false);
  expect(isOffline({ message: 'duplicate key value' })).toBe(false);
});
