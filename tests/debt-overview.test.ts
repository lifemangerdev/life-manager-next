// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  debt: [
    { id: 1, name: 'Car loan', gb: '👍 Good debt', direction: 'Owed', orig: 100000, bal: 60000, rate: 9, pay: 5000, payType: 'Monthly', share: 'Personal' },
    { id: 2, name: 'Card', gb: '👎 Bad debt', direction: 'Owed', orig: 20000, bal: 20000, rate: 36, share: 'Personal', due: '2020-01-01' },
    { id: 3, name: 'Ravi', direction: 'Lent', orig: 5000, bal: 3000, share: 'Personal' },
  ],
};
const store: any = { S: { prof: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🗺️ Debt › Overview: owed, owed to you, net, first to pay, and each debt’s progress', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const fin = await import('@/components/pages/finance');
  const Debts = (fin as any).Debts || (fin as any).Debt;
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Debts)); });
  const ov = [...el.querySelectorAll('[role=tab], .sub button')].find((b) => /Overview/.test(b.textContent || '')) as HTMLButtonElement;
  expect(ov).toBeTruthy();
  await act(async () => { ov.click(); });
  const txt = el.textContent || '';
  expect(txt).toContain('You owe');
  expect(txt).toMatch(/Pay\s*Card\s*first/);
  expect(txt).toContain('40% paid back');
  expect(el.querySelectorAll('.debt-ov-row').length).toBe(3);
  expect(el.querySelector('.debt-late')?.textContent).toMatch(/was due/);
  const { C } = await import('@/lib/config');
  expect(C.debt.f.find((f) => f.n === 'date')!.l).toBe('First taken on');
  expect(C.debt.f.find((f) => f.n === 'due')).toMatchObject({ l: 'Due / deadline', t: 'date' });
  expect(C.debt.f.find((f) => f.n === 'gb')).toMatchObject({ must: true, hideWhen: ['direction', ['Lent']] });
  expect(txt).toContain('👎 Bad debt');
});
