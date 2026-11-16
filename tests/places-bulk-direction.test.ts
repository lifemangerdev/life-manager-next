// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { compass } from '@/lib/distance';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const link = (lat: number, lon: number) => `https://www.google.com/maps/@${lat},${lon},17z/data=!3d${lat}!4d${lon}`;
const data: Record<string, any[]> = {
  sect: [{ id: 10, name: 'Sector 24', city: 'Gurugram', notes: 'secret note', borders: ['11'] }, { id: 11, name: 'Sector 4', city: 'Gurugram' }],
  school: [{ id: 1, name: 'North School', addr: link(28.56, 77.03), notes: 'school note' }, { id: 2, name: 'West School', addr: link(28.46, 76.93) }],
};
const patches: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch(k: string, id: any, c: any) { patches.push([k, id, c]); }, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('compass: the way from you to a place', () => {
  const me = { lat: 28.46, lon: 77.03 };
  expect(compass(me, { lat: 28.56, lon: 77.03 })).toBe('North');
  expect(compass(me, { lat: 28.36, lon: 77.13 })).toBe('South East');
  expect(compass(me, { lat: 28.46, lon: 76.93 })).toBe('West');
  expect(compass(me, { lat: 28.56, lon: 76.93 })).toBe('North West');
});

it('Places tables: 🧭 Direction from you, no Notes column, one Borders column; bulk set a field on ticked rows', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (ok: any) => ok({ coords: { latitude: 28.46, longitude: 77.03 } }) } });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403, json: async () => ({}) })));
  localStorage.setItem('lifemgr-dist-on', '1'); localStorage.removeItem('lifemgr-dist'); localStorage.setItem('lifemgr-view-school', 'table'); localStorage.setItem('lifemgr-view-sect', 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); await new Promise((r) => setTimeout(r, 30)); });
  const tab = (re: RegExp) => [...el.querySelectorAll('[role="tab"]')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab(/Schools/).click(); await new Promise((r) => setTimeout(r, 30)); });
  const row = (n: string) => [...el.querySelectorAll('tbody tr')].find((tr) => (tr.querySelector('td.tname')?.textContent || '').includes(n))!;
  expect(row('North School').textContent).toContain('North');
  expect(row('West School').textContent).toContain('West');
  const heads = () => [...el.querySelectorAll('thead th')].map((th) => th.textContent || '');
  expect(heads().some((x) => /Notes/.test(x))).toBe(false);
  expect(el.textContent).not.toContain('school note');
  // bulk: tick both, set Board
  const ticks = [...el.querySelectorAll('tbody input.selck')] as HTMLInputElement[];
  await act(async () => { ticks.forEach((t) => t.click()); });
  const fieldSel = el.querySelector('select[aria-label="Field to set"]') as HTMLSelectElement;
  await act(async () => { fieldSel.value = 'board'; fieldSel.dispatchEvent(new Event('change', { bubbles: true })); });
  // 🔎 the value is picked from a searchable dropdown
  const box = el.querySelector('.bulkset-pick [role="combobox"]') as HTMLInputElement;
  await act(async () => { box.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); });
  const opt = [...el.querySelectorAll('.bulkset-pick [role="option"]')].find((o) => /^CBSE/.test(o.textContent || '')) as HTMLElement;
  await act(async () => { opt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === 'Set on 2') as HTMLButtonElement).click(); });
  expect(patches.filter(([k]) => k === 'school').map(([, id, c]) => [id, c.board])).toEqual([[1, 'CBSE'], [2, 'CBSE']]);
  // sectors: Borders once
  await act(async () => { tab(/Sector/).click(); });
  expect(heads().filter((x) => /Borders/.test(x)).length).toBe(1);
  vi.unstubAllGlobals();
});
