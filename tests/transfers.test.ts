// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { transferCash, transferDeltas } from '@/lib/transfers';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  bank: [{ id: 1, bank: 'HDFC Bank', bal: 10000, share: 'Personal' }, { id: 2, bank: 'SBI', bal: 500, share: 'Personal' }],
  xfer: [], exp: [], inc: [], rfd: [], debt: [], inv: [], con: [],
};
const patch = vi.fn((k: string, id: any, ch: any) => { rows[k] = rows[k].map((r) => (r.id === id ? { ...r, ...ch } : r)); });
const add = vi.fn((k: string, r: any) => { rows[k] = [...(rows[k] || []), r]; });
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add, del() {}, patch, replaceAll() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('🔁 a transfer takes from one place and adds to the other; cash in hand counts it too', () => {
  expect([...transferDeltas(null, { amt: 2000, from: '1', to: '2' })]).toEqual([['1', -2000], ['2', 2000]]);
  // edited from 2000 to 2500, then deleted
  expect([...transferDeltas({ amt: 2000, from: '1', to: '2' }, { amt: 2500, from: '1', to: '2' })]).toEqual([['1', -500], ['2', 500]]);
  expect([...transferDeltas({ amt: 2500, from: '1', to: '2' }, null)]).toEqual([['1', 2500], ['2', -2500]]);
  // an ATM withdrawal: only the bank moves; cash in hand goes up
  expect([...transferDeltas(null, { amt: 1000, from: '1', to: 'cash' })]).toEqual([['1', -1000]]);
  expect(transferCash([{ amt: 1000, from: '1', to: 'cash' }, { amt: 300, from: 'cash', to: '2' }, { amt: 50, from: '1', to: '1' }])).toBe(700);
  // from and to the same: nothing
  expect(transferDeltas(null, { amt: 500, from: '2', to: '2' }).size).toBe(0);
});

it('Money Out › 🔁 Transfer adds a transfer and moves both bank balances', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { MoneyOut } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(MoneyOut)); });
  const btn = (re: RegExp) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent || '')) as HTMLElement;
  await act(async () => { btn(/🔁 Transfer/).click(); });
  await act(async () => { btn(/Add transfer/).click(); });
  const form = document.querySelector('.modal-bg form') as HTMLFormElement;
  const el2 = (n: string) => form.elements.namedItem(n) as HTMLInputElement | HTMLSelectElement;
  const setVal = async (n: string, v: string) => {
    const x = el2(n);
    await act(async () => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(x), 'value')!.set!.call(x, v); x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new Event('change', { bubbles: true })); });
  };
  await setVal('amt', '2000');
  await setVal('from', '1');
  await setVal('to', '2');
  await act(async () => { form.requestSubmit(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  expect(rows.xfer.at(-1)).toMatchObject({ amt: 2000, from: '1', to: '2' });
  expect(rows.bank.map((b) => b.bal)).toEqual([8000, 2500]);
});
