export const DAY_HORIZON = [
  { key: 'early', label: 'Early morning', icon: '🌄', start: '04:00', color: 'morning' },
  { key: 'morning', label: 'Morning', icon: '🌅', start: '06:00', color: 'morning' },
  { key: 'afternoon', label: 'Afternoon', icon: '☀️', start: '12:00', color: 'afternoon' },
  { key: 'evening', label: 'Evening', icon: '🌇', start: '16:00', color: 'evening' },
  { key: 'night', label: 'Night', icon: '🌙', start: '21:00', color: 'night' },
  { key: 'lateNight', label: 'Late night', icon: '🌌', start: '00:00', color: 'night' },
] as const;

export const horizonLabel = (period: { icon: string; label: string }) => `${period.icon} ${period.label}`;

export function horizonMinute(time?: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time || '');
  if (!match || +match[1] > 23 || +match[2] > 59) return -1;
  return +match[1] * 60 + +match[2];
}

const MINUTES_PER_DAY = 1440;
const duration = (start: number, end: number) => (end - start + MINUTES_PER_DAY) % MINUTES_PER_DAY;
export const DEFAULT_HORIZON_STARTS = DAY_HORIZON.map((period) => String(period.start));

export function validHorizon(starts: unknown): starts is string[] {
  if (!Array.isArray(starts) || starts.length !== DAY_HORIZON.length || !starts.every((value) => typeof value === 'string')) return false;
  const minutes = starts.map(horizonMinute);
  return minutes.every((minute) => minute >= 0) && new Set(minutes).size === minutes.length &&
    minutes.reduce((sum, minute, i) => sum + duration(minute, minutes[(i + 1) % minutes.length]), 0) === MINUTES_PER_DAY;
}

export function dayHorizonStarts(saved?: unknown): string[] {
  return [...(validHorizon(saved) ? saved : DEFAULT_HORIZON_STARTS)];
}

export function dayHorizon(saved?: unknown) {
  const starts = dayHorizonStarts(saved);
  return DAY_HORIZON.map((period, i) => ({ ...period, start: starts[i], end: starts[(i + 1) % starts.length] }));
}

export function horizonAt(time?: string, saved?: unknown) {
  const minute = horizonMinute(time);
  return minute < 0 ? undefined : dayHorizon(saved).find(({ start, end }) => {
    const first = horizonMinute(start);
    return duration(first, minute) < duration(first, horizonMinute(end));
  });
}
