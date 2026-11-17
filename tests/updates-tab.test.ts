// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';
import { UPDATES, updateItem } from '@/lib/updates';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🆕 Settings › Updates: a timeline, newest first, marks what’s new since the last look, filters by area', async () => {
  expect([...UPDATES].sort((a, b) => b.date.localeCompare(a.date)).map((u) => u.date)).toEqual(UPDATES.map((u) => u.date));
  localStorage.setItem('lifemgr-updates-seen', '2026-11-14');
  const { Updates } = await import('@/components/Updates');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Updates)); });
  expect(el.querySelectorAll('.wn-tl > li').length).toBe(UPDATES.length);
  // new: a release with an update after the last look; each update shows when it went live
  const last = (u: any) => u.items.map((x: string) => updateItem(x).at).sort().pop() || '';
  expect(el.querySelectorAll('.wn-tl > li.new').length).toBe(UPDATES.filter((u) => last(u) > '2026-11-14').length);
  expect(localStorage.getItem('lifemgr-updates-seen')).toBe(last(UPDATES[0]));
  expect(el.querySelector('.wn-at')?.textContent).toMatch(/🕒 .+ · \d{1,2}:\d{2}/);
  expect(UPDATES.every((u) => u.items.every((x) => updateItem(x).at))).toBe(true);
  await act(async () => { ([...el.querySelectorAll('[role=tab]')].find((b) => b.textContent === 'Mood') as HTMLButtonElement).click(); });
  expect(el.querySelectorAll('.wn-tl > li').length).toBe(UPDATES.filter((u) => u.areas.includes('Mood')).length);
});

it('🏷️ the Time Tracker’s category is searchable', () => {
  expect(C.tt.f.find((f) => f.n === 'cat')?.search).toBe(true);
});
