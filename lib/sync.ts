/*
 * Saving without losing anyone's work. A section is only written if it hasn't changed since this device last read it.
 * If it has (another tab or device saved first), the two versions are merged row by row, field by field, and it tries again.
 */
const same = (a: any, b: any) => JSON.stringify(a) === JSON.stringify(b);
const isObj = (x: any) => !!x && typeof x === 'object' && !Array.isArray(x);
const isRows = (x: any) => Array.isArray(x) && x.every((r) => isObj(r) && r.id !== undefined);

/** Fields of one row or settings object: a field you changed wins, otherwise the other side's value stands. */
function mergeFields(base: any, local: any, remote: any) {
  const out: any = { ...remote };
  new Set([...Object.keys(local), ...Object.keys(base || {})]).forEach((k) => {
    if (base && same(local[k], base[k])) return; // you didn't touch it
    if (local[k] === undefined) delete out[k]; else out[k] = local[k];
  });
  return out;
}

// Two offline devices may each create and write in the same daily entry before their first sync.
function mergeNewJournal(local: any, remote: any) {
  if (!!local.edited !== !!remote.edited) return local.edited ? local : remote;
  const merged = mergeFields(undefined, local, remote);
  if (!local.edited) return merged;
  if (local.html && remote.html && local.html !== remote.html) {
    merged.html = [local.html, remote.html].sort().join('<p><br></p>');
  }
  const photos = [merged.photo, local.photo, remote.photo, ...(local.pics || []), ...(remote.pics || [])]
    .filter(Boolean).filter((photo, index, all) => all.findIndex((other) => same(photo, other)) === index);
  merged.photo = photos[0] || null;
  merged.pics = photos.slice(1);
  return merged;
}

/** What `local` and `remote` come to, given the `base` they both started from. Nothing either side added or edited is lost. */
export function merge3(base: any, local: any, remote: any, section?: string): any {
  if (same(local, remote)) return remote;
  if (base !== undefined && same(local, base)) return remote;
  if (base !== undefined && same(remote, base)) return local;
  if (isRows(local) && isRows(remote) && (base === undefined || isRows(base))) {
    const idOf = (r: any) => String(r.id), before = new Map<string, any>((base || []).map((r: any) => [idOf(r), r]));
    const mine = new Map<string, any>(local.map((r: any) => [idOf(r), r])), theirs = new Set<string>(remote.map(idOf));
    const out: any[] = [];
    remote.forEach((r: any) => {
      const id = idOf(r), was = before.get(id), l = mine.get(id);
      if (l) {
        if (section === 'jr' && !was && l.date === r.date) {
          out.push(mergeNewJournal(l, r));
        } else {
          out.push(mergeFields(was, l, r));
        }
        return;
      }
      // you deleted it: it goes, unless they edited it since, which keeps their work
      if (was && same(was, r)) return;
      out.push(r);
    });
    // rows you added; a row they deleted stays deleted unless you edited it
    local.forEach((l: any) => {
      const id = idOf(l), was = before.get(id);
      if (theirs.has(id)) return;
      if (was && same(was, l)) return;
      out.push(l);
    });
    return out;
  }
  if (isObj(local) && isObj(remote)) return mergeFields(isObj(base) ? base : undefined, local, remote);
  return local;
}

export type SectionDb = {
  /** Writes only if the section is still at `at`; the new stamp, or null if it's changed. */
  update: (key: string, value: any, at: string) => Promise<string | null>;
  /** Writes a section that doesn't exist yet; the new stamp, or null if it does by now. */
  insert: (key: string, value: any) => Promise<string | null>;
  fetch: (key: string) => Promise<{ value: any; at: string } | null>;
};
export type Base = { value: any; at: string };

/** Saves one section, merging if it changed elsewhere. `current` reads the latest value, `apply` shows a merged one. Gives back what's now stored. */
export async function saveSection(db: SectionDb, key: string, base: Base | undefined, h: {
  current: () => any; apply: (merged: any) => void; seal: (v: any) => Promise<any>; open: (v: any) => Promise<any>;
}): Promise<Base> {
  let b = base;
  for (let i = 0; i < 6; i++) {
    const value = h.current(), sealed = await h.seal(value);
    const at = b ? await db.update(key, sealed, b.at) : await db.insert(key, sealed);
    if (at) return { value, at };
    const r = await db.fetch(key);
    if (!r) { b = undefined; continue; } // it's gone: write it fresh
    const remote = await h.open(r.value);
    h.apply(merge3(b?.value, h.current(), remote, key));
    b = { value: remote, at: r.at };
  }
  throw new Error(`Could not save ${key}: it keeps changing.`);
}
