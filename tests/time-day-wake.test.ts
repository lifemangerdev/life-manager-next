import { expect, it } from 'vitest';
import { wakeDayBlocks, wakeMinute } from '@/components/pages/timer';

const Y = '2026-11-17', T = '2026-11-18';
const rows = [
  { id: 1, date: Y, task: 'Wake routine', cat: 'Spirituality', start: '08:26', end: '08:30', mins: 4 },
  { id: 2, date: Y, task: 'Work', cat: 'Work', start: '18:59', end: '19:45', mins: 46 },
  { id: 3, date: T, task: 'Study', cat: 'Study', start: '00:02', end: '01:04', mins: 62 },
  { id: 4, date: T, task: 'Sleep', cat: 'Sleep', start: '01:04', end: '07:16', mins: 372 },
  { id: 5, date: T, task: 'Call mom', cat: 'Relationship', start: '07:20', end: '07:35', mins: 15 },
];

it('☀️ today starts when you woke up (the morning sleep’s end), not at 12 AM', () => {
  expect(wakeMinute(rows, T)).toBe(7 * 60 + 16);
  const today = wakeDayBlocks(rows, T).blocks.map((b) => b.r.id);
  expect(today).toEqual([5]); // last night's study and sleep aren't at the top of today
});

it('🌙 the late night after midnight, and its sleep, belong to the day before', () => {
  const y = wakeDayBlocks(rows, Y).blocks;
  expect(y.map((b) => b.r.id)).toEqual([1, 2, 3, 4]);
  expect(y.find((b) => b.r.id === 3)).toMatchObject({ s: 1440 + 2, e: 1440 + 64 }); // after midnight
});

it('no sleep logged: the day starts at its first entry, as before', () => {
  const plain = [{ id: 9, date: T, task: 'Read', start: '00:30', end: '01:00', mins: 30 }];
  expect(wakeDayBlocks(plain, T).blocks.map((b) => b.r.id)).toEqual([9]);
});
