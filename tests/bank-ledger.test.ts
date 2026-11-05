// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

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
  // balances worked back: 10000 now, 10300 before the refund, 11000 before the groceries
  expect(document.body.textContent).toMatch(/11,000/);
  await act(async () => { root.unmount(); });
});
