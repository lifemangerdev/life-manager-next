/*
 * 💧 Water reminders: your day's goal in 250 ml glasses, spread between waking up and going to sleep, never from 45 minutes
 * before a meal until an hour after it (so water doesn't dilute digestion), the last glass before sleep.
 */
export const GLASS_ML = 250;
export const BEFORE_FOOD = 45, AFTER_FOOD = 60;
export const toMin = (t: string) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? +m[1] * 60 + +m[2] : null; };

/** The meal windows to keep clear: [start, end) in minutes of the day. */
export const mealWindows = (mealTimes: number[]) => mealTimes.map((m) => [m - BEFORE_FOOD, m + AFTER_FOOD] as [number, number]);
export const inWindows = (m: number, ws: [number, number][]) => ws.some(([a, b]) => m >= a && m < b);

/** Free minutes between `from` and `to` (minutes of the day), meal windows left out. */
export function freeMinutes(from: number, to: number, ws: [number, number][]) {
  let n = 0;
  for (let m = from; m < to; m++) if (!inWindows(m, ws)) n++;
  return n;
}

/**
 * Is a glass due now? `now`, `wake`, `sleep` in minutes of the day; `drunk` ml so far today; `last` the minute of the last
 * glass or reminder (or null). The remaining glasses are spread over the free time left; at least 20 minutes apart.
 */
export function waterDue({ now, wake, sleep, goal, drunk, last, meals }: { now: number; wake: number; sleep: number; goal: number; drunk: number; last: number | null; meals: number[] }) {
  const end = sleep > wake ? sleep : sleep + 1440;
  const n = now < wake && sleep < wake ? now + 1440 : now;
  const left = Math.max(0, Math.ceil((goal - drunk) / GLASS_ML));
  const ws = mealWindows(meals);
  if (!left || n < wake || n >= end || inWindows(n % 1440, ws)) return { due: false, left, every: 0 };
  const every = Math.max(20, Math.floor(freeMinutes(n, end, ws) / left));
  const since = last === null ? Infinity : n - last;
  return { due: since >= every, left, every };
}
