// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { exp: [{ id: 1, desc: 'Milk', amt: 60, date: '2026-11-17', time: '08:30', share: 'Personal' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('💸 the expenses table shows Time as its last column', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-exp', 'table');
  const { Expenses } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Expenses)); });
  const heads = [...el.querySelector('table')!.querySelectorAll('thead th')].map((t) => (t.textContent || '').trim()).filter(Boolean);
  const timeAt = heads.findIndex((t) => /^⏰?\s*Time\b/.test(t) || t === 'Time');
  expect(timeAt).toBeGreaterThan(-1);
  const fieldHeads = heads.filter((t) => !/^(Added|Edited)/.test(t));
  expect(fieldHeads[fieldHeads.length - 1]).toMatch(/Time/);
});
