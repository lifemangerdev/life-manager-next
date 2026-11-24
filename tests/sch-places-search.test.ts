// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { plc: [{ id: 1, title: 'Gym' }, { id: 2, title: 'Park' }, { id: 3, title: 'Office' }], room: [] };
const added: any[] = [];
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => { added.push([k, r]); (data[k] ||= []).push(r); }, patch() {}, del() {}, setKey() {}, vault: 'off' }) }));

const type = async (inp: HTMLInputElement, v: string) => act(async () => { inp.focus(); inp.dispatchEvent(new MouseEvent('click', { bubbles: true })); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(inp, v); inp.dispatchEvent(new Event('input', { bubbles: true })); });
const picked = (el: HTMLElement) => [...el.querySelectorAll('input[type=hidden][name=plc]')].map((x) => (x as HTMLInputElement).value);

it('📍 a schedule activity’s / habit’s Places: a searchable dropdown to pick several, or ＋ create one', async () => {
  const { RefMany } = await import('@/components/Crud');
  const { C } = await import('@/lib/config');
  for (const k of ['sch', 'schi', 'hab']) expect(C[k].f.find((f) => f.n === 'plc')).toMatchObject({ many: true, search: true });
  const f = C.sch.f.find((x) => x.n === 'plc')!;
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h('form', null, h(RefMany, { f, initial: ['1'] }))); });
  expect(el.querySelector('input[type=checkbox]')).toBeNull(); // not a tick list
  const inp = el.querySelector('input:not([type=hidden])') as HTMLInputElement;
  await type(inp, 'par');
  const opt = [...el.querySelectorAll('li')].find((x) => x.textContent?.includes('Park')) as HTMLElement;
  expect(opt).toBeTruthy();
  expect([...el.querySelectorAll('li')].some((x) => x.textContent?.includes('Office'))).toBe(false);
  await act(async () => { opt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  expect(picked(el)).toEqual(['1', '2']);
  await type(inp, 'Swimming pool');
  const make = [...el.querySelectorAll('li')].find((x) => /Swimming pool/.test(x.textContent || '') && /＋/.test(x.textContent || '')) as HTMLElement;
  await act(async () => { make.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  expect(added[0]).toMatchObject(['plc', { title: 'Swimming pool' }]);
  expect(picked(el)).toHaveLength(3);
});

it('📍 with no places yet, it still offers ＋ create', async () => {
  data.plc = [];
  const { RefMany } = await import('@/components/Crud');
  const { C } = await import('@/lib/config');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h('form', null, h(RefMany, { f: C.hab.f.find((x) => x.n === 'plc')!, initial: [] }))); });
  expect(el.querySelector('input:not([type=hidden])')).not.toBeNull();
});
