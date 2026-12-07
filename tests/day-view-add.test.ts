// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.scrollIntoView ??= vi.fn();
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

it('⏱️ each block has a timer button, and ⤢ Fit to screen shows the whole day', async () => {
  const d = new Date(); const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  data.todo = [{ id: 5, text: 'Write report', due: day, from: '14:00', to: '15:00' }];
  const keys: any[] = [];
  store.setKey = (k: string, v: any) => keys.push([k, v]);
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal as any)); });
  const tt = el.querySelector('button[aria-label="Start timer: Write report"]') as HTMLButtonElement;
  expect(tt).toBeTruthy();
  await act(async () => { tt.click(); });
  expect(keys.find(([, v]) => v?.todoId === '5')?.[1].task).toBe('Write report');
  // the edit form didn't open: the timer button is its own
  expect(el.querySelector('.dayadd-forms > .modal-bg')).toBeNull();
  const fit = [...el.querySelectorAll('button')].find((b) => /Fit to screen/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { fit.click(); });
  const grid = el.querySelector('.dayv-grid') as HTMLElement;
  expect(parseFloat(grid.style.height)).toBeLessThanOrEqual(window.innerHeight * 0.7);
  expect(el.querySelector('.dayv.fit')).not.toBeNull();
  delete data.todo; store.setKey = () => {};
});

it('🕒 Anytime folds away: closed to start, its count shown, opened with a click', async () => {
  const d = new Date(); const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  localStorage.removeItem('lifemgr-dayv-any');
  data.todo = [{ id: 8, text: 'Buy milk', due: day }];
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal as any)); });
  const tog = el.querySelector('.dayv-any-tog') as HTMLButtonElement;
  expect(tog.textContent).toContain('Anytime (1)');
  expect(el.textContent).not.toContain('Buy milk');
  await act(async () => { tog.click(); });
  expect(el.textContent).toContain('Buy milk');
  expect(localStorage.getItem('lifemgr-dayv-any')).toBe('1');
  delete data.todo;
});

it('⏱ Now scrolls to the now line, in the Day view and in Today’s list', async () => {
  const seen: string[] = [];
  (Element.prototype as any).scrollIntoView = function (this: HTMLElement) { seen.push(this.className); };
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal as any)); });
  const now = [...el.querySelectorAll('button')].find((b) => /⏱ Now/.test(b.textContent || '')) as HTMLButtonElement;
  expect(now).toBeTruthy();
  await act(async () => { now.click(); });
  expect(seen.some((c) => c.includes('dayv-now'))).toBe(true);
});

it('📄 an activity on Today’s Day view opens as a page: that day’s time, and its sub-activities to tick', async () => {
  data.schi = [{ id: 11, title: 'Morning routine', rec: 'Daily', from: '06:00', to: '07:00', sub: [{ t: 'Brush teeth' }, { t: 'Shower' }] }];
  const patches: any[] = [];
  store.patch = (k: string, id: any, ch: any) => patches.push([k, id, ch]);
  localStorage.setItem('lifemgr-sched-day', 'today');
  localStorage.setItem('lifemgr-schi-mode', 'day');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal as any)); });
  const card = [...el.querySelectorAll('.dayv-card.dayv-open')].find((c) => /Morning routine/.test(c.textContent || '')) as HTMLElement;
  expect(card).toBeTruthy();
  await act(async () => { card.click(); });
  const page = document.querySelector('.actday') as HTMLElement;
  expect(page.textContent).toContain('Today’s time');
  expect(page.querySelector('input[aria-label="Morning routine: start"]')).toBeTruthy();
  const box = page.querySelector('.chk-cyc') as HTMLButtonElement;
  await act(async () => { box.click(); });
  const subPatch = patches.find(([k, id, ch]) => k === 'schi' && id === 11 && ch.sub);
  expect(subPatch?.[2].sub[0]).toMatchObject({ t: 'Brush teeth', d: true });
  // the ideal activity's own time wasn't touched
  expect(patches.some(([, , ch]) => 'from' in ch || 'to' in ch)).toBe(false);
  delete data.schi; store.patch = () => {};
});
