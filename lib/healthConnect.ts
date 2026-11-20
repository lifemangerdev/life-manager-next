/*
 * ❤️ Health Connect (Android): Google Fit, Samsung Health, watches and other fitness apps keep their data there; the
 * Android app reads it (Physical › ❤️ Health Connect) and files it where Physical already looks:
 *  - 👟 steps → Steps (one row a day), ⚖️ weight → Weight, 📏 height → Height, 😴 sleep → Time Tracker (Sleep)
 *  - the rest, a row a day in 🩺 Daily health (`hday`): distance, calories, floors, heart rate, SpO2, blood pressure,
 *    body fat, breathing rate, water, exercise, VO2 max
 * Rows from it carry src 'hc' (and `hc` = Health Connect's record id when it's one record), so a sync updates them
 * instead of adding them again. Several apps can record the same steps: a day takes the app with the most, not the sum.
 */
import { ld } from './util';

export const HC_TYPES = ['Steps', 'Distance', 'ActiveCaloriesBurned', 'TotalCaloriesBurned', 'FloorsClimbed', 'HeartRateSeries', 'RestingHeartRate', 'OxygenSaturation', 'BloodPressure', 'BodyFat', 'RespiratoryRate', 'Hydration', 'ExerciseSession', 'SleepSession', 'Weight', 'Height', 'Vo2Max'] as const;
export type HcType = (typeof HC_TYPES)[number];

const ms = (t: any) => new Date(t).getTime();
const dayOf = (t: any) => ld(new Date(t));
const hhmm = (t: any) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const r1 = (v: number) => Math.round(v * 10) / 10;
const LEN: Record<string, number> = { meter: 1, kilometer: 1000, mile: 1609.344, inch: 0.0254, feet: 0.3048 };
const MASS: Record<string, number> = { kilogram: 1, gram: 1e-3, milligram: 1e-6, microgram: 1e-9, ounce: 0.0283495, pound: 0.453592 };
export const metres = (l: any) => (+l?.value || 0) * (LEN[l?.unit] ?? 1);
export const kilos = (m: any) => (+m?.value || 0) * (MASS[m?.unit] ?? 1);
const ml = (v: any) => (+v?.value || 0) * (v?.unit === 'liter' ? 1000 : 1);
const origin = (r: any) => String(r?.metadata?.dataOrigin || '');

/** a total per day, from the app that has the most that day (others recording the same thing aren't added on top) */
function perDay(recs: any[], val: (r: any) => number): Record<string, number> {
  const by: Record<string, Record<string, number>> = {};
  recs.forEach((r) => { const d = dayOf(r.startTime ?? r.time), o = origin(r); (by[d] ||= {})[o] = (by[d][o] || 0) + val(r); });
  return Object.fromEntries(Object.entries(by).map(([d, o]) => [d, Math.max(...Object.values(o))]));
}
/** the last reading of each day */
function lastOfDay(recs: any[], val: (r: any) => any): Record<string, any> {
  const out: Record<string, [number, any]> = {};
  recs.forEach((r) => { const d = dayOf(r.time), t = ms(r.time); if (!out[d] || t >= out[d][0]) out[d] = [t, val(r)]; });
  return Object.fromEntries(Object.entries(out).map(([d, [, v]]) => [d, v]));
}
function avgOfDay(recs: any[], val: (r: any) => number): Record<string, number> {
  const by: Record<string, number[]> = {};
  recs.forEach((r) => (by[dayOf(r.time)] ||= []).push(val(r)));
  return Object.fromEntries(Object.entries(by).map(([d, v]) => [d, v.reduce((a, b) => a + b, 0) / v.length]));
}

/** 🩺 a Daily health row's values for each day the records cover */
export function dailyHealth(recs: Partial<Record<HcType, any[]>>): Record<string, any> {
  const days: Record<string, any> = {};
  const put = (field: string, m: Record<string, any>, fmt: (v: any) => any = (v) => v) => Object.entries(m).forEach(([d, v]) => { if (v !== undefined && v !== null && v !== '' && !(typeof v === 'number' && !Number.isFinite(v))) (days[d] ||= {})[field] = fmt(v); });
  const R = (t: HcType) => recs[t] || [];
  put('dist', perDay(R('Distance'), (r) => metres(r.distance)), (v) => +(v / 1000).toFixed(2));
  put('acal', perDay(R('ActiveCaloriesBurned'), (r) => +r.energy?.value || 0), Math.round);
  put('tcal', perDay(R('TotalCaloriesBurned'), (r) => +r.energy?.value || 0), Math.round);
  put('floors', perDay(R('FloorsClimbed'), (r) => +r.floors || 0), Math.round);
  put('water', perDay(R('Hydration'), (r) => ml(r.volume)), Math.round);
  // ❤️ heart rate: every sample of the day
  const hr: Record<string, number[]> = {};
  R('HeartRateSeries').forEach((s) => (s.samples || []).forEach((x: any) => (hr[dayOf(x.time)] ||= []).push(+x.beatsPerMinute)));
  Object.entries(hr).forEach(([d, v]) => { const ok = v.filter((x) => x > 0); if (!ok.length) return; days[d] = { ...days[d], hrAvg: Math.round(ok.reduce((a, b) => a + b, 0) / ok.length), hrMin: Math.min(...ok), hrMax: Math.max(...ok) }; });
  put('hrRest', lastOfDay(R('RestingHeartRate'), (r) => +r.beatsPerMinute), Math.round);
  put('spo2', avgOfDay(R('OxygenSaturation'), (r) => +r.percentage?.value), r1);
  put('bp', lastOfDay(R('BloodPressure'), (r) => `${Math.round(+r.systolic?.value)}/${Math.round(+r.diastolic?.value)}`));
  put('fat', lastOfDay(R('BodyFat'), (r) => +r.percentage?.value), r1);
  put('resp', avgOfDay(R('RespiratoryRate'), (r) => +r.rate), r1);
  put('vo2', lastOfDay(R('Vo2Max'), (r) => +r.vo2MillilitersPerMinuteKilogram), r1);
  // 🏃 exercise: minutes and how many sessions, by the day each started
  R('ExerciseSession').forEach((s) => { const d = dayOf(s.startTime), m = Math.round((ms(s.endTime) - ms(s.startTime)) / 6e4); if (m <= 0) return; days[d] = { ...days[d], exMin: (days[d]?.exMin || 0) + m, exN: (days[d]?.exN || 0) + 1 }; });
  return days;
}

type Op = { add: [string, any] } | { patch: [string, any, any] };

/**
 * What a sync changes: the records read (`recs`) against what's saved (`lists`). `newId` gives ids for new rows.
 * Days in the records are rewritten from them (steps, Daily health); single records (weight, height, sleep) are added once.
 */
export function syncOps(recs: Partial<Record<HcType, any[]>>, lists: (k: string) => any[], newId: () => number): Op[] {
  const ops: Op[] = [];
  const stamp = new Date().toISOString();
  // 👟 steps: one row a day
  const steps = perDay(recs.Steps || [], (r) => +r.count || 0);
  const stp = lists('stp');
  Object.entries(steps).forEach(([date, n]) => {
    const was = stp.find((r: any) => r.src === 'hc' && r.date === date);
    if (was) { if (+was.steps !== n) ops.push({ patch: ['stp', was.id, { steps: n, edited: stamp }] }); }
    else if (n) ops.push({ add: ['stp', { id: newId(), date, steps: n, src: 'hc', notes: 'From Health Connect', created: stamp }] });
  });
  // 🩺 everything else, a row a day
  const hday = lists('hday');
  Object.entries(dailyHealth(recs)).forEach(([date, v]) => {
    const was = hday.find((r: any) => r.date === date);
    if (!was) ops.push({ add: ['hday', { id: newId(), date, src: 'hc', ...v, created: stamp }] });
    else { const ch = Object.fromEntries(Object.entries(v).filter(([k, x]) => was[k] !== x)); if (Object.keys(ch).length) ops.push({ patch: ['hday', was.id, { ...ch, edited: stamp }] }); }
  });
  // ⚖️ weight and 📏 height: each reading once (a weight you typed the same day with the same value isn't doubled)
  const once = (k: string, field: string, list: any[], val: (r: any) => number, extra: (r: any) => any = () => ({})) => {
    const have = lists(k);
    list.forEach((r) => {
      const id = r.metadata?.id, v = val(r), date = dayOf(r.time);
      if (!id || !(v > 0) || have.some((x: any) => x.hc === id || (x.date === date && Math.abs(+x[field] - v) < 0.05))) return;
      ops.push({ add: [k, { id: newId(), date, [field]: v, hc: id, src: 'hc', notes: 'From Health Connect', created: stamp, ...extra(r) }] });
    });
  };
  once('wt', 'w', recs.Weight || [], (r) => r1(kilos(r.weight)));
  once('ht', 'h', recs.Height || [], (r) => Math.round(metres(r.height) * 100));
  // 😴 sleep: a Time Tracker entry in Sleep, from bedtime to waking
  const tt = lists('tt');
  (recs.SleepSession || []).forEach((s) => {
    const id = s.metadata?.id, mins = Math.round((ms(s.endTime) - ms(s.startTime)) / 6e4);
    if (!id || mins <= 0) return;
    const was = tt.find((x: any) => x.hc === id);
    const row = { date: dayOf(s.startTime), start: hhmm(s.startTime), end: hhmm(s.endTime), mins };
    if (was) { if (was.mins !== mins || was.start !== row.start) ops.push({ patch: ['tt', was.id, { ...row, edited: stamp }] }); }
    else ops.push({ add: ['tt', { id: newId(), task: 'Sleep', cat: 'Sleep', ...row, hc: id, src: 'hc', share: 'Personal', notes: s.title || 'From Health Connect', created: stamp }] });
  });
  return ops;
}

/** a day's steps: the Health Connect row when there is one (it already has the phone's count), else what you logged */
export function stepsByDay(stp: any[]): Record<string, number> {
  const hc: Record<string, number> = {}, own: Record<string, number> = {};
  stp.forEach((r: any) => { if (!r.date) return; const m = r.src === 'hc' ? hc : own; m[r.date] = (m[r.date] || 0) + (+r.steps || 0); });
  return { ...own, ...hc };
}
