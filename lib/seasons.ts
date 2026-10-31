/* The seasons of the year, as month ranges (1–12). Starts from India's usual calendar; Settings can change them. */
export type SeasonRange = { from: number; to: number };
export const SEASONS: [string, string, SeasonRange][] = [
  ['Summer', '☀️', { from: 4, to: 6 }], ['Monsoon', '🌧️', { from: 7, to: 9 }], ['Autumn', '🍂', { from: 10, to: 11 }],
  ['Winter', '❄️', { from: 12, to: 1 }], ['Spring', '🌸', { from: 2, to: 3 }],
];
const rangeOf = (saved: any, name: string, def: SeasonRange): SeasonRange => ({ ...def, ...(saved?.[name] || {}) });
/** Whether a month falls in a range; one like December to January runs past the new year. */
const inRange = (m: number, r: SeasonRange) => (r.from <= r.to ? m >= r.from && m <= r.to : m >= r.from || m <= r.to);
/** Each season with its months, the saved ones where changed. */
export const seasonList = (saved: any) => SEASONS.map(([name, ic, def]) => ({ name, ic, ...rangeOf(saved, name, def) }));
/** The season a month (1–12) is in; '' if none covers it. */
export const seasonOf = (month: number, saved?: any) => seasonList(saved).find((s) => inRange(month, s))?.name || '';
/** Months no season covers, and months in more than one. */
export function seasonGaps(saved: any) {
  const count = (m: number) => seasonList(saved).filter((s) => inRange(m, s)).length;
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  return { missing: months.filter((m) => !count(m)), twice: months.filter((m) => count(m) > 1) };
}
