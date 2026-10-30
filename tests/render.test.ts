import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

// a signed-in store with one row in every list, so each list really draws (in the table too)
const rows = (k: string) => [{ id: 1, name: 'Row', title: 'Row', text: 'Row', site: 'Row', bank: 'Row', share: 'Personal', plat: [], tags: [], created: '2026-10-30T00:00:00.000Z', date: '2026-10-30', k }];
const store = { S: { prof: {}, me: {} }, list: rows, add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off', loginPhone: '', saveError: '' };
vi.mock('@/lib/store', async (orig) => ({ ...(await orig<any>()), useStore: () => store }));

describe('every list draws', () => {
  it('without crashing, in the default view and the table', async () => {
    const { C } = await import('@/lib/config');
    const { Crud } = await import('@/components/Crud');
    for (const k of Object.keys(C)) {
      const html = renderToString(h(Crud as any, { k, empty: 'none', editable: true, tableOrder: ['name', '*'], photoInTitle: true, editInName: true, freeze: true }));
      expect(typeof html, k).toBe('string');
    }
  });
  it('the Areas page and Settings draw, with Business areas in the right place', async () => {
    const { LifeAreas } = await import('@/components/pages/lists');
    const { Settings } = await import('@/components/pages/settings');
    expect(renderToString(h(LifeAreas))).toContain('Personal');
    const html = renderToString(h(Settings));
    expect(html).not.toContain('Work categories');
  });
});
describe('Finance Overview', () => {
  it('draws', async () => {
    const { FinOverview } = await import('@/components/pages/finance');
    expect(renderToString(h(FinOverview))).toContain('Net worth');
  });
});
describe('Quick capture', () => {
  it('draws', async () => {
    const { QuickCapture } = await import('@/components/QuickCapture');
    expect(renderToString(h(QuickCapture, { go() {} }))).toContain('Quick capture');
  });
});
