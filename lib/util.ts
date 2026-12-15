export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const ld = (d: Date) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
export const today = () => ld(new Date());
/** The date n days back. */
export const daysAgo = (n: number, from = new Date()) => { const d = new Date(from); d.setDate(d.getDate() - n); return ld(d); };
export const dateTimeInZone = (date: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const part = (type: string) => parts.find((x) => x.type === type)?.value || '';
  return {
    date: `${part('year')}-${part('month')}-${part('day')}`,
    hour: Number(part('hour')),
    minute: Number(part('minute')),
  };
};
export const ym = (d?: string) => (d || '').slice(0, 7);
export const cm = () => today().slice(0, 7);
export const todayName = () => DAYS[(new Date().getDay() + 6) % 7];

/*
 * The first day of the week, from Settings (Monday unless changed); the store calls setWeekStart when it changes.
 * Day names are always stored as DAYS ('Mon'…'Sun'); only the order shown and where weeks begin follow this.
 */
let weekStartJs = 1; // as Date.getDay(): 0 = Sunday … 6 = Saturday
export const WEEK_STARTS: [string, string][] = [['Mon', 'Monday'], ['Sun', 'Sunday'], ['Sat', 'Saturday']];
export const setWeekStart = (d?: string) => { weekStartJs = { Sun: 0, Mon: 1, Sat: 6 }[d || 'Mon'] ?? 1; };
/** A date's place in the week, 0 = the first day. */
/** The day weeks start on, as Date.getDay() (Settings › Date, time & week). */
export const weekStartDay = () => weekStartJs;
export const weekPos = (d: Date | string) => ((typeof d === 'string' ? new Date(d + 'T12:00') : d).getDay() - weekStartJs + 7) % 7;
/** The first day of the week a date falls in. */
export const weekStartOf = (d: string) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() - weekPos(x)); return ld(x); };
/** DAYS in week order, from the first day. */
export const weekDays = () => { const i = (weekStartJs + 6) % 7; return [...DAYS.slice(i), ...DAYS.slice(0, i)]; };

// Currency comes from Settings; the store calls setCurrency whenever it changes
let fmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
let curCode = 'INR';
export const setCurrency = (code?: string) => {
  code = code || 'INR';
  if (code === curCode) return;
  curCode = code;
  fmt = new Intl.NumberFormat(code === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency: code, maximumFractionDigits: 0 });
};
// under 100, an amount with paise / cents keeps them (₹1.65, not ₹2); bigger ones are whole (₹1,235)
export const money = (n: any) => { const v = Number(n || 0); return Math.abs(v) < 100 && Math.round(v * 100) % 100 !== 0 ? moneyFine(v) : fmt.format(v); };
/** Minutes as "90 min (1.5 hr)"; '—' for none. */
export const fmtMins = (v: any) => (+v ? `${Math.round(+v * 100) / 100} min (${Math.round((+v / 60) * 100) / 100} hr)` : '—');
/** An amount as typed, with commas: "1234567.5" → "12,34,567.5" for rupees (1,234,567.5 otherwise); up to 2 decimals. */
export const withCommas = (v: string) => {
  const clean = v.replace(/[^\d.]/g, '');
  const [int, ...rest] = clean.split('.');
  const dec = rest.length ? '.' + rest.join('').slice(0, 2) : '';
  const n = int.replace(/^0+(?=\d)/, '');
  return (n ? new Intl.NumberFormat(curCode === 'INR' ? 'en-IN' : 'en-US').format(BigInt(n)) : dec ? '0' : '') + dec;
};
export const fromCommas = (v: string) => +String(v).replace(/,/g, '') || 0;
/** Like money, with paise / cents for small amounts (e.g. a per-minute rate). */
export const moneyFine = (n: any, digits = 2) =>
  new Intl.NumberFormat(curCode === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency: curCode, maximumFractionDigits: digits }).format(Number(n || 0));

export const maskLast4 = (v: any) => {
  const s = String(v || '');
  return '•'.repeat(Math.max(0, s.length - 4)) + s.slice(-4);
};

export const sumOf = (rows: any[], f: string, fn: (r: any) => boolean = () => true) =>
  rows.filter(fn).reduce((a, r) => a + (+r[f] || 0), 0);

export const daysUntilAnnual = (iso: string) => {
  const t = new Date(today());
  const d = new Date(iso);
  const x = new Date(t.getFullYear(), d.getMonth(), d.getDate());
  if (x < t) x.setFullYear(x.getFullYear() + 1);
  return Math.round((x.getTime() - t.getTime()) / 864e5);
};

/* ---------- Date & time display format (from Settings; the store calls setDateFormat whenever it changes) ----------
 * Dates are always stored as YYYY-MM-DD and times as HH:MM; these only change how they are shown.
 */
export const DATE_FORMATS: [string, string][] = [
  ['DD/MM/YYYY', 'DD/MM/YYYY'], ['MM/DD/YYYY', 'MM/DD/YYYY'], ['YYYY-MM-DD', 'YYYY-MM-DD'], ['DD-MM-YYYY', 'DD-MM-YYYY'],
  ['D MMM YYYY', 'D MMM YYYY'], ['MMM D, YYYY', 'MMM D, YYYY'],
];
const MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
let dateFmt = 'D MMM YYYY';
let hour12 = true;
export const setDateFormat = (d?: string, t?: string) => {
  dateFmt = d && DATE_FORMATS.some(([k]) => k === d) ? d : 'D MMM YYYY';
  hour12 = t !== '24h';
};
export const is12h = () => hour12;

/** "2026-10-24" → e.g. "24/10/2026" or "24 Oct 2026" (the chosen format, or `fmt`). Anything that isn't a date is returned as it is. */
export const fmtDate = (iso: string, fmt = dateFmt) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  if (!m) return iso || '';
  const [, y, mo, d] = m;
  return fmt
    .replace('YYYY', y)
    .replace('MMM', MON_SHORT[+mo - 1])
    .replace('MM', mo)
    .replace('DD', d)
    .replace(/\bD\b/, String(+d));
};

/** "22:05" → "10:05 pm" or "22:05". */
export const fmtTime = (hhmm: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || ''));
  if (!m) return hhmm || '';
  const h = +m[1];
  return hour12 ? `${h % 12 || 12}:${m[2]} ${h < 12 ? 'am' : 'pm'}` : `${String(h).padStart(2, '0')}:${m[2]}`;
};

/** A timestamp (ISO or Date) → date and time in the chosen formats. */
export const fmtDateTime = (x: string | Date) => {
  const d = typeof x === 'string' ? new Date(x) : x;
  if (isNaN(d.getTime())) return String(x || '');
  return `${fmtDate(ld(d))}, ${fmtTime(d.toTimeString().slice(0, 5))}`;
};

/** The Islamic (Hijri, Umm al-Qura) date for a day, e.g. "12 Rabiʻ II 1448". */
export const hijri = (iso: string, short = false) => {
  try {
    return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: short ? 'short' : 'long', ...(short ? {} : { year: 'numeric' }) })
      .format(new Date(iso + 'T12:00'))
      .replace(/ AH$/, '');
  } catch {
    return '';
  }
};

/** A budget item's net weight (else gross − tare); '' when there's none. */
export const netWeightText = (r: any) => {
  const net = +r?.wt > 0 ? +r.wt : +r?.gross > 0 && +r?.tare > 0 && +r.gross > +r.tare ? +r.gross - +r.tare : 0;
  return net ? `${Math.round(net * 1000) / 1000} ${r?.wtU || 'kg'} net` : '';
};

/** A size as "30 × 20 × 10 cm" (only the measures given), the net weight, net volume, capacity and gross weight; '' when there's none. */
export const sizeText = (r: any) => {
  const dims = [r?.dimL, r?.dimW, r?.dimH].filter((x) => +x > 0).map((x) => String(+x));
  const size = dims.length ? `${dims.join(' × ')}${r?.dimU ? ' ' + r.dimU : ''}` : '';
  const u = r?.wtU || 'kg', vu = r?.volU || 'ml', n = (v: any) => String(Math.round(+v * 1000) / 1000);
  // net volume, capacity and gross weight, each on its own
  return [
    size,
    netWeightText(r),
    +r?.netVol > 0 ? `${n(r.netVol)} ${vu} net volume` : '',
    +r?.vol > 0 ? `${n(r.vol)} ${vu} capacity` : '',
    +r?.gross > 0 ? `${n(r.gross)} ${u} gross` : '',
  ].filter(Boolean).join(' · ');
};
