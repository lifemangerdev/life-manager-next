/* 📒 Places › Place logger: each visit somewhere, like the Food logger's meals. */
import { PLOG_KINDS } from './config';

const key = (v: any) => String(v ?? '').trim().toLowerCase();

/** The Places row a logged name is, in any Places tab (📍 Places first); null when it's in none. */
export function placeOf(list: (k: string) => any[], name: any): { k: string; r: any } | null {
  const n = key(name);
  if (!n) return null;
  for (const [k, field] of PLOG_KINDS) {
    const r = list(k).find((x: any) => key(x[field]) === n);
    if (r) return { k, r };
  }
  return null;
}

/**
 * What a visit changes on its place: it's Visited, and its first / last visit take the visit's date when it's earlier /
 * later than theirs. (Only 📍 Places rows keep first / last visit; the other tabs just take Visited.) An organization / vendor
 * takes 🏢 Office visited? ticked and its Visited on the latest visit. {} when nothing changes.
 */
export function visitPatch(k: string, r: any, date: string): Record<string, any> {
  const out: Record<string, any> = {};
  if (k === 'ven') {
    if (r.offVis !== 'on') out.offVis = 'on';
    if (date && (!r.offVisOn || date > r.offVisOn)) out.offVisOn = date;
    return out;
  }
  if (r.status !== 'Visited') out.status = 'Visited';
  if (k === 'plc' && date) {
    if (!r.first || date < r.first) out.first = date;
    if (!r.lastv || date > r.lastv) out.lastv = date;
  }
  return out;
}

/** 📊 Visits in a period [from, to] (from '' = all time): counts by place, reason, weekday and side, and the totals. */
export function visitStats(visits: any[], from: string, to: string) {
  const rows = visits.filter((v) => v.date && v.date <= to && (!from || v.date >= from));
  const count = (keyOf: (v: any) => string) => {
    const o: Record<string, number> = {};
    rows.forEach((v) => { const k = keyOf(v); if (k) o[k] = (o[k] || 0) + 1; });
    return o;
  };
  const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const byWeekday: Record<string, number> = {};
  WD.forEach((d) => { byWeekday[d] = 0; });
  rows.forEach((v) => { byWeekday[WD[new Date(v.date + 'T12:00').getDay()]]++; });
  // a place counts as new in the period when its first visit ever (in the whole log) falls in it
  const firstEver: Record<string, string> = {};
  visits.forEach((v) => { const p = key(v.place); if (p && v.date && (!firstEver[p] || v.date < firstEver[p])) firstEver[p] = v.date; });
  const places = new Set(rows.map((v) => key(v.place)).filter(Boolean));
  return {
    rows,
    days: new Set(rows.map((v) => v.date)).size,
    places: places.size,
    newPlaces: [...places].filter((p) => firstEver[p] >= (from || '') && firstEver[p] <= to).length,
    mins: rows.reduce((a, v) => a + (+v.dur || 0), 0),
    spent: rows.reduce((a, v) => a + (+v.spent || 0), 0),
    byPlace: count((v) => String(v.place || '').trim()),
    byWhy: count((v) => String(v.why || '').trim() || 'Not said'),
    bySide: count((v) => (v.share === 'Work' || v.biz ? 'Work' : 'Personal')),
    byWeekday,
  };
}
