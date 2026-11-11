const minutes = (time: string) => {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time || '')) return null;
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

/** Place activities in day-start order, retaining their duration across midnight. */
export function shiftSchedule<T extends { from?: string; to?: string }>(rows: T[], idealStart: string, actualStart: string) {
  const base = minutes(idealStart), actual = minutes(actualStart);
  if (base === null || actual === null) return [];
  return rows.map((row) => {
    const from = minutes(row.from), to = minutes(row.to);
    const originalStart = from === null ? null : from < base ? from + 1440 : from;
    const start = originalStart === null ? null : originalStart + actual - base;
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
