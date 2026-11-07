// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  fcat: [{ id: 1, name: 'Food', subs: ['Grocery'] }, { id: 2, name: 'Rent', subs: [] }],
  exp: [
    { id: 1, date: today(), desc: 'Pizza', amt: 400, cat: 'Food › Grocery', share: 'Personal' },
    { id: 2, date: today(), desc: 'Dosa', amt: 150, cat: 'Food', share: 'Personal' },
    { id: 3, date: today(), desc: 'Flat', amt: 20000, cat: 'Rent', share: 'Personal' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
// (All mode shows these charts once, by side: they're checked on the Personal side)
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'life' }));

for (const mode of ['pie', 'bar']) it(`clicking a ${mode === 'pie' ? 'slice' : 'bar'} lists its expenses`, async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { ExpenseAnalytics } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(ExpenseAnalytics, { biz: '*' })); });
  const toggle = [...el.querySelectorAll('button')].find((b) => (b.textContent || '').toLowerCase().includes(mode));
  if (toggle) await act(async () => { (toggle as HTMLElement).click(); });
  const card = [...el.querySelectorAll('.card')].find((c) => /By category/.test(c.textContent || ''))!;
  const target = (mode === 'pie' ? [...card.querySelectorAll('svg path')].find((p) => /Food/.test(p.getAttribute('aria-label') || '')) : [...card.querySelectorAll('.hb-row')].find((r) => /Food/.test(r.textContent || ''))) as HTMLElement;
  await act(async () => { target.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  const pop = document.querySelector('.modal')!;
  expect(pop.textContent).toContain('Pizza');
  expect(pop.textContent).toContain('Dosa');
  expect(pop.textContent).not.toContain('Flat');
  expect(pop.textContent).toContain('2 entries · ₹550');
  expect(pop.textContent).toContain('By sub-category');
  expect(pop.textContent).toContain('Food › Grocery');
  expect(pop.textContent).toContain('Food (general)');
  await act(async () => { root.unmount(); });
});
