/*
 * 🏭 Fixed assets (non-current assets): budget items you own and use for years, e.g. kitchen equipment or an EV loader.
 * Bought once (CapEx), they lose value over their useful life (depreciation). Straight line spreads (cost − salvage)
 * evenly over the years; Written-down value (WDV) takes a fixed % of what's left each year. Disposed ones stop on that date.
 */
import { today } from './util';

export const isAsset = (b: any) => !!b?.asset;
const num = (v: any) => (Number.isFinite(+v) && +v > 0 ? +v : 0);
const yearsBetween = (a: string, b: string) => Math.max(0, (new Date(b + 'T12:00').getTime() - new Date(a + 'T12:00').getTime()) / (365.25 * 864e5));

export type Depreciation = {
  cost: number; salvage: number; years: number; age: number; perYear: number; perMonth: number;
  accumulated: number; book: number; pct: number; done: boolean; disposed: boolean; method: 'Straight line' | 'WDV';
};

/** What an asset is worth on `asOf` (default today): its book value and how much it has lost so far. */
export function depreciation(b: any, asOf = today()): Depreciation {
  const cost = num(b?.aCost) || num(b?.cur) || num(b?.ideal);
  const salvage = Math.min(num(b?.aSalvage), cost);
  const years = num(b?.aLife);
  const end = b?.aDisposed && b.aDisposed < asOf ? b.aDisposed : asOf;
  const age = b?.aDate ? yearsBetween(b.aDate, end) : 0;
  const wdv = /wdv|written/i.test(String(b?.aMethod || ''));
  let book = cost, perYear = 0;
  if (wdv) {
    const rate = Math.min(num(b?.aRate), 100) / 100;
    book = Math.max(salvage, cost * Math.pow(1 - rate, age));
    perYear = book > salvage ? book * rate : 0;
  } else if (years) {
    perYear = (cost - salvage) / years;
    book = Math.max(salvage, cost - perYear * age);
    if (book <= salvage) perYear = 0;
  }
  const accumulated = cost - book;
  return {
    cost, salvage, years, age, perYear, perMonth: perYear / 12, accumulated, book,
    pct: cost ? Math.round((accumulated / cost) * 100) : 0,
    done: cost > 0 && book <= salvage && (wdv ? num(b?.aRate) > 0 : years > 0) && age > 0,
    disposed: !!b?.aDisposed && b.aDisposed <= asOf, method: wdv ? 'WDV' : 'Straight line',
  };
}

/** Under warranty on `asOf`? '' when no warranty date is set. */
export const warrantyState = (b: any, asOf = today()) => (!b?.aWarranty ? '' : b.aWarranty >= asOf ? 'In warranty' : 'Out of warranty');
