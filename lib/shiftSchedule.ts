const minutes = (time: string) => {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time || '')) return null;
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

/** Place activities in day-start order, retaining their duration across midnight.
 *  The day's first activity (see dayStartOf) moves to the actual start, and every other one by the same amount. */
export function shiftSchedule<T extends { from?: string; to?: string; title?: string }>(rows: T[], idealStart: string, actualStart: string, firstStart?: string) {
  const base = minutes(idealStart), actual = minutes(actualStart);
  if (base === null || actual === null) return [];
  const order = minutes(firstStart || dayStartOf(rows, idealStart)) ?? base;
  return rows.map((row) => {
    const from = minutes(row.from), to = minutes(row.to);
    const originalStart = from === null ? null : from < order ? from + 1440 : from;
    const start = originalStart === null ? null : originalStart + actual - order;
    const end = start === null || to === null ? null : start + (to - from + 1440) % 1440;
    return { row, originalStart, start, end };
  }).sort((a, b) => (a.start ?? Infinity) - (b.start ?? Infinity));
}

/** Clock times before the day start belong to the following calendar morning. */
export function scheduleDayMinute(time: string, dayStart: string) {
  const value = minutes(time), start = minutes(dayStart);
  if (value === null || start === null) return Infinity;
  return value < start ? value + 1440 : value;
}

/** ⏰ The day's first activity: your Wake up when it's at or before the ideal day start (within 12 hours),
 *  else the first activity at or after the ideal day start; with no activities, the ideal day start itself. */
export function dayStartOf(rows: { from?: string; title?: string }[], idealStart: string) {
  const base = minutes(idealStart);
  if (base === null) return idealStart;
  const hhmm = (m: number) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const wake = rows.map((r) => (/\bwake/i.test(String(r.title || '')) ? minutes(r.from || '') : null)).filter((m): m is number => m !== null)
    .map((m) => ({ m, before: (base - m + 1440) % 1440 })).filter((x) => x.before <= 720).sort((a, b) => b.before - a.before)[0];
  if (wake) return hhmm(wake.m);
  const first = rows.map((r) => minutes(r.from || '')).filter((m): m is number => m !== null).sort((a, b) => (a - base + 1440) % 1440 - (b - base + 1440) % 1440)[0];
  return first === undefined ? idealStart : hhmm(first);
}

/** Shift a clock time by (actual − ideal) day start. */
export function shiftClock(time: string, idealStart: string, actualStart: string) {
  const t = minutes(time), b = minutes(idealStart), a = minutes(actualStart);
  if (t === null || b === null || a === null) return time;
  const m = (((t + a - b) % 1440) + 1440) % 1440;
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}
