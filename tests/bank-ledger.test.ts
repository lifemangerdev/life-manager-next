// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { moneyFine } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  bank: [{ id: 1, bank: 'HDFC Bank', acc: '12345678', bal: 10000, share: 'Personal' }],
  inc: [{ id: 1, date: '2026-11-01', amt: 5000, type: 'Earning', bank: 1, pay: 'UPI' }, { id: 2, date: '2026-11-02', amt: 99, type: 'Earning', pay: 'Cash', bank: 1 }],
  exp: [{ id: 1, date: '2026-11-03', amt: 700, desc: 'Groceries', merch: 'Blinkit', bank: 1, pay: 'UPI' }],
  rfd: [{ id: 1, date: '2026-11-04', amt: 300, notes: 'Order cancelled', bank: 1, pay: 'UPI' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, replaceAll() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('an account lists what went through it, in and out, with the balance after each', async () => {
  const { bankTxns } = await import('@/components/pages/finance');
  expect(bankTxns(store.list, 1).map((t) => [t.dir, t.amt])).toEqual([['out', 300], ['out', 700], ['in', 5000]]);
});

it('opens as its own page from the Banks list', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Banks } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Banks)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /3 entries/.test(b.textContent || '')) as HTMLElement).click(); });
  expect(document.body.textContent).toContain('HDFC Bank ••5678 · Ledger');
  expect(document.body.textContent).toContain('Order cancelled');

  const exporter = await import('@/lib/export');
  const download = vi.spyOn(exporter, 'toCSV').mockImplementation(() => {});
  const pdf = vi.spyOn(exporter, 'sheetToPDF').mockResolvedValue();
  try {
    const statement = [...document.querySelectorAll('button')].find((button) => button.textContent?.includes('Download bank statement (CSV)'));
    expect(statement).toBeDefined();
    await act(async () => { statement?.click(); });
    expect(download).toHaveBeenCalledWith(expect.objectContaining({
      name: 'HDFC Bank ending 5678 statement',
      rows: [
        ['2026-11-04', '↩️ Refund given', 'Order cancelled', '', '', 300, 10000],
        ['2026-11-03', '🧾 Expense', 'Groceries', 'Blinkit', '', 700, 10300],
        ['2026-11-01', '💰 Earning', 'Earning', '', 5000, '', 11000],
      ],
    }));
    const pdfButton = el.querySelector<HTMLButtonElement>('.fullv [aria-label="Download bank statement (PDF)"]')
      || [...el.querySelectorAll<HTMLButtonElement>('[aria-label="Download bank statement (PDF)"]')].find((button) => button.textContent?.includes('PDF'));
    expect(pdfButton).toBeDefined();
    await act(async () => pdfButton?.click());
    expect(pdf).toHaveBeenCalledWith(expect.objectContaining({
      name: 'HDFC Bank ending 5678 statement',
      rows: expect.arrayContaining([['2026-11-04', '↩️ Refund given', 'Order cancelled', '', '', moneyFine(300), moneyFine(10000)]]),
    }), expect.any(String));
  } finally {
    pdf.mockRestore();
    download.mockRestore();
  }

  // balances worked back: 10000 now, 10300 before the refund, 11000 before the groceries
  expect(document.body.textContent).toMatch(/11,000/);
  await act(async () => { root.unmount(); });
});

it('an expense paid to a contact credits the account they hold, and shows in its ledger', async () => {
  const { bankDeltas } = await import('@/lib/bankflow');
  const { holderBank, bankTxns } = await import('@/components/pages/finance');
  rows.con = [{ id: 7, name: 'Dev' }];
  rows.bank = [...rows.bank, { id: 2, bank: 'SBI', acc: '99990001', bal: 0, con: 7 }];
  rows.biz = [{ id: 5, name: 'Owala’s Kitchen' }];
  const pay = { id: 9, date: '2026-11-05', amt: 20000, desc: 'Dev', cat: 'Founder', merch: 'Dev', bank: 1, pay: 'Net banking', biz: ['5'] };
  const d = bankDeltas('exp', null, pay, (r) => holderBank(store.list, r));
  expect([...d]).toEqual([['1', -20000], ['2', 20000]]);
  // in cash, nothing reaches his bank
  expect([...bankDeltas('exp', null, { ...pay, pay: 'Cash' }, (r) => holderBank(store.list, r))]).toEqual([]);
  rows.exp = [...rows.exp, pay];
  expect(bankTxns(store.list, 2).map((t) => [t.dir, t.amt, t.who])).toEqual([['in', 20000, 'Owala’s Kitchen']]);
});
