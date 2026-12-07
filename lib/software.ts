import { nameKey } from './categories';

export const softwareNameKey = (value: unknown) => nameKey(value).replace(/\s+/g, ' ');

export function softwareVendorName(row: { vendor?: unknown; fromVen?: unknown; isVen?: boolean; name?: unknown }, organizations: any[]) {
  const vendor = String(row.vendor ?? '').trim();
  if (vendor) return vendor;
  const linked = row.fromVen ? organizations.find((item) => String(item.id) === String(row.fromVen)) : undefined;
  return String(linked?.name ?? (row.isVen ? row.name : '') ?? '').trim();
}

export function matchingSoftware(rows: any[], organizations: any[], name: string, vendor: string, excludeId?: unknown) {
  const nameId = softwareNameKey(name), vendorId = softwareNameKey(vendor);
  return rows.find((row) => (excludeId == null || String(row.id) !== String(excludeId))
    && softwareNameKey(row.name) === nameId && softwareNameKey(softwareVendorName(row, organizations)) === vendorId);
}
