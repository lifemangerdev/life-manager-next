// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  fcat: [{ id: 1, name: 'Diet', subs: [] }],
  wcat: [{ id: 7, name: 'Kitchen' }],
  bud: [{ id: 5, name: 'Milk', cat: 'Diet' }, { id: 6, name: 'Fryer oil', wcat: 'Kitchen' }],
  ven: [{ id: 1, name: 'Blinkit', vcat: 'Diet' }, { id: 2, name: 'Metro', share: 'Work', wcat: 'Kitchen › Prep' }],
};
const patches: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch: (k: string, id: any, ch: any) => patches.push([k, id, ch]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
let scope = 'all';
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));

it('🏷️ finance category cards: ✅ Sorted toggle, then budget items and vendors under dividers', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-fcat', 'gallery'); localStorage.removeItem('lifemgr-noinfo-fcat');
  const { Categories } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Categories)); });
  const card = el.querySelector('.ccard') as HTMLElement;
  expect([...card.querySelectorAll('.card-links .hdiv')].map((d) => d.textContent)).toEqual(['🎯 Budget items (1)', '🏪 Vendors (1)']);
  expect(card.textContent).toContain('Blinkit');
  await act(async () => { (card.querySelector('.sorted-tog') as HTMLButtonElement).click(); });
  expect(patches.find(([k, id]) => k === 'fcat' && id === 1)?.[2].ready).toBe(true);
});

it('🧩 business area cards: ✅ Sorted toggle, and the budget items and vendors in that area', async () => {
  scope = 'work';
  localStorage.setItem('lifemgr-view-wcat', 'gallery'); localStorage.removeItem('lifemgr-noinfo-wcat');
  const { LifeAreas } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(LifeAreas)); });
  const card = [...el.querySelectorAll('.ccard')].find((c) => /Kitchen/.test(c.textContent || '')) as HTMLElement;
  expect(card).toBeTruthy();
  expect(card.textContent).toContain('Fryer oil');
  expect(card.textContent).toContain('Metro');
  expect(card.querySelector('.sorted-tog')?.textContent).toContain('Not sorted');
});
