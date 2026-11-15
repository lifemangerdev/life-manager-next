// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { mood: [] };
const added: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => added.push([k, r]), del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
afterEach(() => { vi.useRealTimers(); });

it('😊 moodDue: every 3 hours, only 9 AM – 10 PM, not while snoozed', async () => {
  const { moodDue } = await import('@/components/MoodCheckIn');
  const at = (hh: number) => new Date(2026, 10, 15, hh, 0);
  const t = (hh: number) => at(hh).getTime();
  expect(moodDue(at(12), 3, t(9), 0, 0)).toBe(true);
  expect(moodDue(at(11), 3, t(9), 0, 0)).toBe(false);
  expect(moodDue(at(12), 3, 0, t(10), 0)).toBe(false); // asked 2 h ago
  expect(moodDue(at(8), 3, 0, 0, 0)).toBe(false);
  expect(moodDue(at(22), 3, 0, 0, 0)).toBe(false);
  expect(moodDue(at(12), 3, 0, 0, t(13))).toBe(false);
  expect(moodDue(at(12), 0, 0, 0, 0)).toBe(false);
});

it('😊 the pop-up asks “How are you feeling?” on any page; a tap logs it now', async () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 10, 15, 14, 0));
  localStorage.clear();
  const { MoodCheckIn } = await import('@/components/MoodCheckIn');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(MoodCheckIn)); });
  expect(el.querySelector('.mood-ask')).toBeNull();
  await act(async () => { vi.advanceTimersByTime(21000); });
  expect(el.querySelector('.mood-ask')?.textContent).toContain('How are you feeling?');
  await act(async () => { (el.querySelector('button[aria-label="Log: Good"]') as HTMLButtonElement).click(); });
  expect(added[0]).toEqual(['mood', expect.objectContaining({ mood: '🙂 Good', time: '14:00' })]);
  expect(el.querySelector('.mood-ask')).toBeNull();
});

it('🟩 Year in Pixels colours each logged day', async () => {
  vi.useRealTimers();
  const { today } = await import('@/lib/util');
  data.mood = [{ id: 1, date: today(), time: '09:00', mood: '😄 Great' }, { id: 2, date: today(), time: '10:00', mood: '😄 Great' }];
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Moods } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Moods)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Analytics/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(el.textContent).toContain(`${today().slice(0, 4)} in pixels`);
  const coloured = [...el.querySelectorAll('.pixels .px')].filter((x) => (x as HTMLElement).style.background);
  expect(coloured.length).toBe(1);
  expect(el.querySelectorAll('.pixels .px:not(.none)').length).toBeGreaterThanOrEqual(365);
});
