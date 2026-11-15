// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { depreciation, warrantyState } from '@/lib/assets';
import { C } from '@/lib/config';
import { financeGroups } from '@/components/CategoryPage';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  exp: [{ id: 1, desc: 'Fryer service', amt: 3000, rm: true, rmFor: 1, date: '2026-06-01' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

describe('🏭 fixed assets', () => {
  it('straight line: (cost − salvage) spread over its useful life, never below salvage', () => {
    const fryer = { asset: true, aDate: '2024-01-01', aCost: 120000, aLife: 5, aSalvage: 20000 };
    const d = depreciation(fryer, '2026-01-01');
    expect(Math.round(d.perYear)).toBe(20000);
    expect(Math.round(d.book / 100) * 100).toBe(80000);
    expect(depreciation(fryer, '2035-01-01').book).toBe(20000);
    expect(depreciation(fryer, '2035-01-01').done).toBe(true);
  });
  it('written-down value: a fixed % of what is left each year', () => {
    const ev = { asset: true, aDate: '2025-01-01', aCost: 100000, aMethod: 'Written-down value (WDV)', aRate: 20 };
    expect(Math.round(depreciation(ev, '2026-01-01').book / 100) * 100).toBe(80000);
    expect(depreciation(ev).method).toBe('WDV');
  });
  it('a disposed one stops depreciating on that date; warranty state', () => {
    const x = { asset: true, aDate: '2024-01-01', aCost: 10000, aLife: 10, aDisposed: '2025-01-01' };
    expect(Math.round(depreciation(x, '2030-01-01').book / 100) * 100).toBe(9000);
    expect(depreciation(x, '2030-01-01').disposed).toBe(true);
    expect(warrantyState({ aWarranty: '2099-01-01' })).toBe('In warranty');
    expect(warrantyState({ aWarranty: '2001-01-01' })).toBe('Out of warranty');
  });
  it('budget items ask it in their own 🏭 Fixed asset box', () => {
    const sec = C.bud.sections!.find(([t]) => t === '🏭 Fixed asset')!;
    expect(sec[1]).toEqual(['asset', 'aDate', 'aCost', 'aLife', 'aSalvage', 'aMethod', 'aRate', 'aTag', 'aWarranty', 'aCond', 'aDisposed', 'aSale']);
  });
  it('analytics show cost, book value, depreciation and the R&M spent on each', async () => {
    (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    const { FixedAssets } = await import('@/components/FixedAssets');
    const el = document.createElement('div'); document.body.append(el);
    await act(async () => { createRoot(el).render(h(FixedAssets, { budgets: [{ id: 1, name: 'Commercial fryer', asset: true, aDate: '2024-01-01', aCost: 120000, aLife: 5 }, { id: 2, name: 'Rice', lim: 500 }] })); });
    const t = el.textContent || '';
    for (const s of ['Fixed assets (1)', 'Book value now', 'Depreciation a month', 'Commercial fryer', 'R&M on them']) expect(t).toContain(s);
    expect(t).not.toContain('Rice');
  });
});

it('a finance category’s page lists Budget first, then Expenses', () => {
  expect(financeGroups().map((g) => g.k)).toEqual(['bud', 'exp', 'ven']);
});
