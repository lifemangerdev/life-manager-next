// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  schi: [{ id: 1, title: 'Wake up', from: '05:00', to: '06:00', rec: 'Daily', cat: 'Health' }, { id: 4, title: 'Office', from: '09:00', to: '17:00', rec: 'Daily', cat: 'Work', delegatable: true }],
  scho: [{ id: 2, title: 'Late breakfast', from: '10:30', to: '11:00', rec: 'Daily', cat: 'Health' }],
  scha: [{ id: 3, title: 'Deep work', from: '12:00', to: '14:00', rec: 'Daily', cat: 'Work' }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey(k: string, v: any) { store.S[k] = v; }, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
const pick = async (el: Element, sel: string, re: RegExp) => { await act(async () => { ([...el.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLButtonElement).click(); }); };

it('📊 Schedule › Analytics follows the schedule tab picked: each ideal, all of them, today', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-sched-day', 'ideal'); localStorage.setItem('lifemgr-schi-mode', 'list');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  await pick(el, '.sub button', /Analytics/);
  // the schedule tabs are here too
  expect([...el.querySelectorAll('.sched-which button')].length).toBeGreaterThan(5);
  const text = () => el.textContent || '';
  await pick(el, '.sched-which button', /early morning/);
  expect(text()).toContain('🗓️ Activities');
  expect(text()).toMatch(/Planned a day \(average\)9 h/);
  expect(text()).toContain('🌗 Hours by time of day');
  await pick(el, '.sched-which button', /\(assisted\)/);
  expect(text()).toMatch(/Planned a day \(average\)2 h/);
  expect(text()).toContain('Deep work');
  await pick(el, '.sched-which button', /\(all\)/);
  expect(text()).toContain('Hours a day by category, in each ideal schedule');
  expect([...el.querySelectorAll('thead th')].map((t) => t.textContent)).toEqual(['Category', '🌅 Early morning', '🦉 Night owl', '✨ Assisted', '💪 Self-dependent', '🦉 Night owl (self-dependent)', '🌙 Night shift (self-dependent)', '⏱️ Temporary']);
  await pick(el, '.sched-which button', /Today/);
  expect(text()).toContain('Planned that day');
  expect(text()).toContain('Changed for that day');
});

it('📊 Analytics is a view after 📋 Activities and 🕒 Day, on every schedule tab', async () => {
  history.replaceState(null, '', '/'); document.body.innerHTML = '';
  localStorage.setItem('lifemgr-sched-day', 'owl'); localStorage.setItem('lifemgr-schi-mode', 'day');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  const views = () => [...el.querySelectorAll('[aria-label="Schedule view"] button')].map((b) => b.textContent);
  expect(views()).toEqual(['📋 Activities', '🕒 Day', '📊 Analytics']);
  await pick(el, '[aria-label="Schedule view"] button', /Analytics/);
  expect(el.textContent).toMatch(/Planned a day \(average\)0\.5 h/);
  expect(el.textContent).toContain('Late breakfast');
  for (const [tab, re] of [[/early morning/, /Planned a day \(average\)9 h/], [/\(assisted\)/, /Planned a day \(average\)2 h/], [/Today’s/, /Planned that day/], [/Tomorrow’s/, /Planned that day/]] as const) {
    await pick(el, '.sched-which button', tab);
    expect(views()).toEqual(['📋 Activities', '🕒 Day', '📊 Analytics']);
    expect(el.querySelector('[aria-label="Schedule view"] button[aria-pressed=true]')?.textContent).toBe('📊 Analytics');
    expect(el.textContent).toMatch(re);
  }
});
