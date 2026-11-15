// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  bud: [{ id: 5, name: 'Commercial fryer' }],
  exp: [
    { id: 1, desc: 'Fryer AMC', amt: 6000, date: today(), cat: 'Work', rm: true, rmType: 'AMC (Annual Maintenance Contract)', rmFor: 5 },
    { id: 2, desc: 'Thermostat', amt: 1500, date: today(), cat: 'Work', rm: true, rmType: 'Spare parts', rmFor: 5 },
    { id: 3, desc: 'New fryer', amt: 45000, date: today(), cat: 'Work' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🔧 an expense asks whether it is Repairs & Maintenance, then its type and the equipment', () => {
  const f = (n: string) => C.exp.f.find((x) => x.n === n)!;
  expect(f('rm')).toMatchObject({ t: 'checkbox', filter: true });
  expect(f('rmType').o).toEqual(expect.arrayContaining(['Servicing', 'AMC (Annual Maintenance Contract)', 'Spare parts', 'Repair']));
  expect(f('rmFor')).toMatchObject({ t: 'ref', ref: 'bud', showWhen: ['rm', ['on']] });
  const main = C.exp.sections![0][1];
  expect(main.slice(main.indexOf('cat'), main.indexOf('cat') + 4)).toEqual(['cat', 'rm', 'rmType', 'rmFor']);
});

it('Money Out analytics separates R&M running cost from purchases', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { ExpenseAnalytics } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ExpenseAnalytics, {})); });
  const t = el.textContent || '';
  expect(t).toContain('Repairs & maintenance');
  expect(t).toContain('R&M by type');
  expect(t).toContain('Commercial fryer');
});
