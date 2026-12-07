// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  bank: [{ id: 1, bank: 'HDFC', acc: '12345678' }, { id: 2, bank: 'SBI' }],
  con: [{ id: 9, name: 'Asha' }],
  inc: [
    { id: 1, date: today(), amt: 5000, type: 'Earning', pay: 'UPI', bank: 1, share: 'Personal', con: 9 },
    { id: 2, date: today(), amt: 2000, type: 'Earning', pay: 'UPI', bank: 2, share: 'Personal' },
    { id: 3, date: today(), amt: 700, type: 'Friends', pay: 'Cash', share: 'Personal' },
    { id: 4, date: today(), amt: 300, type: 'Friends', pay: 'UPI', share: 'Personal' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('money in analytics splits by the account it went into', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Income } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Income)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Analytics/.test(b.textContent || '')) as HTMLElement).click(); });
  const card = [...el.querySelectorAll('.card')].find((c) => /By bank account/.test(c.textContent || ''))!;
  const text = card.textContent!;
  expect(text).toContain('HDFC ••5678');
  expect(text).toContain('SBI');
  expect(text).toContain('💵 Cash');
  expect(text).toContain('No account set');
  expect(text).toContain('₹5,000');
  const titles = [...el.querySelectorAll('.card h3, .card h4, .card b')].map((x) => x.textContent || '');
  expect(titles.some((t) => /From parents/.test(t))).toBe(false);
  expect(el.textContent).not.toContain('From parents');
  for (const t of ['🧩 By type', '🏦 By bank account', '👤 By received from']) expect(el.textContent).toContain(t);
  const from = [...el.querySelectorAll('.card')].find((c) => /By received from/.test(c.textContent || ''))!.textContent!;
  expect(from).toContain('Asha');
  expect(from).toContain('No one set');
  await act(async () => { root.unmount(); });
});

it('adds a Money In entry with Debt as its type and classifies it as borrowed money', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  history.replaceState(null, '', '/');
  const { Income } = await import('@/components/pages/finance');
  const { setFieldValue } = await import('@/components/Crud');
  const { incHead } = await import('@/lib/accounts');
  const { dayMoney } = await import('@/lib/daymoney');
  const add = vi.spyOn(store, 'add');
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  try {
    await act(async () => root.render(h(Income)));
    await act(async () => el.querySelector<HTMLButtonElement>('.addbtn')!.click());
    const form = el.querySelector<HTMLFormElement>('.modal-bg form')!;
    const type = form.elements.namedItem('type') as HTMLSelectElement;
    expect([...type.options].map((option) => option.value)).toContain('Debt');
    await act(async () => {
      type.value = 'Debt';
      type.dispatchEvent(new Event('change', { bubbles: true }));
      const pay = form.elements.namedItem('pay') as HTMLSelectElement;
      pay.value = 'Cash';
      pay.dispatchEvent(new Event('change', { bubbles: true }));
      setFieldValue(form.elements.namedItem('amt') as HTMLInputElement, '125');
    });
    await act(async () => form.requestSubmit());
    expect(add).toHaveBeenCalledWith('inc', expect.objectContaining({ type: 'Debt', amt: 125 }));
    const saved = add.mock.calls.find(([key]) => key === 'inc')![1] as { date: string; id: number };
    expect(add).toHaveBeenCalledWith('debt', expect.objectContaining({
      inc: saved.id, direction: 'Owed', orig: 125, bal: 125, date: saved.date,
    }));
    expect(incHead(saved)).toBe('Loan received');
    expect(dayMoney(saved.date, { inc: [saved], exp: [], debt: [], inv: [], bank: [] }, () => '')).toMatchObject({ taken: 125, earning: 0 });
  } finally {
    await act(async () => root.unmount());
    el.remove();
    add.mockRestore();
  }
});

it('links existing Money In Debt entries once, with repayment and clear/reopen operations on the linked balance', async () => {
  const { upgrade } = await import('@/lib/upgrade');
  const { withDebtBalances } = await import('@/lib/debts');
  const account = upgrade({
    inc: [
      { id: 1, type: 'Debt', date: '2026-12-06', amt: 125 },
      { id: 2, type: 'Debt', date: '2026-12-06', amt: 150 },
      { id: 3, type: 'Earning', date: '2026-12-06', amt: 600 },
    ],
    debt: [{ id: 1, inc: 2, orig: 150, bal: 125, pay: 20 }],
  });
  const created = account.debt.find((row: any) => row.inc === 1);
  expect(created).toMatchObject({ direction: 'Owed', orig: 125, bal: 125, date: '2026-12-06' });
  expect(created.id).not.toBe(1);
  expect(upgrade(account).debt).toHaveLength(2);
  const paid = withDebtBalances(account, { ...account, exp: [{ debt: created.id, amt: 25 }] });
  expect(paid.debt.find((row: any) => row.inc === 1).bal).toBe(100);
  const setCleared = (current: any, cleared: boolean) => withDebtBalances(current, {
    ...current, debt: current.debt.map((row: any) => row.inc === 1 ? { ...row, cleared } : row),
  });
  const cleared = setCleared(paid, true);
  expect(cleared.debt.find((row: any) => row.inc === 1).bal).toBe(0);
  expect(setCleared(cleared, false).debt.find((row: any) => row.inc === 1).bal).toBe(100);
  expect(upgrade({ ...account, debt: account.debt.filter((row: any) => row.inc !== 1) }).debt).toHaveLength(1);
});
