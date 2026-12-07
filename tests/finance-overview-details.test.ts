// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let scope = 'life';
const date = today();
const rows: Record<string, unknown[]> = {
  inc: [
    { id: 1, date, type: 'Earning', amt: 800, pay: 'Cash', notes: 'Tutoring', share: 'Personal' },
    { id: 2, date, type: 'Earning', amt: 400, notes: 'Work invoice', share: 'Work' },
    { id: 3, date: '2020-01-01', type: 'Earning', amt: 100, notes: 'Old payment', share: 'Personal' },
  ],
  exp: [{ id: 1, date, amt: 100, pay: 'Cash', desc: 'Groceries', share: 'Personal' }],
  rfd: [{ id: 1, date, amt: 50, notes: 'Booking refund', share: 'Personal' }],
  bank: [{ id: 1, bank: 'HDFC', acc: '99991234', bal: 2000, share: 'Personal' }],
  xfer: [{ id: 1, from: 'cash', to: '1', amt: 70, notes: 'Cash deposit', share: 'Personal' }],
  inv: [{ id: 1, name: 'Index fund', val: 1500, share: 'Personal' }],
  debt: [
    { id: 1, name: 'Car loan', direction: 'Owed', bal: 400, share: 'Personal' },
    { id: 2, name: 'Loan to Ravi', direction: 'Lent', bal: 200, share: 'Personal' },
  ],
};
const add = vi.fn((key: string, row: unknown) => { (rows[key] ??= []).push(row); });
vi.mock('@/lib/store', async (original) => ({
  ...(await original<any>()), useStore: () => ({ add, list: (key: string) => rows[key] || [] }),
}));
vi.mock('@/lib/scope', () => ({ useScope: () => scope }));

it('opens and closes the breakdown for every card using the current scope and period', async () => {
  const { FinOverview } = await import('@/components/pages/finance');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const dialog = () => host.querySelector('[role="dialog"]');
  const clickCard = async (label: string) => {
    const card = [...host.querySelectorAll<HTMLButtonElement>('button.stat')].find((button) => button.textContent?.includes(label));
    expect(card, label).toBeDefined();
    await act(async () => card?.click());
  };
  try {
    await act(async () => root.render(createElement(FinOverview)));
    const cases = [
      ['Money In', 'Tutoring'], ['Earnings', 'Booking refund'], ['Expenses', 'Groceries'],
      ['Savings', 'Breakdown'], ['Net worth', 'Cash counted toward net worth'],
      ['Bank balance', 'HDFC ••1234'], ['Cash in hand', 'Cash deposit'], ['Investments', 'Index fund'],
      ['Owed to others', 'Car loan'], ['Lent to others', 'Loan to Ravi'], ['Net debt', 'Loan to Ravi'],
    ];
    expect(host.querySelectorAll<HTMLButtonElement>('button.stat')).toHaveLength(cases.length);
    for (const [label, detail] of cases) {
      await clickCard(label);
      expect(dialog()?.textContent, label).toContain(detail);
      expect(dialog()?.textContent).not.toContain('99991234');
      expect(dialog()?.textContent).not.toContain('Work invoice');
      await act(async () => dialog()?.querySelector<HTMLButtonElement>('[aria-label="Close"]')?.click());
      expect(dialog()).toBeNull();
    }
    const yesterday = [...host.querySelectorAll('button')].find((button) => button.textContent === 'Yesterday');
    await act(async () => yesterday?.click());
    await clickCard('Money In');
    expect(dialog()?.textContent).toContain('No entries to show.');
    expect(dialog()?.textContent).not.toContain('Old payment');
    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(dialog()).toBeNull();
    scope = 'work';
    await act(async () => root.render(createElement(FinOverview)));
    expect(host.textContent).not.toContain('Net worth');
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it('shows the scoped cash balance and cash-only activity, including bank deposits', async () => {
  scope = 'life';
  const { CashPage } = await import('@/components/pages/finance');
  const { moneyFine } = await import('@/lib/util');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(createElement(CashPage)));
    expect(host.querySelector('.stat b')?.textContent).toBe(moneyFine(630));
    const activity = host.querySelector('tbody')?.textContent;
    expect(activity).toContain('Tutoring');
    expect(activity).toContain('Groceries');
    expect(activity).toContain('Cash deposit');
    expect(activity).not.toContain('Booking refund');
    expect(activity).not.toContain('Work invoice');
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it('records a scoped cash balance adjustment and includes it in the overview', async () => {
  scope = 'life';
  const { CashPage, FinOverview } = await import('@/components/pages/finance');
  const { moneyFine } = await import('@/lib/util');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(createElement(CashPage)));
    const edit = [...host.querySelectorAll('button')].find((button) => button.textContent === 'Change cash balance');
    await act(async () => edit?.click());
    const input = document.querySelector<HTMLInputElement>('[role="dialog"] input')!;
    expect(input.value).toBe('630.00');
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      setValue.call(input, '600.25');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => input.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(add).toHaveBeenCalledWith('cashAdjustments', expect.objectContaining({ amt: -29.75, share: 'Personal' }));
    expect(host.querySelector('.stat b')?.textContent).toBe(moneyFine(600.25));
    expect(host.querySelector('tbody')?.textContent).toContain('Balance adjustment');
    await act(async () => root.render(createElement(FinOverview)));
    const cashCard = [...host.querySelectorAll<HTMLButtonElement>('button.stat')].find((button) => button.textContent?.includes('Cash in hand'));
    await act(async () => cashCard?.click());
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain('Balance adjustments');
  } finally {
    delete rows.cashAdjustments;
    await act(async () => root.unmount());
    host.remove();
  }
});
