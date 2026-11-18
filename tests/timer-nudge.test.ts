// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it, vi } from 'vitest';
import { resetPopups } from '@/lib/popupTurn';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const S: any = { prof: { wakeAt: '00:00', sleepAt: '23:59' } };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S, list: () => [], add() {}, setKey(k: string, v: any) { S[k] = v; } }) }));
beforeEach(() => { localStorage.clear(); resetPopups(); });
const mount = async () => { const { TimerNudge } = await import('@/components/TimerNudge'); const el = document.createElement('div'); document.body.append(el); await act(async () => { createRoot(el).render(h(TimerNudge)); }); return el; };

it('⏱️ no timer running for 5+ minutes: a "No timer running" card that keeps chiming; Not now starts the 5 minutes again', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const countdown = await import('@/lib/countdown');
  const chime = vi.spyOn(countdown, 'chime').mockImplementation(() => {});
  S.ttRun = null;
  localStorage.setItem('lifemgr-tt-idle', new Date(Date.now() - 2 * 60_000).toISOString());
  expect((await mount()).textContent).toBe(''); // only 2 minutes idle
  localStorage.setItem('lifemgr-tt-idle', new Date(Date.now() - 6 * 60_000).toISOString());
  const el = await mount();
  expect(el.textContent).toContain('No timer running');
  const rings = chime.mock.calls.length;
  await act(async () => { vi.advanceTimersByTime(41_000); });
  expect(chime.mock.calls.length).toBeGreaterThanOrEqual(rings + 2); // again every 20 s
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === 'Not now') as HTMLButtonElement).click(); });
  expect(el.textContent).toBe('');
  expect(Date.now() - new Date(localStorage.getItem('lifemgr-tt-idle')!).getTime()).toBeLessThan(5_000);
  chime.mockRestore(); vi.useRealTimers();
});

it('⏺ a running timer never shows it, and re-arms it', async () => {
  localStorage.setItem('lifemgr-tt-idle', new Date(Date.now() - 6 * 60_000).toISOString());
  S.ttRun = { task: 'Reading', start: new Date(Date.now() - 20 * 60_000).toISOString() };
  expect((await mount()).textContent).toBe('');
  expect(localStorage.getItem('lifemgr-tt-idle')).toBe('');
});

it('🌙 asleep (outside wake-up – sleep), it stays quiet', async () => {
  const { awakeAt } = await import('@/components/TimerNudge');
  expect(awakeAt(8 * 60, 7 * 60, 23 * 60)).toBe(true);
  expect(awakeAt(2 * 60, 7 * 60, 23 * 60)).toBe(false);
  expect(awakeAt(1 * 60, 22 * 60, 6 * 60)).toBe(true); // a night-shift day: up 10 PM – 6 AM
});
