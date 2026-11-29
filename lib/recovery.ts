export { nameOf } from './search';
import { sectionLabel } from './askdata';
export const sectionLabelForRecovery = sectionLabel;
export type RecoveryChange = { key: string; id: any; before?: any; after?: any };
const same = (a: any, b: any) => JSON.stringify(a) === JSON.stringify(b);
/** Retain only related rows changed by the same deletion, not a full app snapshot. */
export function relatedChanges(before: any, after: any, section: string, removedId?: any): RecoveryChange[] {
  const out: RecoveryChange[] = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if ((key === section && removedId === undefined) || key === '_trash' || before[key] === after[key] || (before[key] !== undefined && !Array.isArray(before[key])) || !Array.isArray(after[key])) continue;
    const oldRows = new Map<string, any>((before[key] || []).map((r: any) => [String(r.id), r]));
    const newRows = new Map<string, any>(after[key].map((r: any) => [String(r.id), r]));
    for (const id of new Set([...oldRows.keys(), ...newRows.keys()])) {
      const old: any = oldRows.get(id), next: any = newRows.get(id);
      if (key === section && (String(id) === String(removedId) || !next)) continue;
      if (!same(old, next)) out.push({ key, id: old?.id ?? next?.id, before: old, after: next });
    }
  }
  return out;
}
/** Undo deletion side effects without replacing subsequent edits to other fields. */
export function restoreRelated(state: any, changes: RecoveryChange[]) {
  const out = { ...state };
  for (const change of changes) {
    const rows = [...(out[change.key] || [])], at = rows.findIndex((r: any) => String(r.id) === String(change.id));
    if (!change.after) { if (at < 0 && change.before) rows.push(change.before); }
    else if (!change.before) { if (at >= 0 && same(rows[at], change.after)) rows.splice(at, 1); }
    else if (at >= 0) {
      const row = { ...rows[at] };
      for (const field of new Set([...Object.keys(change.before), ...Object.keys(change.after)])) {
        if (same(change.before[field], change.after[field])) continue;
        if (change.key === 'exp' && field === 'doc' && row.desc !== change.after.desc) continue;
        if (change.key === 'bank' && field === 'bal') row.bal = Math.round(((+row.bal || 0) + (+change.before.bal || 0) - (+change.after.bal || 0)) * 100) / 100;
        else if (same(row[field], change.after[field])) {
          if (change.before[field] === undefined) delete row[field]; else row[field] = change.before[field];
        }
      }
      rows[at] = row;
    }
    out[change.key] = rows;
  }
  return out;
}
