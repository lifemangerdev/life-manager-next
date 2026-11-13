// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Budget, BudgetItemPage, budgetTransactions } from '@/components/pages/finance';
import { today } from '@/lib/util';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const budgets = [
  { id: 1, name: 'Car', share: 'Personal', cat: 'Transport', rec: 'Monthly', lim: 1000, hi: 'Car' },
  { id: 2, name: 'Blue car', varOf: 1 },
  { id: 3, name: 'Car washing', relOf: 1 },
  { id: 4, name: 'Food', cat: 'Food' },
];
const expenses = [
  { id: 1, bud: '1', date: today(), desc: 'Fuel', amt: 300, pay: 'Card', bank: 1, merch: 'Fuel station', notes: 'Highway trip' },
  { id: 2, bud: 2, date: '2020-01-01', desc: 'Paint', amt: 200 },
  { id: 3, bud: 3, date: today(), desc: 'Wash', amt: 100 },
  { id: 4, cat: 'Transport', date: today(), desc: 'Legacy fuel', amt: 50 },
  { id: 5, bud: '', cat: 'Transport', date: today(), desc: 'Unlinked expense', amt: 900 },
  { id: 6, bud: 4, date: today(), desc: 'Lunch', amt: 400 },
];
const rows: Record<string, any[]> = { bud: budgets, exp: expenses, bank: [{ id: 1, bank: 'Test Bank', acc: '12345678' }] };
vi.mock('@/lib/store', async (original) => ({ ...(await original<any>()), useStore: () => ({ S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], patch() {}, add() {}, del() {}, setKey() {}, vault: 'off' }) }));
vi.mock('@/lib/scope', async (original) => ({ ...(await original<any>()), useScope: () => 'life' }));

it('matches explicit and legacy budget links and includes the item family without unrelated expenses', () => {
  expect(budgetTransactions(budgets[0], expenses, budgets).map((r) => r.id).sort()).toEqual([1, 2, 3, 4]);
});

it('shows spending and transaction details, filters the period and preserves edit and close actions', async () => {
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  const close = vi.fn(), edit = vi.fn();
  await act(async () => root.render(h(BudgetItemPage, { b: budgets[0], onClose: close, onEdit: edit })));
  expect(el.textContent).toContain('650');
  expect(el.textContent).toContain('Highway trip');
  expect(el.textContent).toContain('Test Bank ••5678');
  expect(el.textContent).toContain('Car washing');
  expect(el.textContent).not.toContain('Lunch');
  const period = el.querySelector('select[aria-label="Transaction period"]') as HTMLSelectElement;
  await act(async () => { period.value = 'current'; period.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(el.textContent).not.toContain('Paint');
  await act(async () => ([...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Edit')) as HTMLButtonElement).click());
  expect(edit).toHaveBeenCalledOnce();
  await act(async () => (el.querySelector('[aria-label="Close full page view"]') as HTMLButtonElement).click());
  expect(close).toHaveBeenCalledOnce();
  await act(async () => root.unmount()); el.remove();
});

it('opens the item page from a grouped budget list', async () => {
  localStorage.clear();
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  await act(async () => root.render(h(Budget)));
  await act(async () => ([...el.querySelectorAll('.vtog button')].find((b) => b.textContent?.includes('By category')) as HTMLButtonElement).click());
  await act(async () => ([...el.querySelectorAll('.role-n')].find((b) => b.textContent?.includes('Car')) as HTMLButtonElement).click());
  expect(el.querySelector('[aria-label="Full page view"]')?.textContent).toContain('Transactions');
  await act(async () => ([...el.querySelectorAll('.fullv-bar button')].find((b) => b.textContent?.includes('Edit')) as HTMLButtonElement).click());
  expect(el.querySelector('[aria-label="Full page view"]')).toBeNull();
  expect((el.querySelector('.modal input[name="name"]') as HTMLInputElement)?.value).toBe('Car');
  await act(async () => root.unmount()); el.remove();
});
