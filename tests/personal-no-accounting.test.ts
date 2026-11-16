// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C, NAV } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let scope = 'life';
const data: Record<string, any[]> = { exp: [{ id: 1, desc: 'Milk', amt: 60, date: '2026-11-16', acct: 'Operating expense', share: 'Personal' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));

it('📒 Personal mode: no accounting head, debt term or Statements', async () => {
  for (const [k, n] of [['exp', 'acct'], ['inc', 'acct'], ['debt', 'term']]) expect(C[k].f.find((f) => f.n === n)?.workOnly, `${k}.${n}`).toBe(true);
  expect(NAV.find((n) => n.k === 'fin')!.subs.find((s) => s.k === 'stmt')?.hideIn).toBe('life');
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-exp', 'table');
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Crud, { k: 'exp' })); });
  expect(el.textContent).toContain('Milk');
  expect(el.textContent).not.toContain('Accounting head');
  scope = 'work'; data.exp[0].share = 'Work';
  await act(async () => { root.render(h(Crud, { k: 'exp', key: 'w' })); });
  expect(el.textContent).toContain('Accounting head');
});
