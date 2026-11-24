/** 🌙 Sleep dream log analytics: how often you remember a dream, streaks, when, and what they're about. */
import { ld } from './util';

const addDays = (d: string, n: number) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return ld(x); };
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// words too common to be a theme
const STOP = new Set(('the a an and or but of to in on at for with from by about into over under after before was were is are be been being had has have do did ' +
  'i me my mine we us our you your he him his she her they them their it its this that these those there then than so very just also some any all ' +
  'not no yes up down out off again once only own same too can could would should will shall may might must dream dreamt dreamed dreaming ' +
  'like went going got get saw see seen came come back some someone something where when what which who whom while').split(/\s+/));

/** The mornings (dates) with at least one dream logged, newest first. */
export const dreamDays = (dreams: any[]) => [...new Set(dreams.map((d) => String(d.date || '')).filter(Boolean))].sort().reverse();

/** Days in a row with a dream, up to today (or up to yesterday, if today's isn't logged yet), and the longest run. */
export function dreamStreaks(dreams: any[], todayIs: string) {
  const days = new Set(dreamDays(dreams));
  let cur = 0;
  let d = days.has(todayIs) ? todayIs : addDays(todayIs, -1);
  while (days.has(d)) { cur++; d = addDays(d, -1); }
  let best = 0, run = 0, prev = '';
  [...days].sort().forEach((x) => { run = prev && addDays(prev, 1) === x ? run + 1 : 1; best = Math.max(best, run); prev = x; });
  return { current: cur, longest: best };
}

/** How many of the last `n` mornings (today included) have a dream. */
export const nightsWithDream = (dreams: any[], todayIs: string, n = 30) => {
  const from = addDays(todayIs, -(n - 1));
  return dreamDays(dreams).filter((d) => d >= from && d <= todayIs).length;
};

/** Dreams per month for the last `n` months, oldest first: [YYYY-MM, count]. */
export function dreamsByMonth(dreams: any[], todayIs: string, n = 12): [string, number][] {
  const t = new Date(todayIs + 'T12:00');
  const months = Array.from({ length: n }, (_, i) => { const x = new Date(t.getFullYear(), t.getMonth() - (n - 1 - i), 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; });
  return months.map((m) => [m, dreams.filter((d) => String(d.date || '').startsWith(m)).length]);
}

/** Dreams by the weekday of the morning you woke. */
export function dreamsByWeekday(dreams: any[]) {
  const out: Record<string, number> = {};
  dreams.forEach((d) => { if (!d.date) return; const w = WEEKDAYS[new Date(d.date + 'T12:00').getDay()]; out[w] = (out[w] || 0) + 1; });
  return out;
}

/** A count of a field's values (each of a list's values counts once), e.g. tags. */
export function countBy(dreams: any[], field: string) {
  const out: Record<string, number> = {};
  dreams.forEach((d) => { [].concat(d[field] ?? []).map((v) => String(v).trim()).filter(Boolean).forEach((v) => { out[v] = (out[v] || 0) + 1; }); });
  return out;
}

/** 🔁 Recurring themes: the words that come up in most dreams (each dream counts a word once), most first. */
export function dreamThemes(dreams: any[], top = 12): [string, number][] {
  const n = new Map<string, number>();
  dreams.forEach((d) => {
    const words = new Set(`${d.title || ''} ${d.desc || ''}`.toLowerCase().replace(/[^\p{L}\s']/gu, ' ').split(/\s+/).map((w) => w.replace(/'s$/, '').replace(/^'+|'+$/g, '')).filter((w) => w.length >= 3 && !STOP.has(w)));
    words.forEach((w) => n.set(w, (n.get(w) || 0) + 1));
  });
  return [...n.entries()].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, top);
}
