// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { WORK_CATS_KEY } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  [WORK_CATS_KEY]: [{ id: 1, name: 'Kitchen' }, { id: 2, name: 'Marketing' }],
  con: [{ id: 1, name: 'Chef Ravi', side: 'Professional', wcat: 'Kitchen' }, { id: 2, name: 'Mom', side: 'Personal' }],
  ven: [{ id: 1, name: 'Metro Wholesale', share: 'Work', wcat: 'Kitchen' }],
  todo: [{ id: 1, text: 'Clean fryer', cat: 'Work', share: 'Work', wcat: 'Kitchen' }],
  bud: [{ id: 9, name: 'Cooking oil', share: 'Work', wcat: 'Kitchen' }],
  exp: [{ id: 1, desc: 'Oil tin', share: 'Work', bud: 9, amt: 900, date: '2026-11-10' }, { id: 2, desc: 'Ads', share: 'Work', wcat: 'Marketing', amt: 500, date: '2026-11-10' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));

it('🧩 a business area opens as a page: Team, Vendors, Goals, To-dos, Budget and Expenses', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { CategoryPage, workAreaGroups } = await import('@/components/CategoryPage');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(CategoryPage, { cat: { name: 'Kitchen' }, kind: '🧩 Business area', groups: workAreaGroups(), onBack() {} })); });
  const heads = [...el.querySelectorAll('.catpage-sec h3')].map((x) => x.textContent);
  expect(heads).toEqual(['▾ 👥 Team (1)', '▾ 🏪 Vendors (1)', '▾ 🏔️ Goals (0)', '▾ ✅ To-dos (1)', '▾ 🎯 Budget (1)', '▾ 💸 Expenses (1)']);
  const text = el.textContent || '';
  for (const t of ['Chef Ravi', 'Metro Wholesale', 'Clean fryer', 'Cooking oil', 'Oil tin']) expect(text).toContain(t);
  expect(text).not.toContain('Ads');
  expect(text).not.toContain('Mom');
});
