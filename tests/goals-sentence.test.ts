// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const T = today();
const data: Record<string, any[]> = {
  goal: [{ id: 1, title: 'Run a marathon', share: 'Both', biz: ['5', 'wk:6'], area: 'Health', tags: ['fitness', 'training'], by: T, byT: '18:00', horizon: '1 year', plc: '7', why: 'stay fit', deleg: '', status: 'In progress', photo: { id: 'p1', url: 'https://x.test/run.jpg' } }],
  todo: [{ id: 2, text: 'Call the bank', share: 'Both', work: 'biz:5', tags: ['admin'], due: T, dueT: '11:00', horizon: '1 day', why: 'to fix my card', deleg: '9', status: 'Not started' }],
  biz: [{ id: 5, name: 'Studio' }],
  wk: [{ id: 6, company: 'Acme', role: 'Designer' }],
  con: [{ id: 9, name: 'Ravi' }],
  plc: [{ id: 7, title: 'Central Park' }],
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {}, me: {}, missions: { '5': { vision: 'Make design accessible.' } } }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' }) }));

it('🗣️ Vision and Goals › All: goals read "Complete …", to-dos "Do …", with their cover photo', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(GoalsOverview, { open: () => {} })); });
  const txt = (el.textContent || '').replace(/\s+/g, ' ');
  // "Run a marathon" starts with an action: no "Complete" in front
  expect(txt).toMatch(/Run a marathon of .*Health.* at Central Park before the end of .+ at 6:00 pm \(Evening\) to stay fit\. Assigned to me\. For Studio, Acme · Designer\. · #fitness #training/i);
  expect(txt).not.toMatch(/Do Call the bank/); expect(txt).not.toMatch(/Complete Run a marathon/);
  expect(txt).toMatch(/Call the bank .*before the end of .+ at 11:00 am \(Morning\) to fix my card\. Assigned to Ravi\. For Studio\. · #admin/i);
  expect(txt).not.toMatch(/within/);
  expect(el.querySelector('u.ov-place')?.textContent).toBe('Central Park');
  const owner = el.querySelector<HTMLSelectElement>('select[aria-label="Whose statement"]')!;
  await act(async () => {
    owner.value = '5';
    owner.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(el.querySelector('.stmt.show')?.textContent).toMatch(/Make design accessible\.For Studio\.$/);
  expect(el.querySelector('img.ov-cover')?.getAttribute('src')).toBe('https://x.test/run.jpg');
});

it('🗣️ "Do" / "Complete" only when the name doesn’t already start with an action', async () => {
  const { startsWithAction } = await import('@/components/pages/goals');
  expect(startsWithAction('Give and note exact measurements to care tags')).toBe(true);
  expect(startsWithAction('Call the bank')).toBe(true);
  expect(startsWithAction('Tax return 2026')).toBe(false);
  expect(startsWithAction('Marathon')).toBe(false);
});

it('📅 Today rows leave out the deadline box (it’s today); other sections keep it', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(GoalsOverview, { open: () => {} })); });
  const todaySec = el.querySelector('section[aria-label="Today"]') as HTMLElement;
  expect(todaySec).toBeTruthy();
  expect(todaySec.querySelectorAll('input.ov-date-chip').length).toBe(0);
  expect(todaySec.querySelectorAll('select.goal-status-chip').length).toBeGreaterThan(0);
});

it('uses summary text as the heading in standard and grouped galleries', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-goal', 'gallery');
  localStorage.setItem('lifemgr-view-todo', 'gallery');
  const { Goals } = await import('@/components/pages/goals');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const click = async (selector: string, label: string) => {
    const button = [...el.querySelectorAll<HTMLButtonElement>(selector)].find((item) => item.textContent?.includes(label));
    expect(button).toBeDefined();
    await act(async () => button!.click());
  };

  try {
    await act(async () => root.render(h(Goals)));
    await click('.goals-main-level button', 'Goals');
    expect(el.querySelector('.ccard h4')?.textContent).toMatch(/Assigned to me\. For Studio, Acme · Designer\. · #fitness #training$/);
    await click('[aria-label="Goals view"] button', 'By status');
    expect(el.querySelector('.goal-group-card h4')?.textContent).toMatch(/Assigned to me\. For Studio, Acme · Designer\. · #fitness #training$/);

    await click('.goals-main-level button', 'Todo');
    const todo = el.querySelector('.ccard h4')?.textContent;
    expect(todo).toMatch(/by Ravi to fix my card for Studio · #admin$/);
    expect(todo?.match(/Call the bank/g)).toHaveLength(1);
    await click('[aria-label="Todo view"] button', 'By status');
    expect(el.querySelector('.tcat-t .todo-line')?.textContent).toMatch(/by Ravi to fix my card for Studio · #admin$/);
  } finally {
    await act(async () => root.unmount());
    el.remove();
    localStorage.removeItem('lifemgr-view-goal');
    localStorage.removeItem('lifemgr-view-todo');
    localStorage.removeItem('lifemgr-todo-view');
    history.replaceState(null, '', '/');
  }
});
