import { dateTimeInZone } from './util';

export function journalClock(now: Date, timeZone?: string) {
  const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  let clock;
  try {
    clock = dateTimeInZone(now, timeZone || localZone);
  } catch {
    clock = dateTimeInZone(now, localZone);
  }
  const started = clock.hour * 60 + clock.minute >= 3 * 60 + 30;
  const dayStart = Date.parse(clock.date + 'T00:00:00Z');
  return {
    date: started ? clock.date : new Date(dayStart - 86_400_000).toISOString().slice(0, 10),
    started,
  };
}

/** Tabs and devices creating the same daily entry use the same ID for sync. */
export function journalDailyId(date: string, rows: { id: number }[]) {
  let id = Date.parse(date + 'T00:00:00Z');
  const used = new Set(rows.map((row) => Number(row.id)));
  while (used.has(id)) id += 1;
  return id;
}
