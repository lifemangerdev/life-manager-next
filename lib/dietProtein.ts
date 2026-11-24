export function dailyProtein(rate: number, weight: number, manual: number) {
  if (!(rate > 0)) return manual || 0;
  return weight > 0 ? Math.round(rate * weight * 100) / 100 : 0;
}

export function latestBodyWeight(rows: { w?: number | string; date?: string; id?: number }[]) {
  const valid = rows.filter(({ w }) => Number.isFinite(Number(w)) && Number(w) > 0);
  valid.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.id || 0) - (a.id || 0));
  return Number(valid[0]?.w) || 0;
}

const proteinShareFormat = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 2 });

export function dailyTargetShare(amount: number, target: number) {
  return Number.isFinite(amount) && amount >= 0 && target > 0
    ? proteinShareFormat.format(amount / target)
    : null;
}
