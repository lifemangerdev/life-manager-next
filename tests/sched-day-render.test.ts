// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const t = today();
const wake = { id: 1, title: 'Wake up', from: '04:00', to: '04:30', rec: 'Daily' };
const gym = { id: 2, title: 'Gym', from: '06:00', to: '07:00', rec: 'Daily', times: { [t]: { from: '09:00', to: '10:00' } } };
const patches: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => (k === 'schi' ? [wake, gym] : []), add() {}, del() {}, patch(k: string, id: number, c: any) { patches.push([k, id, c]); }, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it("📅 Today's schedule: the ideal activities with today's own times, and a start change keeps the duration", async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-sched-day', 'today'); localStorage.setItem('lifemgr-schi-mode', 'list'); localStorage.setItem('lifemgr-view-schi', 'table');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  expect(el.textContent).toContain('✨ Ideal schedule');
  expect(el.textContent).toContain('🌅 Tomorrow’s schedule');
  expect(el.textContent).not.toContain('Shifted day');
  const start = el.querySelector('input[aria-label="Gym: start"]') as HTMLInputElement;
  expect(start.value).toBe('09:00');
  expect(start.closest('.daytime-today')).not.toBeNull();
  expect((el.querySelector('input[aria-label="Gym: duration in minutes"]') as HTMLInputElement).value).toBe('60');
  expect(el.textContent).toContain('↺ Ideal');
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  // typing doesn't save (nor re-order the list): a half-typed time stays put
  const n = patches.length;
  await act(async () => { set.call(start, '01:00'); start.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { set.call(start, '11:00'); start.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(patches.length).toBe(n);
  expect((el.querySelector('input[aria-label="Gym: end"]') as HTMLInputElement).value).toBe('12:00');
  // moving to the end box (still in the same activity) doesn't save either
  const end = el.querySelector('input[aria-label="Gym: end"]') as HTMLInputElement;
  await act(async () => { start.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: end })); });
  expect(patches.length).toBe(n);
  // leaving the activity's boxes saves, keeping the duration
  await act(async () => { end.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null })); });
  expect(patches.at(-1)).toEqual(['schi', 2, { times: { [t]: { from: '11:00', to: '12:00' } } }]);
  // the list view (the default) has them too
  localStorage.setItem('lifemgr-view-schi', 'list');
  const el2 = document.createElement('div'); document.body.append(el2);
  await act(async () => { createRoot(el2).render(h(ScheduleIdeal)); });
  expect(el2.querySelector('.lines')).not.toBeNull();
  expect((el2.querySelector('.lines input[aria-label="Gym: start"]') as HTMLInputElement).value).toBe('09:00');
  expect(el2.querySelector('.lines input[aria-label="Gym: end"]')).not.toBeNull();
  expect(el2.querySelector('.lines input[aria-label="Gym: duration in minutes"]')).not.toBeNull();
  await act(async () => {
    ([...el2.querySelectorAll<HTMLButtonElement>('.sched-which button')].find((button) => button.textContent?.includes('Tomorrow’s schedule'))!).click();
  });
  const tomorrowStart = el2.querySelector('input[aria-label="Gym: start"]');
  expect(tomorrowStart).not.toBeNull();
  expect(tomorrowStart?.closest('.daytime-today')).toBeNull();
  // the ideal time is still listed in ✨ Ideal schedule (all)
  await act(async () => { (([...el.querySelectorAll('button')].find((b) => b.textContent === '✨ Ideal schedule (all)')) as HTMLButtonElement).click(); });
  expect(el.querySelector<HTMLInputElement>('input[aria-label="Gym: early-morning start"]')?.value).toBe('06:00');
  expect(el.querySelector('input[aria-label="Gym: start"]')).toBeNull();
});

it('shows duration only in the activity sentence on mobile Today, with the editor available tomorrow', async () => {
  const original = window.matchMedia;
  window.matchMedia = (media) => ({
    media, matches: media === '(max-width: 700px)', onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
    dispatchEvent: () => true,
  });
  localStorage.setItem('lifemgr-sched-day', 'today');
  localStorage.setItem('lifemgr-schi-mode', 'list');
  localStorage.setItem('lifemgr-view-m-schi', 'list');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  try {
    await act(async () => root.render(h(ScheduleIdeal)));
    expect(el.querySelector('.lines')?.textContent).toContain('for 60 min (1 hr)');
    expect(el.querySelector('[aria-label="Gym: duration in minutes"]')).toBeNull();
    await act(async () => [...el.querySelectorAll<HTMLButtonElement>('.sched-which button')]
      .find((button) => button.textContent?.includes('Tomorrow’s schedule'))!.click());
    expect(el.querySelector('[aria-label="Gym: duration in minutes"]')).not.toBeNull();
  } finally {
    await act(async () => root.unmount());
    window.matchMedia = original;
    el.remove();
  }
});
