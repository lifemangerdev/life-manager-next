// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const t = today();
const data: Record<string, any[]> = { exp: [
  { id: 1, desc: 'Milk', amt: 60, date: t }, { id: 2, desc: 'milk ', amt: 60, date: t }, { id: 3, desc: 'Milk', amt: 62, date: t },
  { id: 4, desc: 'Petrol', amt: 500, date: t }, { id: 5, desc: 'Petrol', amt: 700, date: t }, { id: 6, desc: 'Laptop', amt: 60000, date: t },
] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('💸 Expenses › Analytics: 🔁 most frequent expenses, by how many times', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { ExpenseAnalytics } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ExpenseAnalytics)); });
  expect(el.textContent).toContain('Most frequent');
  expect(el.textContent).toContain('3 times');
  const card = [...el.querySelectorAll('.card')].find((c) => /Most frequent expenses/.test(c.textContent || ''))!;
  expect([...card.querySelectorAll('tbody tr')].map((r) => r.querySelector('td')!.textContent)).toEqual(['Milk', 'Petrol']);
});
