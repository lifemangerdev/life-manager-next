/*
 * 📍 Location history (Android app, Settings › Location history): the phone's location fixes become "stays": time spent in
 * one spot (within STAY_M metres) for at least STAY_MIN minutes. Only stays are kept (list `stay`), not every fix:
 * { id, date, from, to (ms), lat, lon, open (still there), share }. Places › Analytics shows each day's stays, matched to
 * your Lists › Places when one is within MATCH_M metres.
 */
import { lineMetres, type Here } from './distance';
import { ld } from './util';

export const STAY_M = 120, STAY_MIN = 5, MATCH_M = 150, BAD_ACC = 250;
const MIN = 60e3;

export type Fix = { lat: number; lon: number; t: number; acc?: number };
/** where you are now: the stay being built (id once it's long enough to be saved; saved = the `to` last saved) */
export type Cur = { lat: number; lon: number; from: number; to: number; n: number; id?: number; saved?: number };
export type Op = { add: any } | { patch: number; changes: any };

const row = (c: Cur, open: boolean) => ({ id: c.id!, date: ld(new Date(c.from)), from: c.from, to: c.to, lat: +c.lat.toFixed(6), lon: +c.lon.toFixed(6), open, share: 'Personal' });

/** a new fix: still in the same spot (the stay grows), or moved (the stay ends; a new one starts here) */
export function step(cur: Cur | null, fix: Fix, newId: () => number): { cur: Cur | null; ops: Op[] } {
  if (!Number.isFinite(fix.lat) || !Number.isFinite(fix.lon) || (fix.acc ?? 0) > BAD_ACC) return { cur, ops: [] };
  const fresh: Cur = { lat: fix.lat, lon: fix.lon, from: fix.t, to: fix.t, n: 1 };
  if (!cur) return { cur: fresh, ops: [] };
  const d = lineMetres(cur, fix);
  if (d <= STAY_M) {
    // the stay's centre is the average of its fixes
    const n = cur.n + 1;
    const c: Cur = { ...cur, lat: cur.lat + (fix.lat - cur.lat) / n, lon: cur.lon + (fix.lon - cur.lon) / n, n, to: Math.max(cur.to, fix.t) };
    return tick(c, c.to, newId);
  }
  // moved: you left some time between the last fix here and this one (no fixes come while you're still); about the
  // time it takes to cover the distance at ~36 km/h before this fix
  const end = Math.max(cur.to, fix.t - Math.min(fix.t - cur.to, (d / 10) * 1000));
  const done: Cur = { ...cur, to: end };
  const ops: Op[] = [];
  if (end - cur.from >= STAY_MIN * MIN) {
    if (cur.id) ops.push({ patch: cur.id, changes: { to: end, open: false } });
    else ops.push({ add: row({ ...done, id: newId() }, false) });
  } else if (cur.id) ops.push({ patch: cur.id, changes: { to: end, open: false } });
  return { cur: fresh, ops };
}

/** time passes with no move: once STAY_MIN minutes in one spot, the stay is saved (open); after, its end is kept up every few minutes */
export function tick(cur: Cur | null, now: number, newId: () => number): { cur: Cur | null; ops: Op[] } {
  if (!cur) return { cur, ops: [] };
  const c = { ...cur, to: Math.max(cur.to, now) };
  if (!c.id) {
    if (c.to - c.from < STAY_MIN * MIN) return { cur: c, ops: [] };
    const id = newId();
    return { cur: { ...c, id, saved: c.to }, ops: [{ add: row({ ...c, id }, true) }] };
  }
  if (c.to - (c.saved || 0) < 5 * MIN) return { cur: c, ops: [] };
  return { cur: { ...c, saved: c.to }, ops: [{ patch: c.id, changes: { to: c.to, lat: +c.lat.toFixed(6), lon: +c.lon.toFixed(6), open: true } }] };
}

const dayBounds = (date: string) => { const a = new Date(`${date}T00:00:00`).getTime(); return [a, a + 864e5] as const; };

/** a day's stays (cut to that day; one still open runs to now while tracking is on), oldest first, with minutes */
export function dayStays(rows: any[], date: string, now = Date.now(), live = true) {
  const [a, b] = dayBounds(date);
  return rows
    .map((r) => ({ ...r, end: r.open && live ? Math.max(+r.to || 0, Math.min(now, (+r.to || 0) + 12 * 3600e3)) : +r.to }))
    .filter((r) => +r.from < b && r.end > a)
    .map((r) => { const from = Math.max(+r.from, a), to = Math.min(r.end, b, now); return { ...r, from, to, mins: Math.max(0, Math.round((to - from) / MIN)) }; })
    .filter((r) => r.mins > 0)
    .sort((x, y) => x.from - y.from);
}

/** the nearest of your places (with coordinates) within MATCH_M metres of a stay */
export function placeAt(s: Here, at: Record<string, Here | null>): string | null {
  let best: string | null = null, bm = MATCH_M;
  for (const [id, h] of Object.entries(at)) { if (!h) continue; const m = lineMetres(s, h); if (m <= bm) { bm = m; best = id; } }
  return best;
}

/** minutes in each place over these stays, by the label `name` gives */
export function minutesBy(stays: { mins: number }[], name: (s: any) => string): Record<string, number> {
  const out: Record<string, number> = {};
  stays.forEach((s) => { const k = name(s); out[k] = (out[k] || 0) + s.mins; });
  return out;
}

/** "2 h 05 min", "45 min" */
export const fmtStay = (mins: number) => (mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h${mins % 60 ? ` ${String(mins % 60).padStart(2, '0')} min` : ''}`);
