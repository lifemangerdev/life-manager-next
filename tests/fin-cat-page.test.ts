// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  fcat: [{ id: 1, name: 'Diet', icon: '🥗', color: '#f00', photo: { url: 'https://example.com/diet.jpg' }, subs: ['Grocery'] }],
  exp: [{ id: 1, desc: 'Vegetables', cat: 'Diet › Grocery', amt: 300, date: '2026-11-10' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🏷️ Finance › Categories: cover photo on cards (no icon or colour), and a click opens the category as a page', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-fcat', 'gallery');
  const { Categories } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Categories)); });
  const card = el.querySelector('.ccard') as HTMLElement;
  expect(card.querySelector('img.cph')).toBeTruthy();
  expect(card.textContent).not.toContain('🥗');
  await act(async () => { card.click(); });
  expect(el.querySelector('.catpage h2')?.textContent).toContain('Diet');
  expect(el.textContent).toContain('Vegetables');
});

it('the indented view opens a category from its name too', async () => {
  localStorage.setItem('lifemgr-view-fcat', 'own');
  const { Categories } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Categories)); });
  const name = el.querySelector('button.ct-open') as HTMLButtonElement;
  await act(async () => { name.click(); });
  expect(el.querySelector('.catpage h2')?.textContent).toContain('Diet');
});
