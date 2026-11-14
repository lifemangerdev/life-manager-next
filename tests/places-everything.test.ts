// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  sect: [{ id: 10, name: 'Sector 24' }],
  road: [{ id: 30, name: 'MG Road' }],
  plc: [{ id: 1, title: 'Home' }],
  bldg: [{ id: 2, name: 'Tower B', addr: 'Cyber City', sect: ['10'], road: '30' }],
  hotel: [{ id: 3, name: 'Oberoi', sect: '10' }],
  school: [{ id: 4, name: 'DPS' }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('📍 Places shows everything that is a place, with its kind, sector and road; filter by kind; a click opens its own tab', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.removeItem('lifemgr-places-view');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  const rows = () => [...el.querySelectorAll('table.all-places tbody tr')].map((tr) => tr.textContent || '');
  expect(el.textContent).toContain('🗂️ Everything (4)');
  expect(rows().length).toBe(4);
  const tower = rows().find((x) => x.includes('Tower B'))!;
  expect(tower).toContain('Office building');
  expect(tower).toContain('Sector 24');
  expect(tower).toContain('MG Road');
  await act(async () => { ([...el.querySelectorAll('[role="radio"]')].find((b) => /Hotel \(1\)/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(rows()).toHaveLength(1);
  expect(rows()[0]).toContain('Oberoi');
  await act(async () => { (el.querySelector('table.all-places tbody tr') as HTMLElement).click(); });
  expect(el.querySelector('[role="tab"][aria-selected="true"]')!.textContent).toMatch(/Hotels/);
});

it('the office buildings table shows Distance right after Address', async () => {
  localStorage.setItem('lifemgr-view-bldg', 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  await act(async () => { ([...el.querySelectorAll('[role="tab"]')].find((b) => /Office buildings/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const heads = [...el.querySelectorAll('thead th')].map((th) => (th.textContent || '').trim()).filter(Boolean);
  expect(heads[heads.findIndex((x) => /Address/.test(x)) + 1]).toMatch(/Distance/);
});
