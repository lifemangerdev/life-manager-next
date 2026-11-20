import { expect, it } from 'vitest';
import { dailyHealth, stepsByDay, syncOps } from '@/lib/healthConnect';

const at = (d: string, hm: string) => new Date(`${d}T${hm}:00`).toISOString();
const meta = (id: string, o = 'com.google.android.apps.fitness') => ({ metadata: { id, dataOrigin: o } });
const recs: any = {
  // the phone (Fit) and a watch both counted: the day takes the bigger, not the sum
  Steps: [{ ...meta('s1'), startTime: at('2026-11-20', '08:00'), endTime: at('2026-11-20', '09:00'), count: 4000 }, { ...meta('s2'), startTime: at('2026-11-20', '10:00'), endTime: at('2026-11-20', '11:00'), count: 3000 },
    { ...meta('s3', 'watch'), startTime: at('2026-11-20', '08:00'), endTime: at('2026-11-20', '11:00'), count: 6500 }],
  Distance: [{ ...meta('d1'), startTime: at('2026-11-20', '08:00'), endTime: at('2026-11-20', '09:00'), distance: { unit: 'meter', value: 5230 } }],
  ActiveCaloriesBurned: [{ ...meta('a1'), startTime: at('2026-11-20', '08:00'), endTime: at('2026-11-20', '09:00'), energy: { unit: 'kcal', value: 321.4 } }],
  HeartRateSeries: [{ ...meta('h1'), startTime: at('2026-11-20', '08:00'), endTime: at('2026-11-20', '09:00'), samples: [{ time: at('2026-11-20', '08:00'), beatsPerMinute: 60 }, { time: at('2026-11-20', '08:30'), beatsPerMinute: 120 }] }],
  BloodPressure: [{ ...meta('b1'), time: at('2026-11-20', '07:00'), systolic: { unit: 'mmHg', value: 121 }, diastolic: { unit: 'mmHg', value: 79.6 } }],
  ExerciseSession: [{ ...meta('e1'), startTime: at('2026-11-20', '06:00'), endTime: at('2026-11-20', '06:45'), exerciseType: 56 }],
  Weight: [{ ...meta('w1'), time: at('2026-11-20', '07:00'), weight: { unit: 'kilogram', value: 70.24 } }],
  Height: [{ ...meta('ht1'), time: at('2026-11-20', '07:00'), height: { unit: 'meter', value: 1.72 } }],
  SleepSession: [{ ...meta('sl1'), startTime: at('2026-11-19', '23:30'), endTime: at('2026-11-20', '07:00'), stages: [] }],
};

it('❤️ Health Connect records become a Daily health row', () => {
  expect(dailyHealth(recs)['2026-11-20']).toEqual({ dist: 5.23, acal: 321, hrAvg: 90, hrMin: 60, hrMax: 120, bp: '121/80', exMin: 45, exN: 1 });
});

it('❤️ a sync files steps, weight, height, sleep and the day; a second one only updates', () => {
  const db: Record<string, any[]> = { stp: [{ id: 1, date: '2026-11-20', steps: 500 }], hday: [], wt: [], ht: [], tt: [] };
  let n = 100;
  const apply = () => syncOps(recs, (k) => db[k] || [], () => n++).forEach((o: any) => {
    if (o.add) db[o.add[0]].push(o.add[1]);
    else db[o.patch[0]] = db[o.patch[0]].map((r) => (r.id === o.patch[1] ? { ...r, ...o.patch[2] } : r));
  });
  apply();
  expect(db.stp.find((r) => r.src === 'hc')).toMatchObject({ date: '2026-11-20', steps: 7000 });
  expect(stepsByDay(db.stp)['2026-11-20']).toBe(7000); // Health Connect's count, not + the 500 typed
  expect(db.wt).toMatchObject([{ date: '2026-11-20', w: 70.2, hc: 'w1' }]);
  expect(db.ht).toMatchObject([{ h: 172 }]);
  expect(db.tt).toMatchObject([{ task: 'Sleep', cat: 'Sleep', date: '2026-11-19', start: '23:30', end: '07:00', mins: 450 }]);
  expect(db.hday).toHaveLength(1);
  const sizes = Object.values(db).map((l) => l.length);
  apply();
  expect(Object.values(db).map((l) => l.length)).toEqual(sizes);
});
