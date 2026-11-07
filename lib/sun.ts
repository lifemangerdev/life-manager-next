/*
 * 🌅 Sunrise and sunset for a place and day, worked out on the device (the NOAA solar calculator's formulas), so they
 * need no internet and the schedules and the weather card agree. Times are this device's local time.
 */
const rad = Math.PI / 180;

/** Sunrise and sunset on `day` (YYYY-MM-DD) at lat/lon; null when the sun doesn't rise or set (polar day / night). */
export function sunTimes(day: string, lat: number, lon: number): { rise: Date; set: Date } | null {
  const [y, m, d] = day.split('-').map(Number);
  const noonUtc = Date.UTC(y, m - 1, d, 12);
  const jd = noonUtc / 86400000 + 2440587.5, n = jd - 2451545.0 + 0.0008;
  const jStar = n - lon / 360;
  const M = (357.5291 + 0.98560028 * jStar) % 360;
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
  const L = (M + C + 180 + 102.9372) % 360;
  const jTransit = 2451545.0 + jStar + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
  const decl = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad));
  const cosH = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(decl)) / (Math.cos(lat * rad) * Math.cos(decl));
  if (cosH < -1 || cosH > 1) return null;
  const H = Math.acos(cosH) / rad;
  const toDate = (j: number) => new Date((j - 2440587.5) * 86400000);
  return { rise: toDate(jTransit - H / 360), set: toDate(jTransit + H / 360) };
}

/** "6:21 AM" in this device's time. */
export const clockOf = (d: Date) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toUpperCase();
/** "11 h 21 min" of daylight. */
export const daylight = (t: { rise: Date; set: Date }) => { const m = Math.round((t.set.getTime() - t.rise.getTime()) / 60000); return `${Math.floor(m / 60)} h ${m % 60} min`; };
