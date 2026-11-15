// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { schi: [] };
const add = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

describe('＋ adding from the Day view', () => {
  it('starts each kind on that day, at the time clicked, for one grid step', async () => {
    const { dayAddDefaults } = await import('@/components/pages/planner');
    expect(dayAddDefaults('todo', '2026-11-16', '10:30', 15)).toEqual({ due: '2026-11-16', from: '10:30', to: '10:45' });
    expect(dayAddDefaults('goal', '2026-11-16', '09:00', 60)).toMatchObject({ by: '2026-11-16', from: '09:00', to: '10:00' });
    expect(dayAddDefaults('hab', '2026-11-16', '06:00', 30)).toMatchObject({ rec: 'Daily', start: '2026-11-16', from: '06:00', to: '06:30' });
    expect(dayAddDefaults('ev', '2026-11-16', '18:00')).toEqual({ date: '2026-11-16', time: '18:00', end: '18:30' });
    expect(dayAddDefaults('todo', '2026-11-16')).toEqual({ due: '2026-11-16' });
  });

  it('＋ Add → pick To-do → the to-do form opens on that day, and only that form shows', async () => {
    (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    localStorage.setItem('lifemgr-schi-mode', 'day');
    localStorage.setItem('lifemgr-sched-day', 'today');
    const { ScheduleIdeal } = await import('@/components/pages/planner');
    const el = document.createElement('div'); document.body.append(el);
    await act(async () => { createRoot(el).render(h(ScheduleIdeal as any)); });
    const btn = [...el.querySelectorAll('button')].find((b) => b.textContent === '＋ Add') as HTMLButtonElement;
    expect(btn).toBeTruthy();
    await act(async () => { btn.click(); });
    const opt = [...el.querySelectorAll('.dayadd-opt')].find((b) => /To-do/.test(b.textContent || '')) as HTMLButtonElement;
    expect(el.querySelectorAll('.dayadd-opt').length).toBe(4);
    await act(async () => { opt.click(); });
    const shown = [...el.querySelectorAll('.dayadd-forms > .modal-bg')];
    expect(shown.length).toBe(1);
    const form = shown[0].querySelector('form') as HTMLFormElement;
    expect(form.elements.namedItem('text')).toBeTruthy();
    expect((form.elements.namedItem('due') as HTMLInputElement).value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('clicking an empty spot on the grid adds at that time', async () => {
    localStorage.setItem('lifemgr-dayv-step', '60');
    const { ScheduleIdeal } = await import('@/components/pages/planner');
    const el = document.createElement('div'); document.body.append(el);
    await act(async () => { createRoot(el).render(h(ScheduleIdeal as any)); });
    const grid = el.querySelector('.dayv-grid') as HTMLElement;
    await act(async () => { grid.dispatchEvent(new MouseEvent('click', { bubbles: true, clientY: 10 * 52 + 5 })); });
    expect(el.querySelector('.dayadd h3')?.textContent).toContain('10:00');
    const opt = [...el.querySelectorAll('.dayadd-opt')].find((b) => /Event/.test(b.textContent || '')) as HTMLButtonElement;
    await act(async () => { opt.click(); });
    const form = el.querySelector('.dayadd-forms > .modal-bg form') as HTMLFormElement;
    expect((form.elements.namedItem('time') as HTMLInputElement).value).toBe('10:00');
  });
});

it('✏️ clicking an event (or to-do, goal, habit) block on the day opens its own edit form', async () => {
  const d = new Date(); const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  data.ev = [{ id: 7, title: 'Dentist', date: day, time: '16:30', end: '17:15' }];
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal as any)); });
  const card = [...el.querySelectorAll('.dayv-card.dayv-ev')].find((c) => /Dentist/.test(c.textContent || '')) as HTMLElement;
  expect(card).toBeTruthy();
  await act(async () => { card.click(); });
  const form = el.querySelector('.dayadd-forms > .modal-bg form') as HTMLFormElement;
  expect(form).toBeTruthy();
  expect((form.elements.namedItem('title') as HTMLInputElement).value).toBe('Dentist');
  expect((form.elements.namedItem('end') as HTMLInputElement).value).toBe('17:15');
  delete data.ev;
});
