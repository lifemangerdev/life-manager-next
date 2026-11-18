/**
 * 😴 Sleep, read from the Time Tracker: entries in the Sleep category, or named sleep / nap / bed. A night is filed
 * under the morning you woke up; a short one in the day (under 3 h, starting 9 AM – 6 PM) is a nap.
 */
import { ld } from './util';

export type Sleep = { wake: string; bed: number; up: number; mins: number; nap: boolean; id: any };

export const isSleepEntry = (r: any) => String(r?.cat || '').toLowerCase() === 'sleep' || /\b(sleep|slept|nap|bed ?time|going to bed)\b/i.test(String(r?.task || ''));
const toMin = (t: any) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? +m[1] * 60 + +m[2] : null; };
const addDays = (d: string, n: number) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return ld(x); };

/** Each sleep entry: when you went to bed and got up (minutes after midnight), how long, the morning it ends on, nap or not. */
export function sleeps(tt: any[]): Sleep[] {
  return tt.filter(isSleepEntry).map((r) => {
    const bed = toMin(r.start), end = toMin(r.end);
    if (bed === null || !r.date) return null;
    const mins = +r.mins || (end !== null ? (end - bed + 1440) % 1440 : 0);
    if (!mins) return null;
    const up = (bed + mins) % 1440, wake = bed + mins >= 1440 ? addDays(r.date, Math.floor((bed + mins) / 1440)) : r.date;
    const nap = mins < 180 && bed >= 9 * 60 && bed < 18 * 60;
    return { wake, bed, up, mins, nap, id: r.id };
  }).filter(Boolean) as Sleep[];
}

/** One row per morning: the night's sleep (pieces of one night added up), naps apart. */
export function nights(all: Sleep[]) {
  const by = new Map<string, Sleep[]>();
  all.filter((s) => !s.nap).forEach((s) => { const a = by.get(s.wake) || []; a.push(s); by.set(s.wake, a); });
  return [...by.entries()].map(([wake, ps]) => {
    const first = ps.reduce((a, b) => (bedOrder(b.bed) < bedOrder(a.bed) ? b : a));
    const last = ps.reduce((a, b) => (b.up > a.up ? b : a));
    return { wake, bed: first.bed, up: last.up, mins: ps.reduce((a, s) => a + s.mins, 0) };
  }).sort((a, b) => b.wake.localeCompare(a.wake));
}
/** Bedtimes in order around midnight: 11 PM before 1 AM. */
const bedOrder = (m: number) => (m < 12 * 60 ? m + 1440 : m);
/** A circular average of clock times (minutes), so 11:30 PM and 12:30 AM average to midnight, not noon. */
export function avgClock(ms: number[]) {
  if (!ms.length) return null;
  const a = ms.reduce((acc, m) => { const t = (m / 1440) * 2 * Math.PI; return [acc[0] + Math.cos(t), acc[1] + Math.sin(t)]; }, [0, 0]);
  const t = Math.atan2(a[1], a[0]);
  return Math.round((((t / (2 * Math.PI)) * 1440) % 1440 + 1440) % 1440);
}
/** How far bedtimes stray from their average, in minutes (lower = steadier). */
export function spread(ms: number[]) {
  const c = avgClock(ms);
  if (c === null || ms.length < 2) return 0;
  const d = ms.map((m) => { const x = Math.abs(m - c) % 1440; return Math.min(x, 1440 - x); });
  return Math.round(Math.sqrt(d.reduce((a, x) => a + x * x, 0) / d.length));
}

/** The analysis for the last `days` mornings up to `today`, against a nightly goal in hours. */
export function sleepReport(tt: any[], todayIs: string, goalH = 8, days = 30) {
  const all = sleeps(tt), ns = nights(all);
  const from = addDays(todayIs, -(days - 1)), week = addDays(todayIs, -6);
  const inR = ns.filter((n) => n.wake >= from && n.wake <= todayIs), inW = ns.filter((n) => n.wake >= week && n.wake <= todayIs);
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
  const goal = goalH * 60;
  const naps = all.filter((s) => s.nap && s.wake >= week && s.wake <= todayIs);
  const weekdayAvg: Record<string, number> = {};
  ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((w, i) => { const xs = inR.filter((n) => (new Date(n.wake + 'T12:00').getDay() + 6) % 7 === i).map((n) => n.mins); if (xs.length) weekdayAvg[w] = Math.round((avg(xs) / 60) * 10) / 10; });
  return {
    last: ns.find((n) => n.wake <= todayIs) || null,
    nights: inR,
    avgWeek: avg(inW.map((n) => n.mins)), avgMonth: avg(inR.map((n) => n.mins)),
    bedtime: avgClock(inR.map((n) => n.bed)), wakeup: avgClock(inR.map((n) => n.up)),
    spread: spread(inR.map((n) => n.bed)),
    debtWeek: Math.max(0, inW.reduce((a, n) => a + (goal - n.mins), 0)),
    shortNights: inW.filter((n) => n.mins < goal - 30).length, loggedWeek: inW.length,
    naps: { count: naps.length, mins: naps.reduce((a, s) => a + s.mins, 0) },
    weekdayAvg,
  };
}
