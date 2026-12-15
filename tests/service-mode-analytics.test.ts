// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { serviceMode } from '@/lib/serviceMode';
import { today } from '@/lib/util';
import { Budget, ExpenseAnalytics } from '@/components/pages/finance';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const budgets = [
  { id: 1, name: 'Hosting', kind: 'Service', tags: ['ONLINE'], lim: 100, share: 'Personal' },
  { id: 2, name: 'Haircut', kind: 'Service', tags: ['offline'], lim: 200, share: 'Personal' },
  { id: 3, name: 'Unclassified', kind: 'Service', tags: [], lim: 50, share: 'Personal' },
  { id: 4, name: 'Laptop', kind: 'Goods', tags: ['online'], lim: 1000, share: 'Personal' },
  { id: 5, name: 'Work hosting', kind: 'Service', tags: ['online'], lim: 500, share: 'Work', biz: ['7'] },
];
const expenses = [
  { id: 1, desc: 'Hosting', bud: '1', tags: ['offline'], amt: 60 },
  { id: 2, desc: 'Haircut', bud: '2', amt: 90 },
  { id: 3, desc: 'Other service', bud: '3', amt: 10 },
  { id: 4, desc: 'Laptop', bud: '4', amt: 999 },
  { id: 5, desc: 'Unlinked', bud: '', tags: ['online'], amt: 300 },
  { id: 6, desc: 'Cross scope link', bud: '5', amt: 20 },
].map((r) => ({ ...r, date: today(), share: 'Personal' }));
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {}, me: {} }, list: (k: string) => k === 'bud' ? budgets : k === 'exp' ? expenses : [], add() {}, patch() {}, del() {}, setKey() {}, vault: 'off' }) }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'life' }));
vi.mock('@/components/ui', async (o) => ({ ...(await o<any>()), Pie: ({ title, data }: any) => h('div', { 'data-chart': title }, JSON.stringify(data)), ListOrAnalytics: ({ analytics }: any) => analytics }));

it('classifies service tags case-insensitively and handles mixed and missing tags without counting goods', () => {
  expect(serviceMode({ kind: 'Service', tags: ['Online service'] })).toBe('Online services');
  expect(serviceMode({ kind: 'Service', tags: ['online', 'offline'] })).toBe('Online & offline services');
  expect(serviceMode({ kind: 'Service' })).toBe('Services without online/offline tags');
  expect(serviceMode({ kind: 'Goods', tags: ['online'] })).toBeNull();
  expect(serviceMode({ kind: 'Both', tags: ['offline'] })).toBeNull();
});
it('shows spending from linked service budgets and budgeted service amounts in their respective charts', async () => {
  const el = document.createElement('div'); const root = createRoot(el);
  const chartData = () => JSON.parse([...el.querySelectorAll('[data-chart]')].find((x) => x.getAttribute('data-chart') === '🌐 Online vs offline services')!.textContent!);
  await act(async () => root.render(h(ExpenseAnalytics)));
  expect(chartData()).toEqual({ 'Online services': 80, 'Offline services': 90, 'Services without online/offline tags': 10 });
  await act(async () => root.render(h(Budget)));
  expect(chartData()).toEqual({ 'Online services': 100, 'Offline services': 200, 'Services without online/offline tags': 50 });
  expect(el.textContent).not.toContain('🧭 Direct vs indirect');
  await act(async () => root.unmount());
});
