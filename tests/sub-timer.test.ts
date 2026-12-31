// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const setKey = vi.fn(), add = vi.fn();
const rows: Record<string, any[]> = { sch: [{ id: 1, title: 'Gym', from: '06:00', to: '07:00', rec: 'Daily', cat: 'Health', sub: [{ t: 'Warm up' }, { t: 'Weights' }] }] };
const store: any = { S: { prof: {} }, list: (k: string) => rows[k] || [], add, del() {}, patch() {}, setKey, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('▶ on a sub-activity times it, linked to its activity', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-sch', 'table');
  const { ScheduleWeek } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleWeek)); });
  const play = el.querySelector('button[aria-label="Start timer for Warm up"]') as HTMLElement;
  expect(play).toBeTruthy();
  await act(async () => { play.click(); await new Promise((r) => setTimeout(r, 50)); });
  expect(setKey.mock.calls.find(([k]) => k === 'ttRun')?.[1]).toMatchObject({ task: 'Gym › Warm up', todoId: 'sch:1', cat: 'Health' });
});

it('📝 What are you working on? offers schedule sub-activities too; picking one times it like its ▶', async () => {
  rows.schi = [{ id: 2, title: 'Night routine', from: '22:00', to: '22:30', rec: 'Daily', cat: 'Health', sub: [{ t: 'Toothbrushing' }] }];
  setKey.mockClear();
  const { TimeTracker } = await import('@/components/pages/timer');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(TimeTracker)); });
  const box = el.querySelector('input[name="task"]') as HTMLInputElement;
  await act(async () => { box.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'tooth'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  const opt = [...el.querySelectorAll('.sug-list li')].find((li) => /Toothbrushing/.test(li.textContent || '')) as HTMLElement;
  expect(opt.textContent).toMatch(/Night routine › Toothbrushing.*Ideal sub-activity/);
  await act(async () => { opt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  // the 🔗 Link list has it too, under the schedule's sub-activities
  const sel = el.querySelector('select[name="todoId"]') as HTMLSelectElement;
  expect(sel.selectedOptions[0]?.textContent).toBe('Night routine › Toothbrushing');
  expect(sel.selectedOptions[0]?.parentElement?.getAttribute('label')).toBe('↳ ✨ Ideal schedule sub-activities');
  await act(async () => { (box.form as HTMLFormElement).requestSubmit(); });
  expect(setKey.mock.calls.find(([k]) => k === 'ttRun')?.[1]).toMatchObject({ task: 'Night routine › Toothbrushing', todoId: 'schi:2', cat: 'Health' });
  await act(async () => { root.unmount(); });
});

it('▶ on a sub-activity in 🦉 night owl’s Activities view too', async () => {
  rows.schos = [{ id: 9, title: 'Late gym', from: '20:00', to: '21:00', rec: 'Daily', cat: 'Health', sub: [{ t: 'Stretch' }] }];
  setKey.mockClear();
  localStorage.setItem('lifemgr-sched-day', 'owlself'); localStorage.setItem('lifemgr-schi-mode', 'list'); localStorage.setItem('lifemgr-view-scho', 'list');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  const play = el.querySelector('button[aria-label="Start timer for Stretch"]') as HTMLElement;
  expect(play).toBeTruthy();
  await act(async () => { play.click(); await new Promise((r) => setTimeout(r, 50)); });
  expect(setKey.mock.calls.find(([k]) => k === 'ttRun')?.[1]).toMatchObject({ task: 'Late gym › Stretch', todoId: 'schos:9' });
});
