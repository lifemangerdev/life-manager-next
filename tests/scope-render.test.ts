import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

// in 💼 Work mode, with a personal and a work expense
const exp = [{ id: 1, desc: 'Personal lunch', amt: 90909, date: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10), share: 'Personal', cat: 'Food' }, { id: 2, desc: 'Work petrol', amt: 222, date: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10), share: 'Work', cat: 'Fuel' }];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'exp' ? exp : []), add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off', loginPhone: '', saveError: '' };
vi.mock('@/lib/store', async (orig) => ({ ...(await orig<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (orig) => ({ ...(await orig<any>()), useScope: () => 'work' }));

describe('analytics in Work mode', () => {
  it('leave out personal rows and the Personal vs work chart', async () => {
    const { ExpenseAnalytics } = await import('@/components/pages/finance');
    const html = renderToString(h(ExpenseAnalytics, { biz: '*' }));
    expect(html).not.toContain('Personal vs work');
    expect(html).not.toMatch(/90,?909/);
    expect(html).toContain('222');
  });
});

describe('Finance Overview in Work mode', () => {
  it('does not show the net worth card', async () => {
    const { FinOverview } = await import('@/components/pages/finance');
    const html = renderToString(h(FinOverview));
    expect(html).not.toContain('Net worth');
  });
});

describe('Earning Goal in Work mode', () => {
  it('offers earnings analytics instead of the sales forecast', async () => {
    const { EarningGoal } = await import('@/components/pages/finance');
    const html = renderToString(h(EarningGoal));
    expect(html).toContain('Analytics');
    expect(html).not.toContain('Sales forecast');
  });
});
