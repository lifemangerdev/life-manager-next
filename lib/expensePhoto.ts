/** Prefer covers already linked to an expense over an automatically found budget image. */
export function expensePhoto(row: any, budget: any, list: (key: string) => any[]) {
  const key = (value: any) => String(value || '').trim().toLocaleLowerCase();
  const byId = (collection: string, id: any) => id != null && list(collection).find((x: any) => String(x.id) === String(id));
  const software = byId('sw', row.sw || budget?.sw);
  const names = new Set([row.desc, row.merch, row.brand, budget?.name, software?.name, software?.vendor,
    ...[].concat(budget?.brands || []), ...[].concat(budget?.merch || [])].map(key).filter(Boolean));
  const namedSoftware = list('sw').filter((x: any) => names.has(key(x.name)));
  const vendorNames = new Set([...names, ...namedSoftware.map((x: any) => key(x.vendor)).filter(Boolean)]);
  const vendors = list('ven').filter((x: any) => vendorNames.has(key(x.name)));
  const dish = byId('dish', row.dish) || (key(row.desc) && list('dish').find((x: any) => key(x.name) === key(row.desc)));
  const course = byId('crs', row.crs);
  const covers = [budget?.photo && !budget.photo.auto ? budget.photo : null,
    software?.photo, ...namedSoftware.map((x: any) => x.photo), ...vendors.map((x: any) => x.logo),
    dish?.photo, course?.photo, budget?.photo].filter(Boolean);
  return covers.find((photo) => !photo.auto) || covers[0] || null;
}
