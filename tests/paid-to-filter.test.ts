// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Crud } from '@/components/Crud';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows = [{ id: 1, desc: 'Tea purchase', merch: 'Corner Store', amt: 20, share: 'Personal' }, { id: 2, desc: 'Book purchase', merch: 'Book Shop', amt: 50, share: 'Personal' }];
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {} }, list: (k: string) => k === 'exp' ? rows : [], patch() {}, add() {}, del() {}, setKey() {} }) }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('searches Paid to choices, applies a selected merchant, and clears the filter', async () => {
  localStorage.setItem('lifemgr-view-exp', 'table');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => root.render(h(Crud, { k: 'exp' })));
  await act(async () => ([...el.querySelectorAll('button')].find((b) => b.textContent === '🔎 Filter') as HTMLButtonElement).click());
  const input = el.querySelector('input[aria-label="Filter by Paid to"]') as HTMLInputElement;
  expect(input?.getAttribute('role')).toBe('combobox');
  await act(async () => {
    input.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'cOrNeR');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect([...el.querySelectorAll('[role=option]')].map((o) => o.textContent)).toEqual(['Corner Store']);
  await act(async () => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
  expect(el.querySelector('tbody')?.textContent).toContain('Tea purchase');
  expect(el.querySelector('tbody')?.textContent).not.toContain('Book purchase');
  await act(async () => (el.querySelector('button[title="Clear search and all filters"]') as HTMLButtonElement).click());
  expect(el.querySelector('tbody')?.textContent).toContain('Book purchase');
  await act(async () => root.unmount()); el.remove();
});
