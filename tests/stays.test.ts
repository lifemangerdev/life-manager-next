import { expect, it } from 'vitest';
import { dayStays, fmtStay, minutesBy, placeAt, step, tick, type Cur, type Op } from '@/lib/stays';

const M = 60e3, T0 = new Date('2026-11-20T09:00:00').getTime();
const home = { lat: 28.5355, lon: 77.391 }, office = { lat: 28.6, lon: 77.45 };
it('📍 fixes become stays: 5+ min in one spot is saved, moving away ends it', () => {
  let n = 0; const newId = () => ++n;
  let cur: Cur | null = null; const ops: Op[] = [];
  const go = (r: { cur: Cur | null; ops: Op[] }) => { cur = r.cur; ops.push(...r.ops); };
  go(step(cur, { ...home, t: T0 }, newId));
  go(step(cur, { lat: home.lat + 0.0003, lon: home.lon, t: T0 + 2 * M }, newId)); // ~33 m: same spot
  expect(ops).toEqual([]);
  go(tick(cur, T0 + 6 * M, newId)); // 6 min there: saved, open
  expect(ops[0]).toMatchObject({ add: { id: 1, date: '2026-11-20', from: T0, open: true } });
  go(step(cur, { ...home, acc: 900, t: T0 + 30 * M }, newId)); // a bad fix is ignored
  expect(ops.length).toBe(1);
  go(step(cur, { ...office, t: T0 + 90 * M }, newId)); // ~8.8 km away: the stay ended on the way
  const end = (ops[1] as any).changes.to;
  expect((ops[1] as any).patch).toBe(1);
  expect(end).toBeGreaterThan(T0 + 70 * M);
  expect(end).toBeLessThan(T0 + 90 * M);
  // a short stop (under 5 min) isn't kept
  go(step(cur, { lat: 28.7, lon: 77.5, t: T0 + 92 * M }, newId));
  expect(ops.length).toBe(2);
});

it('📍 a day’s stays are cut to the day, an open one runs to now; matched to the nearest place within 150 m', () => {
  const rows = [
    { id: 1, from: new Date('2026-11-19T22:00:00').getTime(), to: new Date('2026-11-20T08:00:00').getTime(), ...home },
    { id: 2, from: new Date('2026-11-20T09:00:00').getTime(), to: new Date('2026-11-20T10:00:00').getTime(), open: true, ...office },
  ];
  const now = new Date('2026-11-20T13:30:00').getTime();
  const d = dayStays(rows, '2026-11-20', now);
  expect(d.map((s) => s.mins)).toEqual([480, 270]);
  expect(dayStays(rows, '2026-11-20', now, false).map((s) => s.mins)).toEqual([480, 60]);
  expect(placeAt({ lat: home.lat + 0.0005, lon: home.lon }, { a: home, b: office })).toBe('a');
  expect(placeAt({ lat: home.lat + 0.01, lon: home.lon }, { a: home })).toBeNull();
  expect(minutesBy(d, (s) => (s.id === 1 ? 'Home' : 'Office'))).toEqual({ Home: 480, Office: 270 });
  expect(fmtStay(45)).toBe('45 min');
  expect(fmtStay(125)).toBe('2 h 05 min');
});
