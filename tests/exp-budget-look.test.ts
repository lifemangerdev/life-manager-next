// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  bud: [{ id: 5, name: 'T-shirt', share: 'Personal', material: ['Cotton'], color: ['Navy blue'], qty: '1' }],
  exp: [{ id: 1, desc: 'T-shirt', bud: 5, amt: 499, date: '2026-11-10', share: 'Personal' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('an expense linked to a budget item shows its material after the name, but not its colour', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-exp', 'table');
  const { Expenses } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Expenses)); });
  const text = el.textContent || '';
  expect(text).toContain('T-shirt (Cotton)');
  expect(text).not.toContain('Navy blue');
});
