// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  schi: [{ id: 1, title: 'Wake up', from: '05:00', to: '05:30', rec: 'Daily' }, { id: 2, title: 'Gym', from: '06:00', to: '07:00', rec: 'Daily' }],
  scho: [{ id: 9, title: 'gym', from: '18:00', to: '19:00', rec: 'Daily' }],
};
const patches: any[] = [], added: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => added.push([k, r]), del() {}, patch: (k: string, id: number, c: any) => patches.push([k, id, c]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const typeIn = async (i: HTMLInputElement, v: string) => {
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
};

it('✨ Ideal schedule (all): each activity once, early and night-owl times side by side, set here', async () => {
  const { IdealBothTimes } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(IdealBothTimes)); });
  expect([...el.querySelectorAll('tbody th')].map((t) => t.textContent?.trim())).toEqual(['Wake up', 'Gym']);
  const q = (l: string) => el.querySelector(`input[aria-label="${l}"]`) as HTMLInputElement;
  expect(q('Gym: night-owl start').value).toBe('18:00');
  await typeIn(q('Gym: night-owl end'), '19:30');
  expect(patches.at(-1)).toMatchObject(['scho', 9, { to: '19:30' }]);
  await typeIn(q('Wake up: night-owl start'), '09:00');
  expect(added.at(-1)?.[0]).toBe('scho');
  expect(added.at(-1)?.[1]).toMatchObject({ title: 'Wake up', from: '09:00', rec: 'Daily' });
});

it('⏸️ On / Off per schedule: off leaves it out of that schedule’s days; on where it isn’t adds it', async () => {
  const { IdealBothTimes, occursOn } = await import('@/components/pages/planner');
  expect(occursOn({ rec: 'Daily', off: true }, '2026-11-19')).toBe(false);
  expect(occursOn({ rec: 'Daily' }, '2026-11-19')).toBe(true);
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(IdealBothTimes)); });
  const q = (l: string) => el.querySelector(`input[aria-label="${l}"]`) as HTMLInputElement;
  expect(q('Gym: in night owl').checked).toBe(true);
  await act(async () => { q('Gym: in night owl').click(); });
  expect(patches.at(-1)).toMatchObject(['scho', 9, { off: true }]);
  expect(q('Wake up: in night owl').checked).toBe(false);
  const n = added.length;
  await act(async () => { q('Wake up: in night owl').click(); });
  expect(added.length).toBe(n + 1);
  expect(added.at(-1)?.[1]).toMatchObject({ title: 'Wake up', from: '05:00', to: '05:30' });
});
