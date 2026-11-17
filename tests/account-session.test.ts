import { afterEach, expect, it } from 'vitest';
import { captureAccount, setAccountOwner } from '@/lib/accountSession';
import { loadFull, fullInMemory } from '@/lib/photocache';
afterEach(() => setAccountOwner(''));
it('invalidates old operations even when switching away and back to the same account', () => {
  setAccountOwner('one'); const account = captureAccount();
  setAccountOwner('two'); setAccountOwner('one');
  expect(account.current()).toBe(false);
  expect(() => account.assert()).toThrow('Account changed');
});
it('isolates identical photo IDs and delayed photo downloads across accounts', async () => {
  let finish!: (value: string) => void;
  setAccountOwner('one');
  const first = loadFull('same-id', () => new Promise((resolve) => { finish = resolve; }));
  setAccountOwner('two');
  await expect(loadFull('same-id', async () => 'photo-two')).resolves.toBe('photo-two');
  finish('photo-one'); await first;
  expect(fullInMemory('same-id')).toBe('photo-two');
  setAccountOwner('one'); expect(fullInMemory('same-id')).toBe('photo-one');
});
