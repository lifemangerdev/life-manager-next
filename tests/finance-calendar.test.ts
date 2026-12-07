// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Banks, Expenses, Income, MoneyOut } from '@/components/pages/finance';
import { money, moneyFine, today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const date = today();
const rows: Record<string, any[]> = {
  exp: [
    { id: 1, date, desc: 'Lunch', amt: 120.5, bank: '1', pay: 'UPI' },
    { id: 2, date, desc: 'Coffee', amt: 50, pay: 'Cash' },
  ],
  inc: [{ id: 3, date, type: 'Earning', amt: 500, bank: '1', pay: 'UPI' }],
  rfd: [{ id: 4, date, amt: 20, pay: 'Cash' }],
  xfer: [{ id: 5, date, amt: 80, from: '1', to: 'cash' }],
  bank: [{ id: 1, bank: 'Test Bank', bal: 300 }],
};
vi.mock('@/lib/store', async (original) => ({
  ...(await original<any>()),
  useStore: () => ({
    S: { prof: {}, me: {} }, list: (key: string) => rows[key] || [],
    add() {}, del() {}, patch() {}, setKey() {}, vault: 'off',
  }),
}));
vi.mock('@/lib/scope', async (original) => ({ ...(await original<any>()), useScope: () => 'life' }));

it.each([
  ['Expenses', Expenses, 'out', [moneyFine(170.5)], ['Lunch', 'Coffee']],
  ['Money in', Income, 'in', [money(500)], ['Earning']],
  ['Money out', MoneyOut, 'out', [moneyFine(190.5)], ['Lunch', 'Coffee', 'Refund']],
  ['Banks', Banks, 'bank', [`In ${money(500)}`, `Out ${moneyFine(200.5)}`], ['Earning', 'Lunch', 'Transfer']],
] as const)('shows daily totals and opens the matching transactions in the %s calendar', async (label, Page, flow, amounts, names) => {
  localStorage.clear();
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(createElement(Page)));
    const calendarButton = [...host.querySelectorAll<HTMLButtonElement>('.vtog button')]
      .find((button) => button.textContent?.trim() === '📅 Calendar')!;
    await act(async () => calendarButton.click());
    const calendar = host.querySelector<HTMLElement>(`[aria-label="${label} calendar"]`)!;
    const cell = calendar.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)!;
    expect([...cell.querySelectorAll('span')].map((amount) => amount.textContent)).toEqual(amounts);
    expect(cell.hasAttribute('data-past')).toBe(false);
    expect(calendar.dataset.flow).toBe(flow);
    expect(cell.querySelector(`.finance-calendar-${flow === 'bank' ? 'in' : flow}`)).toBeTruthy();
    await act(async () => cell.click());
    const dialog = host.querySelector<HTMLElement>('[role="dialog"]')!;
    const transactions = [...dialog.querySelectorAll('tbody tr')];
    expect(transactions).toHaveLength(names.length);
    names.forEach((name) => expect(transactions.some((row) => row.textContent?.includes(name))).toBe(true));
    await act(async () => dialog.querySelector<HTMLButtonElement>('[aria-label="Close"]')!.click());
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    expect(calendar.querySelectorAll('.finance-calendar-grid')).toHaveLength(1);
    expect(calendar.querySelector<HTMLInputElement>('input[type="month"]')?.value).toBe(date.slice(0, 7));
    await act(async () => calendar.querySelector<HTMLButtonElement>('[aria-label="Previous month"]')!.click());
    expect(calendar.querySelector(`[data-date="${date}"]`)).toBeNull();
    expect(calendar.querySelector('button[data-date]:not([data-past])')).toBeNull();
    expect(calendar.querySelector('[data-date] span')?.textContent).toContain(money(0));
    await act(async () => calendar.querySelector<HTMLButtonElement>('button[data-date]')!.click());
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain('No transactions for this day.');
    await act(async () => host.querySelector<HTMLButtonElement>('[role="dialog"] [aria-label="Close"]')!.click());
    await act(async () => calendar.querySelector<HTMLButtonElement>('[aria-label="Next month"]')!.click());
    expect(calendar.querySelector(`[data-date="${date}"]`)).toBeTruthy();
    const monthlyView = [...calendar.querySelectorAll<HTMLButtonElement>('[aria-label="Calendar view"] button')]
      .find((button) => button.textContent === 'Month Wise View')!;
    await act(async () => monthlyView.click());
    expect(monthlyView.getAttribute('aria-pressed')).toBe('true');
    await act(async () => calendar.querySelector<HTMLButtonElement>('[aria-label="Previous year"]')!.click());
    const monthlyRows = () => [...calendar.querySelectorAll('tbody tr')];
    const monthIndex = Number(date.slice(5, 7)) - 1;
    const totalsFor = (index: number) => [...monthlyRows()[index].querySelectorAll('td')].map((cell) => cell.textContent);
    const year = Number(date.slice(0, 4));
    expect(calendar.querySelector(`table[aria-label="${label} monthly totals for ${year - 1}"]`)).toBeTruthy();
    expect(totalsFor(monthIndex)).toEqual(Array(amounts.length).fill(money(0)));
    await act(async () => calendar.querySelector<HTMLButtonElement>('[aria-label="Next year"]')!.click());
    expect(monthlyRows().map((row) => row.querySelector('th')?.textContent)).toEqual('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '));
    expect(totalsFor(monthIndex)).toEqual(amounts.map((amount) => amount.replace(/^(In|Out) /, '')));
    expect(totalsFor((monthIndex + 1) % 12)).toEqual(Array(amounts.length).fill(money(0)));
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it.each([
  ['Expenses', Expenses],
  ['Money in', Income],
  ['Money out', MoneyOut],
] as const)('switches calendar periods and opens daily transactions in %s', async (label, Page) => {
  localStorage.clear();
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(createElement(Page)));
    const calendarButton = [...host.querySelectorAll<HTMLButtonElement>('.vtog button')]
      .find((button) => button.textContent?.trim() === '📅 Calendar')!;
    await act(async () => calendarButton.click());
    const calendar = host.querySelector<HTMLElement>(`[aria-label="${label} calendar"]`)!;
    const selectView = async (view: string) => {
      const button = [...calendar.querySelectorAll<HTMLButtonElement>('[aria-label="Calendar view"] button')]
        .find((item) => item.textContent === view)!;
      await act(async () => button.click());
      expect(button.getAttribute('aria-pressed')).toBe('true');
    };
    const day = () => calendar.querySelector<HTMLButtonElement>(`[data-date="${date}"]`);
    await selectView('Week');
    expect(calendar.querySelectorAll('button[data-date]')).toHaveLength(7);
    expect(day()).toBeTruthy();
    await act(async () => calendar.querySelector<HTMLButtonElement>('[aria-label="Next week"]')!.click());
    expect(day()).toBeNull();
    await act(async () => calendar.querySelector<HTMLButtonElement>('[aria-label="Previous week"]')!.click());
    expect(day()).toBeTruthy();
    await selectView('Quarter');
    expect(calendar.querySelectorAll('.finance-calendar-months > section')).toHaveLength(3);
    expect(day()).toBeTruthy();
    await selectView('Year');
    expect(calendar.querySelectorAll('.finance-calendar-months > section')).toHaveLength(12);
    await act(async () => day()!.click());
    const dialog = host.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.querySelector('tbody tr')).toBeTruthy();
    await act(async () => dialog.querySelector<HTMLButtonElement>('[aria-label="Close"]')!.click());
    await selectView('Month');
    expect(calendar.querySelectorAll('.finance-calendar-grid')).toHaveLength(1);
    expect(day()).toBeTruthy();
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
