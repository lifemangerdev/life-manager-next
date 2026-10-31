import { describe, expect, it, vi } from 'vitest';
import { fullInMemory, inTurn, loadFull } from '@/lib/photocache';

describe('loading photos', () => {
  it('fetches each only once, however many places ask', async () => {
    const fetch = vi.fn(async () => 'data:x');
    const [a, b] = await Promise.all([loadFull('one', fetch), loadFull('one', fetch)]);
    expect([a, b]).toEqual(['data:x', 'data:x']);
    expect(await loadFull('one', fetch)).toBe('data:x');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fullInMemory('one')).toBe('data:x');
  });
  it('fetches a few at a time', async () => {
    let now = 0, most = 0;
    await Promise.all(Array.from({ length: 12 }, () => inTurn(async () => { now++; most = Math.max(most, now); await Promise.resolve(); now--; }, 3)));
    expect(most).toBe(3);
  });
  it('tries again after one that could not be found', async () => {
    const fetch = vi.fn(async () => null);
    expect(await loadFull('gone', fetch)).toBeNull();
    await loadFull('gone', fetch);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
