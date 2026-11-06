// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { exp: [{ id: 1, share: 'Personal', desc: 'Milk', date: '2026-10-01', time: '08:00', amt: 60, cat: 'Diet', merch: 'Amul', att: { id: 'exp-1-att', name: 'bill.jpg' } }], fcat: [{ id: 1, name: 'Diet' }] };
const add = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('an expense can be duplicated: same name, dated today, without its receipt', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-exp', 'table');
  const { Expenses } = await import('@/components/pages/finance');
  const { today } = await import('@/lib/util');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Expenses)); });
  const click = async (re: RegExp) => { await act(async () => { ([...document.querySelectorAll('button')].find((b) => re.test(b.textContent || '') || re.test(b.title || '')) as HTMLElement).click(); }); };
  await click(/^Duplicate$/);
  await click(/⧉ Duplicate/);
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  const copy = add.mock.calls.find(([k]) => k === 'exp')![1];
  expect(copy).toMatchObject({ desc: 'Milk', date: today(), time: '', att: null, amt: 60, merch: 'Amul', cat: 'Diet' });
  expect(copy.id).not.toBe(1);
});
