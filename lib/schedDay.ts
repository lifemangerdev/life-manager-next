/**
 * 📅 Today's / Tomorrow's schedule: the same activities as the ideal schedule, with that day's own start and end
 * times kept on the activity as `times[date] = { from, to }`. The ideal times stay as they are.
 */
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const mins = (t: string) => (HHMM.test(t || '') ? +t.slice(0, 2) * 60 + +t.slice(3) : null);
const clock = (m: number) => { const x = ((m % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };

/** The activity as it is on that date: its own times for the day when set, else the ideal ones. */
export function onDay<T extends { from?: string; to?: string; times?: Record<string, { from?: string; to?: string }> }>(r: T, date: string): T {
  const t = r?.times?.[date];
  return t ? { ...r, ...(t.from !== undefined ? { from: t.from } : {}), ...(t.to !== undefined ? { to: t.to } : {}) } : r;
}

/** Whether that date's times differ from the ideal ones. */
export const changedOn = (r: any, date: string) => { const t = r?.times?.[date]; return !!t && ((t.from ?? r.from) !== r.from || (t.to ?? r.to) !== r.to); };

/** Minutes from start to end (past midnight when the end is earlier), or null. */
export function spanOf(from?: string, to?: string) {
  const a = mins(from || ''), b = mins(to || '');
  return a === null || b === null ? null : (b - a + 1440) % 1440;
}

/** End time from a start and a duration in minutes. */
export const endAfter = (from: string, dur: number) => { const a = mins(from); return a === null || !(dur >= 0) ? '' : clock(a + Math.round(dur)); };

/**
 * The activity's `times` with that date set to { from, to }: back to ideal (removed) when both match the ideal
 * times; dates over a week old are dropped so it doesn't grow forever.
 */
export function withDayTimes(r: any, date: string, from: string, to: string, todayIs: string) {
  const old = new Date(todayIs + 'T12:00'); old.setDate(old.getDate() - 7);
  const cut = `${old.getFullYear()}-${String(old.getMonth() + 1).padStart(2, '0')}-${String(old.getDate()).padStart(2, '0')}`;
  const times: Record<string, { from: string; to: string }> = {};
  Object.entries(r?.times || {}).forEach(([d, v]) => { if (d >= cut && d !== date) times[d] = v as any; });
  if (from !== (r.from || '') || to !== (r.to || '')) times[date] = { from, to };
  return times;
}

/** 🗑️ Removed from that day's schedule only (Today's / Tomorrow's): the activity stays in the ideal schedule. */
export const skippedOn = (r: any, date: string) => Array.isArray(r?.skip) && r.skip.includes(date);

/** The activity's `skip` dates with that date added (on) or taken out; dates over a week old are dropped. */
export function withSkip(r: any, date: string, on: boolean, todayIs: string) {
  const old = new Date(todayIs + 'T12:00'); old.setDate(old.getDate() - 7);
  const cut = `${old.getFullYear()}-${String(old.getMonth() + 1).padStart(2, '0')}-${String(old.getDate()).padStart(2, '0')}`;
  const kept = (Array.isArray(r?.skip) ? r.skip : []).filter((d: string) => d >= cut && d !== date);
  return on ? [...kept, date] : kept;
}
