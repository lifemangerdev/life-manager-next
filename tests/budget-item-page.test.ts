// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Budget, BudgetItemPage, Expenses, budgetTransactions } from '@/components/pages/finance';
import { setFieldValue } from '@/components/Crud';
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
const rows: Record<string, any[]> = {
  bud: budgets,
  exp: expenses,
  bank: [{ id: 1, bank: 'Test Bank', acc: '12345678' }],
  debt: [
    { id: 1, bud: '1', name: 'Car loan', orig: 6000, bal: 4321, due: today() },
    { id: 2, bud: 4, name: 'Food loan', bal: 5432 },
  ],
};
const addRow = vi.fn();
vi.mock('@/lib/store', async (original) => ({ ...(await original<any>()), useStore: () => ({ S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], patch() {}, add: addRow, del() {}, setKey() {}, vault: 'off' }) }));
vi.mock('@/lib/scope', async (original) => ({ ...(await original<any>()), useScope: () => 'life' }));

it('matches explicit and legacy budget links and includes the item family without unrelated expenses', () => {
  expect(budgetTransactions(budgets[0], expenses, budgets).map((r) => r.id).sort()).toEqual([1, 2, 3, 4]);
});

it('records EMI instalments on a linked expense and recalculates the budget when the expense is removed', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const plan = { ...budgets[0], emiTotal: 12, emiAmount: 500, nw: 'Need' };
  const originalBudgets = rows.bud;
  rows.bud = [plan, ...budgets.slice(1)];
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(Expenses)));
    await act(async () => host.querySelector<HTMLButtonElement>('.addbtn')!.click());
    const name = host.querySelector<HTMLInputElement>('.modal input[name="desc"]')!;
    const form = name.form!;
    const control = (key: string) => form.elements.namedItem(key) as HTMLInputElement;
    await act(async () => setFieldValue(name, 'Car'));
    expect(control('bud').value).toBe('1');
    await act(async () => setFieldValue(control('emiPaid'), '1'));
    expect(control('amt').value).toBe('500');
    await act(async () => setFieldValue(control('emiPaid'), '2'));
    expect(control('amt').value).toBe('1000');
    control('pay').value = 'Cash';
    await act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    const saved = addRow.mock.calls.find(([key]) => key === 'exp')?.[1];
    expect(saved).toMatchObject({ bud: '1', emiPaid: 2, amt: 1000 });
    rows.exp = [...expenses, saved];
    await act(async () => root.render(h(BudgetItemPage, { b: plan, onClose() {} })));
    expect(host.textContent).toContain('10 of 12');
    rows.exp = expenses;
    await act(async () => root.render(h(BudgetItemPage, { b: plan, onClose() {} })));
    expect(host.textContent).toContain('12 of 12');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    rows.bud = originalBudgets;
    rows.exp = expenses;
    addRow.mockClear();
  }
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
  const debts = el.querySelector('table[aria-label="Related debt"]');
  expect(debts?.textContent).toContain('Car loan');
  expect(debts?.textContent).toContain('4,321');
  expect(debts?.textContent).toContain('Due today');
  expect(debts?.textContent).not.toContain('Food loan');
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

it('marks purchases from past periods and leaves items without their own transactions unmarked', async () => {
  const el = document.createElement('div');
  const root = createRoot(el);
  const unpurchasedParent = { id: 99, name: 'Unpurchased item' };
  const linkedVariation = { ...budgets[1], varOf: 99 };
  const originalBudgets = rows.bud;
  rows.bud = [unpurchasedParent, linkedVariation];
  try {
    await act(async () => root.render(h(BudgetItemPage, { b: linkedVariation, onClose() {} })));
    expect(el.textContent).toContain('Previously bought');
    await act(async () => root.render(h(BudgetItemPage, { b: unpurchasedParent, onClose() {} })));
    expect(el.textContent).toContain('Paint');
    expect(el.textContent).not.toContain('Previously bought');
  } finally {
    await act(async () => root.unmount());
    rows.bud = originalBudgets;
  }
});
