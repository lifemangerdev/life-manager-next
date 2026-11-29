// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { NAV } from '@/lib/config';
import { parseRoute, routePath } from '@/lib/slug';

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
  const moved = ['Appearance', 'Google Maps', 'Date, time & week', 'Weather', 'Seasons', 'Currency'];
  for (const x of moved) expect(el.textContent, x).not.toContain(x);
  for (const x of ['Account', 'Reminders', 'Work access', 'Backups']) expect(el.textContent, x).toContain(x);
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
  const keys = [...el.querySelectorAll('.keys kbd')].map((k) => k.textContent);
  for (const k of ['S', 'N', 'Q', '/', 'K', 'Esc']) expect(keys).toContain(k);
  await act(async () => { root.unmount(); });
});

it('a backup id says what it is, without opening it; old ids still work', async () => {
  const { backupId, backupInfo } = await import('@/lib/store');
  expect(backupInfo(backupId(1000, 55, true, true))).toMatchObject({ size: 55, photos: true, auto: true, at: new Date(1000).toISOString() });
  expect(backupInfo('bak-1000')).toMatchObject({ size: 0, photos: false, auto: false, at: new Date(1000).toISOString() });
});
