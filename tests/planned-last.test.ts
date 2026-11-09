// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { exp: [{ id: 1, date: today(), desc: 'Tea', amt: 50, share: 'Personal' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
// (All mode shows these charts once, by side: they're checked on the Personal side)
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'life' }));

it('Budgeted vs unbudgeted is the last chart in expense analytics', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { ExpenseAnalytics } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(ExpenseAnalytics, { biz: '*' })); });
  const cards = [...el.querySelectorAll('.an-grid > *')];
  expect(cards.at(-1)!.textContent).toContain('Budgeted vs unbudgeted');
  await act(async () => { root.unmount(); });
});
