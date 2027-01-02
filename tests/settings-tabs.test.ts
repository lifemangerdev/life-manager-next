// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { NAV } from '@/lib/config';
import { openingRoute, parseRoute, routePath } from '@/lib/slug';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, patchProfile(changes: object) { store.S.prof = { ...store.S.prof, ...changes }; }, replaceAll() {}, vault: 'off', loginPhone: '', logout() {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Habits is called Habit Tracker, at its own address', () => {
  expect(NAV.find((n) => n.k === 'habits')!.t).toBe('Habit Tracker');
  expect(routePath('habits', 'x')).toBe('/habit-tracker');
  expect(parseRoute('/habit-tracker')).toEqual({ tab: 'habits', sub: 'x' });
  expect(parseRoute('/habits')).toEqual({ tab: 'habits', sub: 'x' });
});

it('general settings sit in a third tab, All', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Settings } = await import('@/components/pages/settings');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Settings)); });
  const tabs = [...el.querySelectorAll('button')].map((b) => b.textContent || '');
  const at = (x: string) => tabs.findIndex((t) => t.includes(x));
  expect(at('Personal')).toBeLessThan(at('Business'));
  expect(at('Business')).toBeLessThan(at('🗂️ All'));
  expect(at('🗂️ All')).toBeLessThan(at('🗄️ Backup'));
  const moved = ['Appearance', 'Google Maps', 'Date, time & week', 'Weather', 'Seasons', 'Currency'];
  for (const x of moved) expect(el.textContent, x).not.toContain(x);
  for (const x of ['Account', 'Reminders', 'Work access']) expect(el.textContent, x).toContain(x);
  const quiet = el.querySelector('[aria-label="Do Not Disturb"]')!;
  const [mobile, web] = quiet.querySelectorAll<HTMLInputElement>('input[role="switch"]');
  await act(async () => { mobile.click(); root.render(h(Settings)); });
  expect(mobile.checked).toBe(true);
  expect(web.checked).toBe(false);
  const off = [...quiet.querySelectorAll('button')].find((button) => button.textContent === 'Turn off for all')!;
  await act(async () => { off.click(); root.render(h(Settings)); });
  expect(mobile.checked).toBe(false);
  expect(web.checked).toBe(false);
  store.S.prof = {};
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent!.includes('🗂️ All')) as HTMLElement).click(); });
  for (const x of [...moved, 'Summer', 'Monsoon', 'Autumn', 'Winter', 'Spring']) expect(el.textContent, x).toContain(x);
  expect(el.textContent).not.toContain('Work access');
  expect(el.textContent).toContain('Keyboard shortcuts');
  const morningFrom = el.querySelector<HTMLInputElement>('[aria-label="Morning from"]')!;
  const earlyTo = el.querySelector<HTMLInputElement>('[aria-label="Early morning to"]')!;
  const setTime = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => {
    setTime.call(earlyTo, '08:00');
    earlyTo.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(morningFrom.value).toBe('08:00');
  const saveHorizon = [...el.querySelectorAll('button')].find((button) => button.textContent === 'Save day horizon')!;
  await act(async () => saveHorizon.click());
  expect(store.S.prof.dayHorizon[1]).toBe('08:00');
  const startup = [...el.querySelectorAll<HTMLSelectElement>('select')].find((control) => control.labels?.[0]?.textContent?.startsWith('Open this tab on startup'))!;
  expect(startup.value).toBe('home:x');
  await act(async () => {
    startup.value = 'fin:budget';
    startup.dispatchEvent(new Event('change', { bubbles: true }));
    root.render(h(Settings));
  });
  expect(store.S.prof.startupTab).toBe('fin:budget');
  expect(openingRoute('/', '', null, store.S.prof.startupTab, 'all')).toEqual({ tab: 'fin', sub: 'budget' });
  store.S.prof = {};
  const keys = [...el.querySelectorAll('.keys kbd')].map((k) => k.textContent);
  for (const k of ['S', 'N', 'Q', '/', 'K', 'Esc']) expect(keys).toContain(k);
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent!.includes('🗄️ Backup')) as HTMLElement).click(); });
  expect(el.textContent).toContain('Restore points (every 10 minutes)');
  expect(el.textContent).toContain('🗄️ Backups');
  await act(async () => { root.unmount(); });
});

it('uses the startup tab on a fresh launch and preserves links and an open session', () => {
  expect(openingRoute('/', '', null, 'sched:ideal', 'work')).toEqual({ tab: 'sched', sub: 'ideal' });
  expect(openingRoute('/lists/activity-list', '', null, 'sched:ideal', 'all')).toEqual({ tab: 'lists', sub: 'act' });
  expect(openingRoute('/', '', { tab: 'notes', sub: 'x' }, 'sched:ideal', 'all')).toEqual({ tab: 'notes', sub: 'x' });
  expect(openingRoute('/', '', null, 'jr:x', 'work')).toEqual({ tab: 'home', sub: 'x' });
  expect(openingRoute('/', '', null, 'fin:removed', 'all')).toEqual({ tab: 'home', sub: 'x' });
});

it('a backup id says what it is, without opening it; old ids still work', async () => {
  const { backupId, backupInfo } = await import('@/lib/store');
  expect(backupInfo(backupId(1000, 55, true, true))).toMatchObject({ size: 55, photos: true, auto: true, at: new Date(1000).toISOString() });
  expect(backupInfo('bak-1000')).toMatchObject({ size: 0, photos: false, auto: false, at: new Date(1000).toISOString() });
});
