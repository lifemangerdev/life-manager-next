// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  scha: [{ id: 1, title: 'Wake up', from: '05:00', to: '06:00', rec: 'Daily', cat: 'Health' }, { id: 4, title: 'Office', from: '09:00', to: '17:00', rec: 'Daily', cat: 'Work' }, { id: 6, title: 'Emails', from: '17:00', to: '17:30', rec: 'Daily', cat: 'Work' }],
  scho: [{ id: 2, title: 'Late breakfast', from: '10:30', to: '11:00', rec: 'Daily', cat: 'Health' }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey(k: string, v: any) { store.S[k] = v; }, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
const pick = async (el: Element, sel: string, re: RegExp) => { await act(async () => { ([...el.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };

it('🗺️ Schedule › Overview: a card per schedule tab, each opening its tab', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  history.replaceState(null, '', '/');
  localStorage.setItem('lifemgr-sched-day', 'ov'); localStorage.setItem('lifemgr-schi-mode', 'list');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  expect(el.querySelector('.sched-which button')?.textContent).toBe('🗺️ Overview');
  const overview = el.querySelector('.schedule-overview')!;
  expect([...overview.children].map((group) => {
    if (group.tagName === 'HR') return 'Divider';
    return [...group.querySelectorAll('h2, .hc h3')].map((heading) => heading.textContent);
  })).toEqual([
    ['📅 Today’s schedule', '🌅 Tomorrow’s schedule'],
    'Divider',
    ['✨ Ideal schedule (all)'],
    'Divider',
    ['Assisted', '🤝 Ideal schedule (early morning) (assisted)'],
    'Divider',
    ['Self-dependent', '💪 Ideal schedule (early morning) (self-dependent)', '🌙 Ideal schedule (night owl) (self-dependent)', '🌙 Ideal schedule (night shift) (self-dependent)'],
    'Divider',
    ['Temporary', '⏱️ Temporary schedule'],
    'Divider',
    ['⚙️ Settings'],
  ]);
  const tabLabels = [...el.querySelectorAll('.sched-which button')].map((b) => b.textContent);
  expect(tabLabels).not.toContain('✨ Ideal schedule (early morning)');
  expect(tabLabels).not.toContain('🦉 Ideal schedule (night owl)');
  const all = [...el.querySelectorAll('.hg .hc')].find((c) => /Ideal schedule \(all\)$/.test(c.querySelector('h3')?.textContent || '')) as HTMLElement;
  expect(all.textContent).toContain('4');
  await act(async () => { all.click(); });
  expect(el.querySelector('.sched-which button[aria-selected=true]')?.textContent).toBe('✨ Ideal schedule (all)');
});

it('👆 Schedule analytics: a slice clicked lists its activities', async () => {
  history.replaceState(null, '', '/'); document.body.innerHTML = '';
  localStorage.setItem('lifemgr-sched-day', 'assist'); localStorage.setItem('lifemgr-schi-mode', 'an');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  await pick(el, '[aria-label="Schedule view"] button', /Analytics/);
  const slice = [...el.querySelectorAll('[role=img][aria-label^="Work"]')][0] as HTMLElement;
  expect(slice).toBeTruthy();
  await act(async () => { slice.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  const box = el.querySelector('.sched-slice') as HTMLElement;
  expect(box.textContent).toContain('Office');
  expect(box.textContent).toContain('Emails');
  expect(box.textContent).not.toContain('Wake up');
  expect(el.textContent).toContain('2 activities · 8.5 h a day');
  await pick(el, 'button', /✕ Close/);
  expect(el.querySelector('.sched-slice')).toBeNull();
});

it('ℹ️ Schedule › Overview has Info on / off: off shows just each card’s title, and it’s remembered', async () => {
  history.replaceState(null, '', '/'); document.body.innerHTML = '';
  localStorage.setItem('lifemgr-sched-day', 'ov'); localStorage.removeItem('lifemgr-noinfo-schedov');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  const tog = () => el.querySelector('.info-tog') as HTMLButtonElement;
  expect(tog().textContent).toBe('ℹ️ Info on');
  expect(el.querySelectorAll('.hg .hc .row').length).toBeGreaterThan(0);
  await act(async () => { tog().click(); });
  expect(tog().textContent).toBe('ℹ️ Info off');
  expect(el.querySelectorAll('.hg .hc .row').length).toBe(0);
  expect(el.querySelectorAll('.hg .hc h3').length).toBe(9);
  expect(localStorage.getItem('lifemgr-noinfo-schedov')).toBe('1');
});
