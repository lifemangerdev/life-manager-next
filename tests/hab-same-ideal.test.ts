// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🎯 habit: End time "Same as start time" copies and locks it; ⏳ Ideal duration is asked', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const { C } = await import('@/lib/config');
  expect(C.hab.f.find((x) => x.n === 'idealDur')).toMatchObject({ l: 'Ideal duration', opt: true });
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'hab', empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add(); });
  const form = el.querySelector('form') as HTMLFormElement;
  const from = form.elements.namedItem('from') as HTMLInputElement, to = form.elements.namedItem('to') as HTMLInputElement, same = form.elements.namedItem('toSame') as HTMLInputElement;
  expect(form.elements.namedItem('idealDur')).toBeTruthy();
  const setV = (i: HTMLInputElement, v: string) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); };
  await act(async () => { setV(from, '07:00'); });
  await act(async () => { same.click(); });
  expect(to.value).toBe('07:00'); expect(to.readOnly).toBe(true);
  await act(async () => { setV(from, '07:30'); });
  expect(to.value).toBe('07:30');
  await act(async () => { same.click(); });
  expect(to.readOnly).toBe(false);
});

it('🕰️ habit: Time of day fills from the start (else end) time; no Reminder sound per habit', async () => {
  const { Crud } = await import('@/components/Crud');
  const { C, habTimes } = await import('@/lib/config');
  expect(C.hab.f.some((x) => x.n === 'sound')).toBe(false); // one Habit sound for all, in Settings
  expect(habTimes({ to: '20:00' })).toEqual(['🌇 Evening']);
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'hab', empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add(); });
  const form = el.querySelector('form') as HTMLFormElement;
  const setV = (i: HTMLInputElement, v: string) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); };
  await act(async () => { setV(form.elements.namedItem('to') as HTMLInputElement, '20:00'); });
  const vals = () => [...form.querySelectorAll('[data-f="todSet"] input')].filter((i: any) => i.type === 'hidden' || i.checked).map((i: any) => i.value);
  expect(vals()).toContain('🌇 Evening');
  await act(async () => { setV(form.elements.namedItem('from') as HTMLInputElement, '06:30'); });
  expect(vals()).toContain('🌅 Morning');
  expect(vals()).not.toContain('🌇 Evening');
});
