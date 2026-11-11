import { FIN_CATS_KEY, PROD_CATS_KEY, SUB_SEP, topCat } from './categories';
const key = (value: any) => String(value || '').trim().toLocaleLowerCase();

/** The field changed by the user leads; only names available in both lists are linked. */
export function budgetAreaChanges(list: (k: string) => any[], row: any, changed: 'cat' | 'area' = 'cat') {
  if (row.share === 'Work') return {};
  if (changed === 'cat') {
    const areas = list(PROD_CATS_KEY);
    const area = areas.find((a: any) => key(a.name) === key(row.cat)) || areas.find((a: any) => key(a.name) === key(topCat(row.cat)));
    return area && row.area !== area.name ? { area: area.name } : {};
  }
  const cats = list(FIN_CATS_KEY).flatMap((c: any) => [c.name, ...(c.subs || []).map((s: string) => `${c.name}${SUB_SEP}${s}`)]);
  // Keep a chosen finance sub-category when its parent already matches this life area.
  if (key(topCat(row.cat)) === key(row.area)) return {};
  const cat = cats.find((c: string) => key(c) && key(c) === key(row.area));
  return cat && row.cat !== cat ? { cat } : {};
}
