// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Crud } from '@/components/Crud';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows = [{ id: 1, desc: 'Lunch', notes: 'With client\nReceipt saved', amt: 100, share: 'Personal' }, { id: 2, desc: 'Bus', notes: '', amt: 20, share: 'Personal' }];
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {} }, list: (k: string) => k === 'exp' ? rows : [], patch() {}, add() {}, del() {}, setKey() {} }) }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));
it('shows the expense note once underneath the name in table, gallery and list', async () => {
  localStorage.setItem('lifemgr-view-exp', 'table');
  const el = document.createElement('div'); const root = createRoot(el);
  await act(async () => root.render(h(Crud, { k: 'exp', notesUnderName: true, tableOrder: ['desc', '*'] })));
  const note = () => el.querySelector('.expense-name-note')!;
  expect(note().closest('td')?.textContent).toContain('Lunch');
  expect(el.querySelector('thead')?.textContent).not.toContain('Notes / description');
  for (const [view, selector] of [['Gallery', '.ccard'], ['List', '.line-t']]) {
    await act(async () => ([...el.querySelectorAll('.vtog button')].find((b) => b.textContent?.includes(view)) as HTMLButtonElement).click());
    expect(note().closest(selector)?.textContent).toContain('Lunch');
    expect(el.querySelectorAll('.expense-name-note')).toHaveLength(1);
    expect(el.textContent?.match(/With client/g)).toHaveLength(1);
    expect(note().textContent).toBe('With client\nReceipt saved');
  }
  await act(async () => root.unmount());
});
