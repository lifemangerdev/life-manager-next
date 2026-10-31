import { describe, expect, it } from 'vitest';
import { Base, merge3, saveSection, SectionDb } from '@/lib/sync';

describe('merging two versions', () => {
  const A = { id: 1, name: 'A', qty: 1 }, B = { id: 2, name: 'B' };
  it('keeps rows added on either side (the lost-import case)', () => {
    const base = [A], stale = [A, { id: 9, name: 'Mine' }];
    const remote = [A, { id: 100, name: 'Imported 1' }, { id: 101, name: 'Imported 2' }];
    expect(merge3(base, stale, remote).map((r: any) => r.id)).toEqual([1, 100, 101, 9]);
  });
  it('an old tab editing one row keeps the rows imported elsewhere', () => {
    const merged = merge3([A], [{ ...A, name: 'Edited' }], [A, B]);
    expect(merged).toEqual([{ ...A, name: 'Edited' }, B]);
  });
  it('edits to different fields of one row both survive', () => {
    expect(merge3([A], [{ ...A, name: 'New' }], [{ ...A, qty: 5 }])).toEqual([{ id: 1, name: 'New', qty: 5 }]);
  });
  it('the same field: this save wins', () => {
    expect(merge3([A], [{ ...A, qty: 2 }], [{ ...A, qty: 3 }])[0].qty).toBe(2);
  });
  it('a deleted row stays deleted, unless the other side edited it', () => {
    expect(merge3([A, B], [B], [A, B])).toEqual([B]);
    expect(merge3([A, B], [B], [{ ...A, qty: 9 }, B]).map((r: any) => r.id)).toEqual([1, 2]);
    expect(merge3([A, B], [A, B], [B])).toEqual([B]);
    expect(merge3([A, B], [{ ...A, qty: 9 }, B], [B]).map((r: any) => r.id)).toEqual([2, 1]);
  });
  it('removing a field on one side removes it', () => {
    expect(merge3([{ id: 1, x: 1, y: 2 }], [{ id: 1, y: 2 }], [{ id: 1, x: 1, y: 3 }])).toEqual([{ id: 1, y: 3 }]);
  });
  it('merges settings by field, and whole values otherwise', () => {
    expect(merge3({ a: 1, b: 1 }, { a: 2, b: 1 }, { a: 1, b: 3 })).toEqual({ a: 2, b: 3 });
    expect(merge3('x', 'y', 'z')).toBe('y');
    expect(merge3('x', 'x', 'z')).toBe('z');
  });
  it('with no shared starting point, nothing is lost', () => {
    expect(merge3(undefined, [A], [B]).map((r: any) => r.id)).toEqual([2, 1]);
  });
});

/** A database that behaves like the real one: stamps change on each write, and stale writes are refused. */
function fakeDb(start: Record<string, any> = {}) {
  let n = 0;
  const rows = new Map<string, { value: any; at: string }>(Object.entries(start).map(([k, value]) => [k, { value, at: `t${n++}` }]));
  const db: SectionDb = {
    update: async (k, value, at) => { const r = rows.get(k); if (!r || r.at !== at) return null; const s = `t${n++}`; rows.set(k, { value, at: s }); return s; },
    insert: async (k, value) => { if (rows.has(k)) return null; const s = `t${n++}`; rows.set(k, { value, at: s }); return s; },
    fetch: async (k) => rows.get(k) ?? null,
  };
  return { db, rows };
}
const plain = (v: any) => Promise.resolve(v);
const device = (db: SectionDb, key: string, value: any, base?: Base) => {
  const d = { value, base, save: async () => { d.base = await saveSection(db, key, d.base, { current: () => d.value, apply: (m) => { d.value = m; }, seal: plain, open: plain }); } };
  return d;
};

describe('saving from two devices', () => {
  it('an old tab can no longer wipe what another device added', async () => {
    const start = [{ id: 1, name: 'Rent' }];
    const { db, rows } = fakeDb({ bud: start });
    const base = { value: start, at: rows.get('bud')!.at };
    const importer = device(db, 'bud', [...start, { id: 2, name: 'Paneer' }, { id: 3, name: 'Ghee' }], base);
    await importer.save();
    const oldTab = device(db, 'bud', [{ id: 1, name: 'Rent edited' }], base);
    await oldTab.save();
    expect(rows.get('bud')!.value).toEqual([{ id: 1, name: 'Rent edited' }, { id: 2, name: 'Paneer' }, { id: 3, name: 'Ghee' }]);
    expect(oldTab.value).toEqual(rows.get('bud')!.value); // and that tab now sees them too
  });
  it('creates a new section, and merges if another device created it first', async () => {
    const { db, rows } = fakeDb();
    const one = device(db, 'note', [{ id: 1 }]), two = device(db, 'note', [{ id: 2 }]);
    await one.save();
    await two.save();
    expect(rows.get('note')!.value.map((r: any) => r.id)).toEqual([1, 2]);
  });
  it('writes it fresh if the section was removed elsewhere', async () => {
    const { db, rows } = fakeDb();
    const d = device(db, 'x', [{ id: 1 }], { value: [], at: 'gone' });
    await d.save();
    expect(rows.get('x')!.value).toEqual([{ id: 1 }]);
  });
  it('stores the sealed form and shows the open one', async () => {
    const { db, rows } = fakeDb({ pw: [{ id: 1, pw: 'enc:old' }] });
    const base = await saveSection(db, 'pw', { value: [{ id: 1, pw: 'old' }], at: rows.get('pw')!.at }, {
      current: () => [{ id: 1, pw: 'new' }], apply() {}, seal: async (v) => v.map((r: any) => ({ ...r, pw: `enc:${r.pw}` })), open: async (v) => v,
    });
    expect(rows.get('pw')!.value).toEqual([{ id: 1, pw: 'enc:new' }]);
    expect(base.value).toEqual([{ id: 1, pw: 'new' }]);
  });
  it('gives up with an error, not silently, if it can never get through', async () => {
    const db: SectionDb = { update: async () => null, insert: async () => null, fetch: async () => ({ value: [], at: 'x' }) };
    await expect(saveSection(db, 'k', { value: [], at: 'a' }, { current: () => [], apply() {}, seal: plain, open: plain })).rejects.toThrow();
  });
});
