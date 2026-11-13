// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  exp: [
    { id: 1, desc: 'Hotel', amt: 3000, date: today(), share: 'Personal', tags: ['trip', 'goa'] },
    { id: 2, desc: 'Cab', amt: 600, date: today(), share: 'Personal', tags: ['#trip'] },
    { id: 3, desc: 'Milk', amt: 60, date: today(), share: 'Personal' },
  ], bud: [],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'life' }));

it('🔖 By tag: a row’s amount is shared between its tags, so the groups add up to the total', async () => {
  const { groupSumMany, tagLabels } = await import('@/components/pages/finance');
  const g = groupSumMany(rows.exp, tagLabels);
  expect(g.map(([k, v, n]) => [k, v, n])).toEqual([['#trip', 2100, 2], ['#goa', 1500, 1], ['🔖 No tag', 60, 1]]);
  expect(g.reduce((a, [, v]) => a + v, 0)).toBe(3660);
  expect(g.of!('#trip').map((r: any) => r.id)).toEqual([1, 2]);
});

it('Expenses and Budget analytics both have a By tag card', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { ExpenseAnalytics } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ExpenseAnalytics, { biz: '' })); });
  const all = [...el.querySelectorAll('button')].find((b) => /All time/.test(b.textContent || '')) as HTMLElement | undefined;
  if (all) await act(async () => { all.click(); });
  expect(el.textContent).toContain('By tag');
  expect(el.textContent).toContain('#trip');
  expect(readFileSync('components/pages/finance.tsx', 'utf8')).toContain('<BudgetBreakdown title="🔖 By tag" mode={chart} rows={budgetGroups(budgets, tagLabels, true)}');
});
