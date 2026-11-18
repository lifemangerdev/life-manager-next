import { expect, it, vi } from 'vitest';
import { NAV } from '@/lib/config';

vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {} }, list: () => [] }) }));

it('🧭 every sidebar page opens something (none lost to a stray comment in the route map)', async () => {
  const { PAGES } = await import('@/components/Shell');
  const missing = NAV.flatMap((n) => n.subs.map((s) => `${n.k}:${s.k}`)).filter((k) => !PAGES[k]);
  expect(missing).toEqual([]);
});
