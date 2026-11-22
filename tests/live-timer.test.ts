import { expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { liveTimerNote, liveTimerOn } from '@/lib/liveTimer';

const start = '2026-11-22T10:00:00.000Z', t0 = new Date(start).getTime();
it('⏱️ the live notification of a running timer: counting down to its planned end, then up', () => {
  expect(liveTimerNote(null)).toBeNull();
  const open = liveTimerNote({ task: 'Deep work', cat: 'Work', start }, t0 + 60e3)!;
  expect(open).toEqual({ title: '⏱️ Deep work', text: 'Work', start: t0, end: 0 });
  const planned = liveTimerNote({ task: 'Gym', cat: 'Health', start, plan: 45 }, t0 + 60e3)!;
  expect(planned.end).toBe(t0 + 45 * 60e3);
  expect(planned.text).toBe('Health · 45 min planned');
  const over = liveTimerNote({ task: 'Gym', cat: 'Health', start, plan: 45 }, t0 + 50 * 60e3)!;
  expect(over.end).toBe(0);
  expect(over.text).toContain('over time');
  expect(liveTimerNote({ task: '', start }, t0)!.title).toBe('⏱️ Timer');
  expect(liveTimerOn({})).toBe(true);
  expect(liveTimerOn({ liveTimer: 'off' })).toBe(false);
});

it('⏱️ the Android app has the LiveTimer plugin, and it runs on every page', () => {
  expect(readFileSync('android/app/src/main/java/com/lifemanager/app/MainActivity.java', 'utf8')).toContain('registerPlugin(LiveTimer.class)');
  const j = readFileSync('android/app/src/main/java/com/lifemanager/app/LiveTimer.java', 'utf8');
  expect(j).toContain('setUsesChronometer(true)');
  expect(j).toContain('setOngoing(true)');
  expect(readFileSync('components/ShellRuntime.tsx', 'utf8')).toContain('<LiveTimerNotice />');
});
