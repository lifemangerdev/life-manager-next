// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Income } from '@/components/pages/finance';
import { incomeBulkChanges, incomeBulkBankDeltas } from '@/lib/bulkIncome';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  inc: [{ id: 1, share: 'Personal', date: '2026-11-11', type: 'Bank loan', pay: 'UPI', bank: '1', amt: 100, owe: true }, { id: 2, share: 'Personal', date: '2026-11-11', type: 'Earning', pay: 'UPI', bank: '1', amt: 200 }],
  bank: [{ id: 1, bank: 'Old bank', bal: 1000 }, { id: 2, bank: 'New bank', bal: 0 }],
  con: [{ id: 2, name: 'Alice' }],
  debt: [{ id: 10, inc: 1, orig: 100, bal: 100 }],
};
const patch = vi.fn();
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], patch, add() {}, del() {}, setKey() {}, vault: 'off' }) }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'life' }));

it('keeps unchanged fields, permits clearing optional fields, and clears bank accounts for cash', () => {
  expect(incomeBulkChanges({})).toEqual({});
  expect(incomeBulkChanges({ bank: '-', con: '-' })).toEqual({ bank: '', con: '' });
  expect(incomeBulkChanges({ pay: 'Cash', bank: '2' })).toEqual({ pay: 'Cash', bank: '' });
  expect(incomeBulkChanges({ share: 'Personal' })).toEqual({ share: 'Personal', biz: [] });
});
it('aggregates both receiving and sender account changes across selected receipts', () => {
  const pairs: [any, any][] = rows.inc.map((r) => [{ ...r, con: 3 }, { ...r, bank: '2', con: 4 }]);
  const delta = incomeBulkBankDeltas(pairs, (r) => String(r.con));
  expect(Object.fromEntries(delta)).toEqual({ '1': -300, '2': 300, '3': 300, '4': -300 });
});
it('bulk edits all six fields and applies bank changes once per account, while syncing a linked debt', async () => {
  localStorage.clear(); localStorage.setItem('lifemgr-view-inc', 'table'); patch.mockClear();
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  await act(async () => root.render(h(Income)));
  for (const box of el.querySelectorAll('tbody .selck')) await act(async () => (box as HTMLInputElement).click());
  await act(async () => ([...el.querySelectorAll('button')].find((b) => b.textContent === '✏️ Edit 2') as HTMLButtonElement).click());
  const dialog = document.querySelector('[role=dialog]')!;
  const pick = async (label: string, value: string) => act(async () => {
    const field = [...dialog.querySelectorAll('select')].find((x) => x.getAttribute('aria-label') === label) as HTMLSelectElement;
    field.value = value; field.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await pick('👥 Related to', 'Work'); await pick('🧩 Type', 'Freely'); await pick('💳 Payment method', 'Debit card'); await pick('🏦 Bank account', '2');
  const date = dialog.querySelector('input[type=date]') as HTMLInputElement;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(date, '2026-11-12'); date.dispatchEvent(new Event('input', { bubbles: true })); });
  const sender = dialog.querySelector('input[role=combobox]') as HTMLInputElement;
  await act(async () => { sender.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(sender, 'Alice'); sender.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => sender.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
  await act(async () => ([...dialog.querySelectorAll('button')].find((b) => b.textContent === 'Change 2 entries') as HTMLButtonElement).click());
  for (const id of [1, 2]) expect(patch).toHaveBeenCalledWith('inc', id, expect.objectContaining({ share: 'Work', date: '2026-11-12', type: 'Freely', pay: 'Debit card', bank: '2', con: '2' }));
  expect(patch.mock.calls.filter(([k]) => k === 'bank')).toHaveLength(2);
  expect(patch).toHaveBeenCalledWith('bank', 1, expect.objectContaining({ bal: 700 }));
  expect(patch).toHaveBeenCalledWith('bank', 2, expect.objectContaining({ bal: 300 }));
  expect(patch).toHaveBeenCalledWith('debt', 10, expect.objectContaining({ orig: 100, share: 'Work', con: '2' }));
  await act(async () => root.unmount()); el.remove();
});
