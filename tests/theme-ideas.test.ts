// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { themeNow } from '@/lib/dnd';
import { C, rowScope } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { pcat: [{ id: 1, name: 'Health' }], wcat: [{ id: 1, name: 'Sales' }], biz: [{ id: 7, name: 'Acme' }], wk: [{ id: 8, company: 'Globex' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const at = (t: string) => new Date(`2026-11-02T${t}:00`);

it('by time of day: dark from evening to morning, at your hours', () => {
  const p = { mode: 'time' };
  expect(themeNow(p, at('18:59'))).toBe('light');
  expect(themeNow(p, at('19:00'))).toBe('dark');
  expect(themeNow(p, at('02:00'))).toBe('dark');
  expect(themeNow(p, at('06:00'))).toBe('light');
  expect(themeNow({ mode: 'time', darkFrom: '21:00', darkTo: '05:00' }, at('20:00'))).toBe('light');
  expect(themeNow({ mode: 'dark' }, at('12:00'))).toBe('dark');
  expect(themeNow({ mode: 'auto' }, at('12:00'))).toBe('auto');
  expect(themeNow({}, at('23:00'))).toBe('light');
});

it('an idea asks personal or work, which work, then the area for each', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  const root = createRoot(el);
  await act(async () => { root.render(h(Crud as any, { k: 'idea', empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add(); });
  const box = (n: string) => el.querySelector(`[data-f="${n}"]`) as HTMLElement;
  const share = el.querySelector('[name="share"]') as HTMLSelectElement;
  const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!;
  const pick = async (v: string) => { await act(async () => { set.call(share, v); share.dispatchEvent(new Event('change', { bubbles: true })); }); return [box('biz').hidden, box('area').hidden, box('wcat').hidden]; };
  expect(await pick('Personal')).toEqual([true, false, true]);
  expect(await pick('Work')).toEqual([false, true, false]);
  expect(await pick('Both')).toEqual([false, false, false]);
  // 🔎 a dropdown: its choices show once it's opened
  await act(async () => { (box('biz').querySelector('input[type=search]') as HTMLInputElement).focus(); });
  expect(box('biz').textContent).toContain('Acme');
  expect(box('biz').textContent).toContain('Globex');
  expect(rowScope(C.idea, { share: 'Work' })).toBe('work');
  await act(async () => { root.unmount(); });
});
