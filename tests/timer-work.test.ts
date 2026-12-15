// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let scope = 'work';
const rows: Record<string, any[]> = {
  pcat: [{ id: 1, name: 'Work', icon: '💼' }, { id: 2, name: 'Health', icon: '💪' }],
  wcat: [{ id: 1, name: 'Sales', icon: '💰' }],
  biz: [{ id: 7, name: 'Acme' }],
  todo: [{ id: 1, text: 'Call lead', cat: 'Work', wcat: 'Sales', status: 'Not started' }, { id: 2, text: 'Gym', cat: 'Health', status: 'Not started' }],
  tt: [{ id: 5, date: '2026-11-01', task: 'Old call', cat: 'Work', wcat: 'Sales', start: '09:00', end: '10:00', mins: 60 }],
};
const setKey = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));

const show = async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { TimeTracker } = await import('@/components/pages/timer');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(TimeTracker)); });
  return el;
};

it('Work asks the business area, offers no personal tasks, and saves it', async () => {
  const el = await show();
  const form = el.querySelector('form.tt-run') as HTMLFormElement;
  expect(form.textContent).toContain('Business area');
  expect(form.textContent).not.toContain('Category');
  expect(form.textContent).not.toContain('Health');
  expect(form.textContent).not.toContain('Gym');
  expect(form.textContent).toContain('Call lead');
  (form.elements.namedItem('wcat') as HTMLSelectElement).value = 'Sales';
  (form.elements.namedItem('work') as HTMLSelectElement).value = 'biz:7';
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  expect(setKey.mock.calls.at(-1)![1]).toMatchObject({ cat: 'Work', wcat: 'Sales', work: 'biz:7' });
  // the entries' form doesn't ask the life area either, and keeps it Work
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /^＋/.test(b.textContent || '')) as HTMLElement).click(); });
  const add = [...el.querySelectorAll('form')].find((f) => f.querySelector('[data-f="wcat"]')) as HTMLFormElement;
  expect(add.querySelector('[data-f="cat"]')).toBeNull();
  expect((add.elements.namedItem('cat') as HTMLInputElement).value).toBe('Work');
  expect((add.querySelector('[data-f="wcat"]') as HTMLElement).hidden).toBe(false);
});

it('a running timer shows its business area in Work, and the life area in Personal', async () => {
  store.S = { prof: {}, me: {}, ttRun: { task: 'Call lead', cat: 'Work', wcat: 'Sales', start: new Date().toISOString() } };
  const work = (await show()).querySelector('.tt-run')!.textContent!;
  expect(work).toContain('Sales');
  expect(work).not.toContain('💼 Work');
  scope = 'life';
  store.S = { prof: {}, me: {}, ttRun: { task: 'Gym', cat: 'Health', start: new Date().toISOString() } };
  const life = await show();
  expect(life.querySelector('.tt-run')!.textContent).toContain('Health');
});

it('👤 Personal mode shows no business or job, nor business area, in the entries or the timer', async () => {
  scope = 'life';
  store.S = { prof: {}, me: {} }; // no timer running: its start form shows
  const el = await show();
  rows.tt.push({ id: 6, date: '2026-11-02', task: 'Gym session', cat: 'Health', start: '07:00', end: '08:00', mins: 60 });
  const el2 = await show();
  expect(el2.textContent).toContain('Gym session');
  expect(el2.textContent).not.toMatch(/Which business or job|Business area/);
  rows.tt.pop();
  expect(el.textContent).not.toMatch(/Which business or job|Business area/);
  const form = el.querySelector('form.tt-run') as HTMLFormElement;
  // 🏷️ the category is a searchable pick: open it and choose Work
  const box = [...form.querySelectorAll('[role="combobox"]')].find((b) => /category/i.test(b.getAttribute('aria-label') || '')) as HTMLInputElement;
  await act(async () => { box.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); });
  const opt = [...box.parentElement!.querySelectorAll('[role="option"]')].find((o) => /Work/.test(o.textContent || '')) as HTMLElement;
  await act(async () => { opt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  expect((form.elements.namedItem('cat') as HTMLInputElement).value).toBe('Work');
  expect(form.textContent).not.toMatch(/Which business or job|Business area/);
  scope = 'work';
});

it('colors tracked task charts from Activity List, including schedule sub-activities', async () => {
  const { today } = await import('@/lib/util');
  scope = 'life';
  rows.act = [{ id: 1, name: 'Brush', share: 'Personal', activityColor: '#345678' }];
  rows.tt.push({ id: 9, date: today(), task: 'Morning routine › Brush', cat: 'Health', mins: 15 });
  localStorage.setItem('lifemgr-chart-timetracker', 'pie');
  const el = await show();
  try {
    const analytics = [...el.querySelectorAll('button')].find(button => button.textContent?.includes('Analytics'))!;
    await act(async () => analytics.click());
    expect(el.querySelector('svg [aria-label^="Morning routine › Brush:"]')?.getAttribute('fill')).toBe('#345678');
    const bar = [...el.querySelectorAll('button')].find(button => button.textContent === '▤ Bar')!;
    await act(async () => bar.click());
    expect(el.querySelector<HTMLElement>('.hb-row[aria-label^="Morning routine › Brush:"] i')?.style.backgroundColor).toBe('rgb(52, 86, 120)');
  } finally {
    rows.tt.pop();
    delete rows.act;
    scope = 'work';
    localStorage.removeItem('lifemgr-chart-timetracker');
  }
});
