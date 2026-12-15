// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const D = '2026-11-07';
const rows: Record<string, any[]> = {
  ev: [{ id: 1, title: 'Wedding', date: D }],
  goal: [{ id: 2, title: 'Run 10k', by: D, share: 'Personal', status: 'Not started' }],
  todo: [{ id: 3, text: 'Pay rent', due: D, status: 'Not started' }],
  hab: [{ id: 4, name: 'Meditate', rec: 'Daily' }],
  bud: [
    { id: 5, name: 'EV Loader Vehicle', rec: 'Weekly', days: ['Mon'], use: 'Daily', share: 'Personal' },
    { id: 6, name: 'Archived payment', rec: 'Weekly', days: ['Mon'], arch: true },
    { id: 7, name: 'Daily payment', rec: 'Daily', share: 'Personal' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/util', async (o) => ({ ...(await o<any>()), today: () => D }));

it('the calendar shows events and goals by default, and the switches show or hide todo, meals, workouts and habits', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.removeItem('lifemgr-cal-show');
  localStorage.setItem('lifemgr-cal-view', 'week');
  const { Calendar } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Calendar)); });
  const toggles = [...el.querySelectorAll('.cal-tog')];
  expect(toggles.map((b) => [b.textContent?.replace('✓ ', ''), b.getAttribute('aria-pressed')])).toEqual([
    ['📅 Events', 'true'], ['🏔️ Goals', 'true'], ['🎊 Festivals & holidays', 'true'], ['☐ Todo', 'false'], ['🍽️ Meal plan', 'false'], ['🏋️ Workout plan', 'false'], ['🔁 Habits', 'false'], ['💳 Budget payments', 'true'],
    ['🎂 Birthday', 'true'], ['💍 Marriage anniversary', 'true'], ['🕊️ Death anniversary', 'true'],
  ]);
  const week = () => el.querySelector('.wk')!.textContent || '';
  expect(el.querySelector('.wk [data-date="2026-11-06"]')?.getAttribute('data-past')).toBe('true');
  expect(el.querySelector('.wk [data-date="2026-11-07"]:not([data-past])')).toBeTruthy();
  expect(el.querySelector('.wk [data-date="2026-11-08"]:not([data-past])')).toBeTruthy();
  expect(week()).toContain('Wedding');
  expect(week()).toContain('Run 10k');
  expect(week()).not.toContain('Pay rent');
  expect(week()).not.toContain('Meditate');
  await act(async () => { (toggles[3] as HTMLElement).click(); (toggles[6] as HTMLElement).click(); });
  expect(week()).toContain('Pay rent');
  expect(week()).toContain('Meditate');
  expect(JSON.parse(localStorage.getItem('lifemgr-cal-show')!)).toMatchObject({ todo: true, hab: true });
  const vehicleDays = () => [...el.querySelectorAll('.wkd')].filter((day) => day.textContent?.includes('EV Loader Vehicle'));
  expect(vehicleDays()).toHaveLength(1);
  expect(vehicleDays()[0].querySelector('.wkh .mu')?.textContent).toBe('Mon');
  expect(week()).not.toContain('Archived payment');
  expect(week()).not.toContain('Daily payment');
  await act(async () => el.querySelector<HTMLButtonElement>('[aria-label=Next]')!.click());
  expect(vehicleDays()).toHaveLength(1);
  expect(vehicleDays()[0].querySelector('.wkh .mu')?.textContent).toBe('Mon');
  await act(async () => (toggles[7] as HTMLElement).click());
  expect(vehicleDays()).toHaveLength(0);
});

it('status colour classes: Not started brown, In progress yellow, On hold blue, Completed green', async () => {
  const { statusCls } = await import('@/components/Crud');
  expect([statusCls('Not started'), statusCls('In progress'), statusCls('On hold'), statusCls('Completed'), statusCls('')]).toEqual(['s-not-started', 's-in-progress', 's-on-hold', 's-completed', 's-not-started']);
  const { readFileSync } = await import('node:fs');
  const css = readFileSync('app/globals.css', 'utf8');
  expect(css).toMatch(/--st-ns:#8b5a2b.*--st-ip:#fde68a.*--st-c:#bbf7d0/);
});

it('the calendar’s ＋ Add event is at the top, by Today, and opens the form for the day picked', async () => {
  const { Calendar } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Calendar)); });
  const top = el.querySelector('.cn')!;
  const btn = [...top.querySelectorAll('button')].find((b) => /Add event/.test(b.textContent || '')) as HTMLElement;
  expect(btn).toBeTruthy();
  // no second one at the bottom
  expect([...el.querySelectorAll('button')].filter((b) => /Add event/.test(b.textContent || '')).length).toBe(1);
  await act(async () => { btn.click(); });
  const form = [...document.querySelectorAll('form')].pop()!;
  expect((form.querySelector('input[name="date"]') as HTMLInputElement)?.value).toBe(D);
});

it('independently toggles birthdays and anniversaries and remembers the choices', async () => {
  const { Calendar } = await import('@/components/pages/planner');
  const host = document.body.appendChild(document.createElement('div'));
  let root = createRoot(host);
  rows.con = [
    { id: 8, name: 'Asha', bday: '2000-11-05' },
    { id: 9, name: 'Nina', anniv: '2010-11-06' },
    { id: 10, name: 'Dev', died: '2019-11-07' },
  ];
  store.S.me = { dob: '1990-11-08' };
  localStorage.setItem('lifemgr-cal-show', JSON.stringify({ ev: true }));
  localStorage.setItem('lifemgr-cal-view', 'week');
  const week = () => host.querySelector('.wk')!.textContent;
  const toggle = (name: string) => [...host.querySelectorAll<HTMLButtonElement>('.cal-tog')]
    .find((button) => button.textContent?.includes(name))!;
  try {
    await act(async () => root.render(h(Calendar)));
    expect(week()).toContain('Asha’s birthday');
    expect(week()).toContain('Your birthday');
    expect(week()).toContain('Nina’s anniversary');
    expect(week()).toContain('Remembering Dev');

    await act(async () => toggle('Birthday').click());
    expect(week()).not.toContain('birthday');
    expect(week()).toContain('Nina’s anniversary');
    expect(week()).toContain('Remembering Dev');

    await act(async () => toggle('Marriage anniversary').click());
    expect(week()).not.toContain('Nina’s anniversary');
    expect(week()).toContain('Remembering Dev');

    await act(async () => toggle('Death anniversary').click());
    expect(week()).not.toContain('Remembering Dev');
    expect(week()).toContain('Wedding');

    await act(async () => root.unmount());
    root = createRoot(host);
    await act(async () => root.render(h(Calendar)));
    for (const name of ['Birthday', 'Marriage anniversary', 'Death anniversary']) {
      expect(toggle(name).getAttribute('aria-pressed')).toBe('false');
    }
  } finally {
    await act(async () => root.unmount());
    host.remove();
    delete rows.con;
    store.S.me = {};
    localStorage.removeItem('lifemgr-cal-show');
  }
});
