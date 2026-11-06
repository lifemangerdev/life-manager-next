// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { exp: [{ id: 1, share: 'Personal', desc: 'Milk', date: '2026-11-06', amt: 60, cat: 'Diet' }], fcat: [{ id: 1, name: 'Diet' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('the expenses table keeps Expense name fixed when scrolling sideways', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-exp', 'table');
  const { Expenses } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Expenses)); });
  const table = el.querySelector('table') as HTMLTableElement;
  expect(table.classList.contains('freeze')).toBe(true);
  expect(table.querySelector('th.tname')?.textContent).toContain('Expense name');
  expect(table.querySelector('td.tname')?.textContent).toContain('Milk');
});
