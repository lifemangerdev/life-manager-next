/** 📈 The Curve view of Expenses and Money In: totals per month, quarter or year, and the line through them. */
export type Gran = 'week' | 'month' | 'quarter' | 'year';
export type Bucket = { key: string; label: string; total: number; count: number; top: number; open: boolean };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const index = (y: number, m: number, g: Gran) => (g === 'year' ? y : g === 'quarter' ? y * 4 + Math.floor(m / 3) : y * 12 + m);
const DAY = 864e5;
// weeks count from a Monday (or the day weeks start on, 0 = Sunday … 6 = Saturday); a week's index is its first day's day number ÷ 7
const weekIndex = (d: string, start: number) => {
  const t = Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / DAY; // days since 1 Jan 1970, a Thursday
  return Math.floor((t + 4 - start + 7) / 7);
};
const weekStart = (i: number, start: number) => new Date((i * 7 - 4 + start - 7) * DAY);
function labelOf(i: number, g: Gran, start = 1) {
  if (g === 'week') { const d = weekStart(i, start); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`; }
  if (g === 'year') return String(i);
  if (g === 'quarter') return `Q${(i % 4) + 1} ${Math.floor(i / 4)}`;
  return `${MONTHS[i % 12]} ${Math.floor(i / 12)}`;
}

/** One bucket per period from the first row to the last (a period with nothing is a real 0); `open`: the period still under way. */
export function buckets(rows: any[], g: Gran, amount: (r: any) => number, today: string, weekStartsOn = 1): Bucket[] {
  const at = new Map<number, Bucket>();
  const parse = (d: string) => (!/^\d{4}-\d{2}/.test(d) ? null : g === 'week' ? (/^\d{4}-\d{2}-\d{2}/.test(d) ? weekIndex(d, weekStartsOn) : null) : index(+d.slice(0, 4), +d.slice(5, 7) - 1, g));
  rows.forEach((r) => {
    const i = parse(String(r.date || ''));
    if (i === null) return;
    const b = at.get(i) || { key: String(i), label: labelOf(i, g, weekStartsOn), total: 0, count: 0, top: 0, open: false };
    const v = amount(r) || 0;
    b.total += v; b.count += 1; b.top = Math.max(b.top, v);
    at.set(i, b);
  });
  if (!at.size) return [];
  const keys = [...at.keys()], first = Math.min(...keys), last = Math.max(...keys), now = parse(today);
  const out: Bucket[] = [];
  for (let i = first; i <= last; i++) out.push({ ...(at.get(i) || { key: String(i), label: labelOf(i, g, weekStartsOn), total: 0, count: 0, top: 0, open: false }), open: i === now });
  return out;
}

/** Which buckets are the high and the low; a period still under way can't be the low, as it isn't over. */
export function highLow(list: Bucket[]) {
  if (list.length < 2) return { high: -1, low: -1 };
  let high = 0, low = -1;
  list.forEach((b, i) => {
    if (b.total > list[high].total) high = i;
    if (!b.open && (low < 0 || b.total < list[low].total)) low = i;
  });
  return { high, low };
}

/** A smooth line through the points that never swings past them (monotone cubic), so its peaks are the real highs and lows. */
export function curvePath(p: [number, number][]) {
  if (!p.length) return '';
  if (p.length === 1) return `M${p[0][0]},${p[0][1]}`;
  const n = p.length, dx = p.slice(1).map((a, i) => a[0] - p[i][0]), s = p.slice(1).map((a, i) => (a[1] - p[i][1]) / dx[i]);
  const m = p.map((_, i) => {
    if (i === 0) return s[0];
    if (i === n - 1) return s[n - 2];
    if (s[i - 1] * s[i] <= 0) return 0;
    const w = 2 * dx[i] + dx[i - 1], v = dx[i] + 2 * dx[i - 1];
    return (w + v) / (w / s[i - 1] + v / s[i]);
  });
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${p[i][0] + h},${p[i][1] + m[i] * h} ${p[i + 1][0] - h},${p[i + 1][1] - m[i + 1] * h} ${p[i + 1][0]},${p[i + 1][1]}`;
  }
  return d;
}

/** Round steps for the scale, from 0 up past `max`. */
export function ticks(max: number, count = 4) {
  if (max <= 0) return [0, 1];
  const raw = max / count, mag = 10 ** Math.floor(Math.log10(raw)), f = raw / mag;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
  const out: number[] = [];
  for (let v = 0; v < max + step * 0.999; v += step) out.push(v);
  return out;
}
