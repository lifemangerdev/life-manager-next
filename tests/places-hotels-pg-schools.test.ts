// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  sect: [{ id: 10, name: 'Sector 24', city: 'Gurugram' }],
  hotel: [{ id: 1, name: 'The Oberoi', stars: '5 star', sect: '10' }],
  pg: [{ id: 2, name: 'Stanza Living', kind: 'Co-living space', for: 'Co-ed', rent: 15000 }],
  school: [{ id: 3, name: 'DPS 45', board: 'CBSE', classes: 'Up to 12th' }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('hotels, co-living / PG and schools each ask where they are (address, sector, road), in Main / Other', () => {
  for (const k of ['hotel', 'pg', 'school']) {
    const main = C[k].sections![0][1];
    expect(main.slice(-7), k).toEqual(['addr', 'city', 'state', 'country', 'pin', 'sect', 'road']);
    expect(C[k].f.some((f) => f.n === 'loc'), k).toBe(false);
    expect(C[k].sections![1][1], k).toEqual(['photo', '__pics', 'tags', 'notes']);
  }
  expect(C.school.f.find((f) => f.n === 'board')).toMatchObject({ t: 'select' });
  expect(C.pg.f.find((f) => f.n === 'for')).toMatchObject({ t: 'select' });
  expect(C.hotel.f.find((f) => f.n === 'stars')).toMatchObject({ t: 'select' });
});

it('Places has 🏨 Hotels, 🛏️ Co-living / PG and 🏫 Schools tabs', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  for (const k of ['hotel', 'pg', 'school']) localStorage.setItem(`lifemgr-view-${k}`, 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  const tab = (re: RegExp) => [...el.querySelectorAll('[role="tab"]')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement;
  for (const [re, name, more] of [[/🏨 Hotels \(1\)/, 'The Oberoi', '5 star'], [/🛏️ Co-living \/ PG \(1\)/, 'Stanza Living', 'Co-ed'], [/🏫 Schools \(1\)/, 'DPS 45', 'CBSE']] as const) {
    await act(async () => { tab(re).click(); });
    expect(el.textContent).toContain(name);
    expect(el.textContent).toContain(more);
  }
});
