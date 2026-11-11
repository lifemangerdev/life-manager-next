// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Income, workIncomeRows } from '@/components/pages/finance';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  con: [{ id: 1, name: 'Owner', self: true }, { id: 2, name: 'Studio' }],
  biz: [{ id: 4, name: 'Studio' }],
  bank: [{ id: 8, con: 1, bank: 'Personal Bank' }, { id: 9, bank: 'Business Bank', acc: '12345678' }],
  exp: [{ id: 10, share: 'Work', biz: ['4'], con: 1, amt: 5000, date: '2026-11-11', pay: 'Bank transfer', bank: 9, desc: 'Salary' }, { id: 11, share: 'Work', con: 1, amt: 100, payer: 'Someone else paid' }],
  inc: [{ id: 20, share: 'Personal', date: '2026-11-10', type: 'Earning', amt: 200, notes: 'Regular income' }],
};
const add = vi.fn(), patch = vi.fn(), del = vi.fn();
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { me: { name: 'Owner' }, prof: {} }, list: (k: string) => rows[k] || [], add, patch, del, setKey() {}, vault: 'off' }) }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'life' }));

it('shows work receipts and regular income in the same table without duplicate transactions or income edit actions', async () => {
  localStorage.setItem('lifemgr-view-inc', 'table');
  const receipts = workIncomeRows((k) => rows[k] || [], 'Owner');
  expect(receipts).toHaveLength(1);
  expect(receipts[0]).toMatchObject({ id: 'work-exp-10', bank: '8', con: 2, type: 'Earning', amt: 5000, owe: false, receivedFrom: 'Studio (Business Bank ••5678)' });
  const el = document.createElement('div');
  const root = createRoot(el);
  await act(async () => root.render(h(Income)));
  const table = [...el.querySelectorAll('table')].find((t) => t.textContent?.includes('Regular income'))!;
  expect(table).toBeTruthy();
  expect(table.textContent).toContain('Studio · Salary');
  expect(el.querySelector('[aria-label="Work earnings"]')).toBeNull();
  const receipt = [...table.querySelectorAll('tbody tr')].find((r) => r.textContent?.includes('Studio · Salary'))!;
  expect(receipt.querySelector('[title="Edit"]')).toBeNull();
  expect(receipt.querySelector('[title="Delete"]')).toBeNull();
  expect((receipt.querySelector('.selck') as HTMLInputElement).disabled).toBe(true);
  expect(add).not.toHaveBeenCalled();
  expect(patch).not.toHaveBeenCalled();
  expect(del).not.toHaveBeenCalled();
  await act(async () => root.unmount());
});

it('keeps the business as the sender when there is no matching contact, and identifies cash receipts', () => {
  const list = (k: string) => k === 'con' ? rows.con.filter((c) => c.self) : k === 'exp' ? [{ ...rows.exp[0], pay: 'Cash' }] : rows[k] || [];
  expect(workIncomeRows(list, 'Owner')[0]).toMatchObject({ receivedFrom: 'Studio (Cash)', bank: '', con: '' });
});
