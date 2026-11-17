import { expect, it } from 'vitest';
import { freeMinutes, mealWindows, waterDue } from '@/lib/water';

const h = (t: string) => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };
const base = { wake: h('07:00'), sleep: h('23:00'), goal: 3000, meals: [h('09:00'), h('13:30'), h('20:30')] };

it('💧 a 250 ml glass is due between waking and sleep, spread to meet the goal', () => {
  const r = waterDue({ ...base, now: h('10:30'), drunk: 0, last: null });
  expect(r.due).toBe(true);
  expect(r.left).toBe(12);
  expect(r.every).toBeGreaterThanOrEqual(20);
  // just after a glass: not again yet
  expect(waterDue({ ...base, now: h('10:40'), drunk: 250, last: h('10:30') }).due).toBe(false);
  // goal met: never
  expect(waterDue({ ...base, now: h('16:00'), drunk: 3000, last: null }).due).toBe(false);
});

it('💧 never before waking, after sleep, or from 45 min before a meal to 1 hr after', () => {
  expect(waterDue({ ...base, now: h('06:30'), drunk: 0, last: null }).due).toBe(false);
  expect(waterDue({ ...base, now: h('23:10'), drunk: 0, last: null }).due).toBe(false);
  expect(waterDue({ ...base, now: h('08:20'), drunk: 0, last: null }).due).toBe(false); // 40 min before breakfast
  expect(waterDue({ ...base, now: h('09:50'), drunk: 0, last: null }).due).toBe(false); // 50 min after breakfast
  expect(waterDue({ ...base, now: h('10:05'), drunk: 0, last: null }).due).toBe(true);  // 65 min after
  expect(mealWindows([h('13:30')])).toEqual([[h('12:45'), h('14:30')]]);
  expect(freeMinutes(h('12:00'), h('15:00'), mealWindows([h('13:30')]))).toBe(180 - 105);
});
