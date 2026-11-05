// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { rfd: [{ id: 1, date: '2026-11-02', amt: 300, notes: 'Order cancelled', share: 'Work' }], exp: [], inc: [], debt: [], inv: [], con: [], bank: [] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, replaceAll() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('Money Out has a Refund given tab to add refunds, and lists them', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { MoneyOut } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(MoneyOut)); });
  const btn = (re: RegExp) => [...el.querySelectorAll('button')].find((b) => re.test(b.textContent || '')) as HTMLElement;
  await act(async () => { btn(/All time/).click(); });
  expect(el.textContent).toContain('Order cancelled');
  await act(async () => { btn(/Analytics/).click(); });
  expect(el.textContent).toContain('By type');
  expect(btn(/Bar|Pie/)).toBeTruthy();
  await act(async () => { ([...el.querySelectorAll('[role=tab], button')].find((b) => /Money Out|List/.test(b.textContent || '') && !/Analytics/.test(b.textContent || '')) as HTMLElement)?.click(); });
  await act(async () => { btn(/↩️ Refund given/).click(); });
  expect(btn(/Add refund given/)).toBeTruthy();
  await act(async () => { root.unmount(); });
});
