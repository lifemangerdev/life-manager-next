// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  schi: [{ id: 1, title: 'Wake up', from: '05:00', to: '05:30', rec: 'Daily' }, { id: 5, title: 'Read', from: '06:00', to: '06:30', rec: 'Daily' }],
  schos: [{ id: 3, title: 'Cook late dinner', from: '07:00', to: '07:45', rec: 'Daily', cat: 'Home' }],
  scho: [{ id: 8, title: 'Night owl prep', from: '22:00', to: '22:30', rec: 'Daily' }],
  schsn: [{ id: 9, title: 'Shift handover', from: '19:00', to: '19:30', rec: 'Daily' }],
};
const patch = vi.fn();
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add: vi.fn(), del() {}, patch, setKey(k: string, v: any) { store.S[k] = v; }, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🦉 Ideal schedule (night owl) (self-dependent): its own tab and list; Settings can turn it on', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-sched-day', 'owlself'); localStorage.setItem('lifemgr-schi-mode', 'list'); localStorage.setItem('lifemgr-view-schi', 'table');
  const { ScheduleIdeal, activeSched, IDEAL_NAME } = await import('@/components/pages/planner');
  const { C } = await import('@/lib/config');
  expect(C.schos.f.map((f) => f.n)).toEqual(C.schs.f.map((f) => f.n));
  expect(activeSched({ schedOn: 'owlself' })).toBe('schos');
  expect(IDEAL_NAME.schos).toBe('🦉 Ideal schedule (night owl) (self-dependent)');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  expect(el.querySelector('.sched-which button[aria-selected=true]')?.textContent).toBe('🦉 Ideal schedule (night owl) (self-dependent)');
  expect(el.textContent).toContain('Cook late dinner');
  expect(el.textContent).not.toContain('Wake up');
  expect(el.textContent).toContain('do it all on your own');
  // ✏️ bulk edit: tick a row, then set a field on it
  const tick = el.querySelector('td.selcol input[type=checkbox], .selck') as HTMLInputElement;
  await act(async () => { tick.click(); });
  const sel = el.querySelector('select[aria-label="Field to set"]') as HTMLSelectElement;
  expect(sel).toBeTruthy();
  expect([...sel.options].map((o) => o.value)).toEqual(expect.arrayContaining(['from', 'to', 'cat']));
  await act(async () => { ([...el.querySelectorAll('.sched-which button')].find((b) => /Settings/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  await act(async () => { (el.querySelector('input[name=sched-on][value=owlself]') as HTMLInputElement).click(); });
  expect(store.S.prof.schedOn).toBe('owlself');
});

it('🌙 Night shift self-dependent is independent, selectable, and can copy from Night owl', async () => {
  history.replaceState(null, '', '/');
  store.S.prof = { schedOn: 'early' };
  store.add = (key: string, row: any) => { (data[key] ||= []).push(row); };
  localStorage.setItem('lifemgr-sched-day', 'shiftself');
  localStorage.setItem('lifemgr-schi-mode', 'list');
  const { ScheduleIdeal, activeSched, IDEAL_NAME } = await import('@/components/pages/planner');
  const { C } = await import('@/lib/config');
  expect(C.schsn.f.find((field) => field.n === 'stepsOf')?.ref).toBe('schsn');
  expect(activeSched({ schedOn: 'shiftself' })).toBe('schsn');
  expect(IDEAL_NAME.schsn).toBe('🌙 Ideal schedule (night shift) (self-dependent)');

  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(ScheduleIdeal)); });
  expect(el.querySelector('.sched-which button[aria-selected=true]')?.textContent).toBe(IDEAL_NAME.schsn);
  expect(el.textContent).toContain('Shift handover');
  expect(el.textContent).not.toContain('Cook late dinner');

  const copy = [...el.querySelectorAll('button')].find((button) => button.textContent === '📋 Copy from night owl') as HTMLButtonElement;
  expect(copy).toBeTruthy();
  await act(async () => { copy.click(); });
  expect(el.textContent).toContain('Night owl prep');
  const confirm = [...el.querySelectorAll('button')].find((button) => /^📋 Copy 1 activity$/.test(button.textContent || '')) as HTMLButtonElement;
  await act(async () => { confirm.click(); });
  expect(data.schsn.some((row) => row.title === 'Night owl prep')).toBe(true);

  await act(async () => { ([...el.querySelectorAll('.sched-which button')].find((button) => /Settings/.test(button.textContent || '')) as HTMLButtonElement).click(); });
  const shift = el.querySelector('input[name=sched-on][value=shiftself]') as HTMLInputElement;
  expect(shift).toBeTruthy();
  await act(async () => { shift.click(); });
  expect(store.S.prof.schedOn).toBe('shiftself');
  await act(async () => { root.unmount(); });
});
