// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';
import { SettingsFold } from '@/components/SettingsFold';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

it('⚙️ Settings boxes fold by their title, and all at once; remembered', async () => {
  localStorage.clear();
  const card = (t: string) => h('div', { className: 'card', key: t }, h('h3', null, t), h('p', null, `${t} body`));
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(SettingsFold, null, [card('🔔 Reminders'), card('🎨 Appearance')])); });
  const cards = () => [...el.querySelectorAll('.card')];
  await act(async () => { (el.querySelector('.card h3') as HTMLElement).click(); });
  expect(cards()[0].classList.contains('folded')).toBe(true);
  expect(JSON.parse(localStorage.getItem('lifemgr-settings-folded')!)).toEqual(['🔔 Reminders']);
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Collapse all/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(cards().every((c) => c.classList.contains('folded'))).toBe(true);
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Expand all/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(cards().some((c) => c.classList.contains('folded'))).toBe(false);
});

it('💸 the expenses table leaves out the R&M columns', () => {
  for (const n of ['rm', 'rmType']) expect(C.exp.f.find((f) => f.n === n)?.noCol).toBe(true);
});

it('🔥 the journal’s Habit tracker status? section gets that day’s habits (not another habit heading)', async () => {
  const { addHabits } = await import('@/components/pages/planner');
  const d = '2026-11-16';
  const out = addHabits('<h3>🌱 Habits I want to build</h3><p>Reading</p><h3>🔥 Habit tracker status?</h3><p></p>', d, [{ id: 1, name: 'Walk', rec: 'Daily', done: [d] }]);
  const box = document.createElement('div'); box.innerHTML = out;
  const [first, tracker] = [...box.querySelectorAll('h3')];
  expect(first.nextElementSibling?.textContent).toBe('Reading');
  expect(tracker.nextElementSibling?.textContent).toMatch(/of \d+ done|No habits due/);
});

it('🚪 Settings: Log out always at the top', async () => {
  const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off', loginPhone: '', logout: async () => {} };
  vi.doMock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
  vi.resetModules();
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Settings } = await import('@/components/pages/settings');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Settings)); });
  expect(el.querySelector('.set-logout')?.textContent).toBe('🚪 Log out');
});
