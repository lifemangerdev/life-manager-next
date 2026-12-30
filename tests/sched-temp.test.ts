// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  schi: [{ id: 1, title: 'Wake up', from: '05:00', to: '05:30', rec: 'Daily' }, { id: 5, title: 'Read', from: '06:00', to: '06:30', rec: 'Daily' }],
  scho: [{ id: 8, title: 'Night owl prep', from: '22:00', to: '22:30', rec: 'Daily' }],
  scht: [{ id: 7, title: 'Temp errand', from: '14:00', to: '15:00', rec: 'Daily', cat: 'Work' }],
};
const patch = vi.fn();
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add: vi.fn(), del() {}, patch, setKey(k: string, v: any) { store.S[k] = v; }, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('⏱️ Temporary schedule: its own tab and list, like the other ideal schedules', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  history.replaceState(null, '', '/');
  store.S.prof = { schedOn: 'early' };
  store.add = (key: string, row: any) => { (data[key] ||= []).push(row); };
  localStorage.setItem('lifemgr-sched-day', 'temp');
  localStorage.setItem('lifemgr-schi-mode', 'list');
  const { ScheduleIdeal, activeSched, IDEAL_NAME } = await import('@/components/pages/planner');
  const { C } = await import('@/lib/config');
  expect(C.scht.f.map((f) => f.n)).toEqual(C.schi.f.map((f) => f.n));
  expect(C.scht.f.find((f) => f.n === 'stepsOf')?.ref).toBe('scht');
  expect(activeSched({ schedOn: 'temp' })).toBe('scht');
  expect(IDEAL_NAME.scht).toBe('⏱️ Temporary schedule');

  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(ScheduleIdeal)); });
  expect(el.querySelector('.sched-which button[aria-selected=true]')?.textContent).toBe('⏱️ Temporary schedule');
  expect(el.textContent).toContain('Temp errand');
  expect(el.textContent).not.toContain('Wake up');
  expect(el.textContent).not.toContain('Night owl prep');
  // 📋 Activities / 🕒 Day / 📊 Analytics all work on this tab
  const views = () => [...el.querySelectorAll('[aria-label="Schedule view"] button')].map((b) => b.textContent);
  expect(views()).toEqual(['📋 Activities', '🕒 Day', '📊 Analytics']);
  const pick = async (sel: string, re: RegExp) => { await act(async () => { ([...el.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLButtonElement).click(); }); };
  await pick('[aria-label="Schedule view"] button', /Analytics/);
  expect(el.textContent).toContain('Planned a day (average)');
  expect(el.textContent).toContain('Temp errand');
  await pick('[aria-label="Schedule view"] button', /Activities/);

  // 📋 Copy from early morning adds its activities to this temporary schedule
  const copy = [...el.querySelectorAll('button')].find((b) => b.textContent === '📋 Copy from early morning') as HTMLButtonElement;
  expect(copy).toBeTruthy();
  await act(async () => { copy.click(); });
  expect(el.textContent).toContain('Wake up');
  const confirm = [...el.querySelectorAll('button')].find((b) => /^📋 Copy 2 activities$/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { confirm.click(); });
  expect(data.scht.some((r) => r.title === 'Wake up')).toBe(true);

  await pick('.sched-which button', /Settings/);
  const radio = el.querySelector('input[name=sched-on][value=temp]') as HTMLInputElement;
  expect(radio).toBeTruthy();
  await act(async () => { radio.click(); });
  expect(store.S.prof.schedOn).toBe('temp');
  await act(async () => { root.unmount(); });
});
