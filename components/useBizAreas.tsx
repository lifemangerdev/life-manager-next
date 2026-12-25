'use client';
import { useEffect } from 'react';
import { useStore } from '@/lib/store';
import { catTxn, FIN_CATS_KEY, PROD_CATS_KEY, renameCat, SUB_SEP } from '@/lib/categories';
import { copyAtt } from './Crud';
import { BIZ_CATS_KEY, BIZ_NATURES, bizIds, relPath, WORK_CATS_KEY } from '@/lib/config';

/** Business areas (stored as `wcat`, Lists › Areas) and finance categories for business (Finance › Categories) stay linked by name. */
export function useBizAreas() {
  const { list, setKey, patch, add } = useStore();
  /*
   * 🖼️ Linked twins share their cover photo too (business category ↔ business area, finance category ↔ life area): a photo
   * added or changed on one is copied to the other (its own copy, so deleting one never takes the other's), and a pair
   * where only one has a photo is filled in when the page opens.
   */
  const photoKey = (p: any) => (p ? String(p.url || p.id || '') : '');
  const copyPhoto = async (key: string, twin: any, photo: any) => {
    if (!twin) return;
    const p = await copyAtt(photo || null, `${key}-${twin.id}-photo`, twin.photo).catch(() => null);
    if (photo && !p) return;
    patch(key, twin.id, { photo: p || null, edited: new Date().toISOString() });
  };
  const photoChanged = (key: string, twin: any, before: any, after: any) => { if (twin && photoKey(before?.photo) !== photoKey(after?.photo)) void copyPhoto(key, twin, after.photo); };
  const personalTwin = (side: 'fin' | 'prod', name: any) => list(side === 'fin' ? PROD_CATS_KEY : FIN_CATS_KEY).find((c: any) => sameName(c.name, name));
  /** After a personal finance category or life area was edited: its twin gets the new cover photo. */
  const onPersonalEdited = (side: 'fin' | 'prod', before: any, after: any) => {
    photoChanged(side === 'fin' ? PROD_CATS_KEY : FIN_CATS_KEY, personalTwin(side, after.name) || personalTwin(side, before.name), before, after);
    if (side === 'prod') syncIndTwin('pcat', before, after);
  };
  // a finance category and a main Work category with the same name are one category: name, emoji, sub-categories and deleting go to both
  const sameName = (a: any, b: any) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  const finTwin = (name: any) => list(BIZ_CATS_KEY).find((c: any) => !c.scope && sameName(c.name, name));
  const workTwin = (name: any) => list(WORK_CATS_KEY).find((c: any) => !c.parent && sameName(c.name, name));
  // 🏭 an industry and a main business area or life area with the same name are linked: emoji and cover photo stay shared
  const areaTwinOf = (name: any) => {
    const w = list(WORK_CATS_KEY).find((c: any) => !c.parent && sameName(c.name, name));
    if (w) return { key: WORK_CATS_KEY, kind: 'business area', row: w };
    const p = list(PROD_CATS_KEY).find((c: any) => sameName(c.name, name));
    return p ? { key: PROD_CATS_KEY, kind: 'life area', row: p } : null;
  };
  const industryTwinOf = (name: any) => list('bnat').find((b: any) => sameName(b.name, name));
  // 🏭 a word in Study › Words made from an industry shares its cover photo and notes with the industry / area of the same name
  const wordOfIndustry = (name: any) => list('word').find((w: any) => sameName(w.word, name));
  const wordDetailsOf = (name: any) => {
    const b = list('bnat').find((x: any) => sameName(x.name, name));
    const a = areaTwinOf(name)?.row;
    return { photo: b?.photo || a?.photo || null, notes: String(b?.notes || a?.notes || '') };
  };
  const syncWordDetails = (before: any, after: any) => {
    const w = wordOfIndustry(before.name);
    if (!w) return;
    if (photoKey(before?.photo) !== photoKey(after?.photo)) void copyPhoto('word', w, after.photo);
    const oldN = String(before?.notes || '').trim(), newN = String(after?.notes || '').trim(), wN = String(w.notes || '').trim();
    if (newN !== oldN && (wN === oldN || !wN)) patch('word', w.id, { notes: after.notes || '', edited: new Date().toISOString() });
  };
  const syncIndTwin = (fromKey: 'bnat' | 'wcat' | 'pcat', before: any, after: any) => {
    if (fromKey === 'wcat' && (before.parent || after.parent)) return;
    const target = fromKey === 'bnat' ? areaTwinOf(before.name) : null;
    const twin = target ? target.row : industryTwinOf(before.name);
    if (!twin || (target?.key === 'wcat' && twin.parent)) return;
    const twinKey = target ? target.key : 'bnat';
    // names are not renamed here: what is filed under an area keeps its name
    if ((before.icon || '') !== (after.icon || '')) patch(twinKey, twin.id, { icon: after.icon || '', edited: new Date().toISOString() });
    photoChanged(twinKey, twin, before, after);
    syncWordDetails(before, after);
  };
  type Txn = ReturnType<typeof catTxn>;
  // what's filed under a category moves with its new name (only work rows: a personal category can share the name)
  const moveFinUses = (t: Txn, from: string, to: string) => ([['exp', 'cat'], ['bud', 'cat'], ['ven', 'vcat']] as const).forEach(([k, n]) => {
    const isWork = (r: any) => r.share === 'Work' || r.share === 'Both' || bizIds(r).length > 0;
    const next = (r: any) => (r[n] && isWork(r) ? renameCat(r[n], from, to) : r[n]);
    if (t.list(k).some((r: any) => next(r) !== r[n])) t.setKey(k, t.list(k).map((r: any) => ({ ...r, [n]: next(r) })));
  });
  const moveWorkUses = (t: Txn, from: string, to: string) => {
    const moved = (v: any) => (v === from ? to : String(v || '').startsWith(from + SUB_SEP) ? to + String(v).slice(from.length) : v);
    ['todo', 'hab', 'sch', 'schi', 'tt'].forEach((k) => { if (t.list(k).some((r: any) => moved(r.wcat) !== r.wcat)) t.setKey(k, t.list(k).map((r: any) => (moved(r.wcat) !== r.wcat ? { ...r, wcat: moved(r.wcat) } : r))); });
  };
  // the other list's row takes only what was changed; a new name it already has elsewhere is left alone
  const twinChanges = (before: any, after: any, others: any[], twin: any) => ({
    ...(before.name !== after.name ? (others.some((c: any) => c !== twin && sameName(c.name, after.name)) ? {} : { name: after.name }) : {}),
    ...((before.icon || '') !== (after.icon || '') ? { icon: after.icon || '' } : {}),
  });
  const subsOf = (c: any): string[] => ([] as string[]).concat(c?.subs || []);
  const kidsOf = (rows: any[], w: any) => rows.filter((c: any) => String(c.parent || '') === String(w.id));
  const newKid = (w: any, name: string, i = 0) => ({ id: Date.now() + i, name, icon: '', parent: String(w.id), created: new Date().toISOString() });
  // linked pairs share their sub-categories, and a blank emoji takes the other's (on opening, and when a new one makes a pair)
  const alignTwins = (fin: any[], work: any[]) => {
    let nf = fin, nw = work, n = 0;
    fin.filter((f: any) => !f.scope).forEach((f: any) => {
      const w = nw.find((c: any) => !c.parent && sameName(c.name, f.name));
      if (!w) return;
      const kids = kidsOf(nw, w).map((c: any) => c.name);
      const subs = [...subsOf(f), ...kids.filter((x: string) => !subsOf(f).some((y) => sameName(x, y)))];
      const icon = f.icon || w.icon || '';
      if (subs.length !== subsOf(f).length || (f.icon || '') !== icon) nf = nf.map((c: any) => (c === f ? { ...c, subs, icon } : c));
      nw = nw.map((c: any) => (c === w && (c.icon || '') !== icon ? { ...c, icon } : c));
      const add = subs.filter((x) => !kids.some((y: string) => sameName(x, y)));
      if (add.length) nw = [...nw, ...add.map((x) => newKid(w, x, ++n))];
    });
    if (nf !== fin) setKey(BIZ_CATS_KEY, nf);
    if (nw !== work) setKey(WORK_CATS_KEY, nw);
  };
  // 🏭 every industry name is also added to Study › Words if it is missing (once: a deleted word stays deleted)
  const indWordKey = 'lifemgr-ind-word-synced';
  const syncIndustryWords = () => {
    try {
      const done = new Set<string>(JSON.parse(localStorage.getItem(indWordKey) || '[]'));
      const have = new Set<string>(list('word').map((w: any) => String(w.word ?? '').trim().toLowerCase()));
      const fresh: string[] = [];
      let changed = false;
      list('bnat').forEach((b: any) => {
        const name = String(b.name ?? '').trim(), k = name.toLowerCase();
        if (!name || done.has(k)) return;
        done.add(k); changed = true;
        if (!have.has(k) && !fresh.some((x) => x.toLowerCase() === k)) { fresh.push(name); have.add(k); }
      });
      if (!changed) return;
      localStorage.setItem(indWordKey, JSON.stringify([...done]));
      const now = Date.now(), at = new Date().toISOString();
      fresh.forEach((name, i) => {
        const id = now + 700 + i, d = wordDetailsOf(name);
        add('word', { id, word: name, status: 'Not started', ...(d.notes ? { notes: d.notes } : {}), created: at });
        if (d.photo) void copyPhoto('word', { id, photo: null }, d.photo);
      });
    } catch {}
  };
  // words made from industries before this change get the cover photo and notes they are missing
  const fillIndustryWords = () => list('bnat').forEach((b: any) => {
    if (!b.name) return;
    const w = wordOfIndustry(b.name);
    if (!w) return;
    const d = wordDetailsOf(b.name);
    if (d.photo && !w.photo) void copyPhoto('word', w, d.photo);
    if (d.notes && !String(w.notes || '').trim()) patch('word', w.id, { notes: d.notes, edited: new Date().toISOString() });
  });
  const bnatNamesKey = list('bnat').map((b: any) => String(b.name ?? '').trim()).filter(Boolean).join('\u0001');
  useEffect(() => {
    alignTwins(list(BIZ_CATS_KEY), list(WORK_CATS_KEY));
    // a linked pair with a cover photo on one side only: the other gets a copy
    const fill = (aKey: string, bKey: string, bOf: (a: any) => any, allow: (a: any) => boolean = () => true) => list(aKey).filter(allow).forEach((a: any) => { const b = bOf(a); if (b && a.photo && !b.photo) void copyPhoto(bKey, b, a.photo); else if (b && b.photo && !a.photo) void copyPhoto(aKey, a, b.photo); });
    fill(BIZ_CATS_KEY, WORK_CATS_KEY, (f) => workTwin(f.name), (c) => !c.scope);
    fill(FIN_CATS_KEY, PROD_CATS_KEY, (f) => personalTwin('fin', f.name));
    // 🏭 a linked industry and area with a cover photo on one side only: the other gets a copy
    list('bnat').forEach((b: any) => {
      const a = areaTwinOf(b.name);
      if (!a) return;
      if (b.photo && !a.row.photo) void copyPhoto(a.key, a.row, b.photo);
      else if (a.row.photo && !b.photo) void copyPhoto('bnat', b, a.row.photo);
    });
    // 🏭 user-added industries with no area of that name get a business area once; a deleted one is not added again
    try {
      const key = (v: any) => String(v ?? '').trim().toLowerCase();
      const done = new Set<string>(JSON.parse(localStorage.getItem('lifemgr-ind-area-synced') || '[]'));
      const fresh = list('bnat').filter((b: any) => !b.parent && b.name && !BIZ_NATURES.some((n) => sameName(n, b.name)) && !areaTwinOf(b.name) && !done.has(key(b.name)));
      if (fresh.length) {
        fresh.forEach((b: any) => done.add(key(b.name)));
        localStorage.setItem('lifemgr-ind-area-synced', JSON.stringify([...done]));
        const now = Date.now(), at = new Date().toISOString();
        fresh.forEach((b: any, i: number) => add(WORK_CATS_KEY, { id: now + 50 + i, name: b.name, icon: b.icon || '', created: at }));
      }
    } catch {}
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { syncIndustryWords(); fillIndustryWords(); }, [bnatNamesKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const onFinEdited = (before: any, after: any) => {
    if (before.scope || after.scope) return;
    const t = catTxn(list, setKey);
    if (before.name !== after.name) moveFinUses(t, before.name, after.name);
    const gone = subsOf(before).filter((x) => !subsOf(after).includes(x)), fresh = subsOf(after).filter((x) => !subsOf(before).includes(x));
    // one sub-category out and one in is a rename: what's filed under it follows
    const renamed = gone.length === 1 && fresh.length === 1;
    if (renamed) moveFinUses(t, after.name + SUB_SEP + gone[0], after.name + SUB_SEP + fresh[0]);
    let twin = workTwin(before.name);
    if (!twin) return;
    photoChanged(WORK_CATS_KEY, twin, before, after);
    const ch: any = twinChanges(before, after, list(WORK_CATS_KEY), twin);
    if (Object.keys(ch).length) {
      t.setKey(WORK_CATS_KEY, t.list(WORK_CATS_KEY).map((c: any) => (c.id === twin.id ? { ...c, ...ch } : c)));
      if (ch.name) moveWorkUses(t, twin.name, ch.name);
    }
    // a new name the other list already has ends the link
    if (before.name !== after.name && !ch.name) return;
    twin = { ...twin, ...ch };
    let rows = t.list(WORK_CATS_KEY);
    const kid = (name: string) => kidsOf(rows, twin).find((c: any) => sameName(c.name, name));
    if (renamed) {
      const k = kid(gone[0]);
      if (k) {
        rows = rows.map((c: any) => (c.id === k.id ? { ...c, name: fresh[0] } : c));
        moveWorkUses(t, twin.name + SUB_SEP + k.name, twin.name + SUB_SEP + fresh[0]);
      } else rows = [...rows, newKid(twin, fresh[0])];
    } else {
      // a removed one's own sub-categories move up, as when it's deleted in the Work list
      gone.forEach((x) => { const k = kid(x); if (k) rows = rows.filter((c: any) => c.id !== k.id).map((c: any) => (String(c.parent || '') === String(k.id) ? { ...c, parent: String(twin.id) } : c)); });
      fresh.forEach((x, i) => { if (!kid(x)) rows = [...rows, newKid(twin, x, i)]; });
    }
    if (rows !== t.list(WORK_CATS_KEY)) t.setKey(WORK_CATS_KEY, rows);
  };
  // the linked finance category of the main Work category a sub-category sits under
  const finOfParent = (rows: any[], parent: any) => {
    const p = rows.find((c: any) => String(c.id) === String(parent || ''));
    return p && !p.parent ? finTwin(p.name) : null;
  };
  const onWorkEdited = (before: any, after: any) => {
    syncIndTwin('wcat', before, after);
    const t = catTxn(list, setKey);
    // renaming or moving one renames it on everything filed under it ("Kitchen" covers "Kitchen › Prep")
    const rows = list(WORK_CATS_KEY);
    const from = relPath(rows, before), to = relPath(rows.map((r: any) => (r.id === after.id ? after : r)), after);
    if (from && from !== to) moveWorkUses(t, from, to);
    const twin = !before.parent && !after.parent ? finTwin(before.name) : null;
    photoChanged(BIZ_CATS_KEY, twin, before, after);
    if (twin) {
      const ch: any = twinChanges(before, after, list(BIZ_CATS_KEY), twin);
      if (Object.keys(ch).length) t.setKey(BIZ_CATS_KEY, list(BIZ_CATS_KEY).map((c: any) => (c === twin ? { ...c, ...ch } : c)));
      if (ch.name) moveFinUses(t, twin.name, ch.name);
      return;
    }
    // a sub-category renamed or moved between main categories
    const was = finOfParent(rows, before.parent), now = finOfParent(rows, after.parent);
    if (!was && !now) return;
    if (was && was === now && before.name !== after.name) moveFinUses(t, was.name + SUB_SEP + before.name, was.name + SUB_SEP + after.name);
    t.setKey(BIZ_CATS_KEY, t.list(BIZ_CATS_KEY).map((c: any) => {
      if (was && now && c.id === was.id && was === now) return { ...c, subs: subsOf(c).map((x) => (sameName(x, before.name) ? after.name : x)) };
      if (was && c.id === was.id) return { ...c, subs: subsOf(c).filter((x) => !sameName(x, before.name)) };
      if (now && c.id === now.id && !subsOf(c).some((x) => sameName(x, after.name))) return { ...c, subs: [...subsOf(c), after.name] };
      return c;
    }));
  };
  // a new category with the other list's name joins it; a new sub-category goes to both
  // a new one with a linked twin (same name, e.g. picked in 🔗 Link with) takes its sub-categories, emoji and cover photo
  const takePhoto = (key: string, r: any, twin: any) => { if (twin?.photo && !r.photo) void copyPhoto(key, r, twin.photo); else if (r.photo && twin && !twin.photo) void copyPhoto(key === BIZ_CATS_KEY ? WORK_CATS_KEY : key === WORK_CATS_KEY ? BIZ_CATS_KEY : key === FIN_CATS_KEY ? PROD_CATS_KEY : FIN_CATS_KEY, twin, r.photo); };
  const onFinAdded = (r: any) => { if (r.scope) return; alignTwins([...list(BIZ_CATS_KEY).filter((c: any) => c.id !== r.id), r], list(WORK_CATS_KEY)); takePhoto(BIZ_CATS_KEY, r, workTwin(r.name)); };
  /** A new area with no industry of the same name adds one, so it shows in Lists › Industry too (no duplicate if one exists). */
  const ensureIndustry = (r: any) => { if (r.parent || industryTwinOf(r.name)) return; add('bnat', { id: Date.now() + 3, name: r.name, icon: r.icon || '', created: new Date().toISOString() }); };
  const onWorkAdded = (r: any) => { alignTwins(list(BIZ_CATS_KEY), [...list(WORK_CATS_KEY).filter((c: any) => c.id !== r.id), r]); if (!r.parent) { takePhoto(WORK_CATS_KEY, r, finTwin(r.name)); ensureIndustry(r); } };
  /** A new personal finance category or life area linked to its twin: the cover photo is shared. */
  const onPersonalAdded = (side: 'fin' | 'prod', r: any) => { takePhoto(side === 'fin' ? FIN_CATS_KEY : PROD_CATS_KEY, r, personalTwin(side, r.name)); if (side === 'prod') ensureIndustry(r); };
  // deleted here, deleted there (rows filed under it keep their value); its Work sub-categories go with it, as finance ones do
  // several deleted together (bulk) build on each other's result
  const dels = catTxn(list, setKey);
  const onFinDeleted = (r: any) => {
    if (r.scope) return;
    const w = dels.list(WORK_CATS_KEY).find((c: any) => !c.parent && sameName(c.name, r.name));
    if (!w) return;
    const rows = dels.list(WORK_CATS_KEY), gone = new Set<string>([String(w.id)]);
    for (let grew = true; grew;) { grew = false; rows.forEach((c: any) => { if (c.parent && gone.has(String(c.parent)) && !gone.has(String(c.id))) { gone.add(String(c.id)); grew = true; } }); }
    dels.setKey(WORK_CATS_KEY, rows.filter((c: any) => !gone.has(String(c.id))));
  };
  const onWorkDeleted = (r: any) => {
    const rows = list(WORK_CATS_KEY);
    const fins = dels.list(BIZ_CATS_KEY), p = rows.find((c: any) => String(c.id) === String(r.parent || ''));
    const f = fins.find((c: any) => !c.scope && sameName(c.name, r.parent ? (p && !p.parent ? p.name : '') : r.name));
    if (!f) return;
    dels.setKey(BIZ_CATS_KEY, r.parent
      ? fins.map((c: any) => (c === f ? { ...c, subs: subsOf(c).filter((x) => !sameName(x, r.name)) } : c))
      : fins.filter((c: any) => c !== f));
  };
  /** A new industry enters the business areas too: it links the same-named area, or adds a business area of that name (no duplicate). */
  const onIndustryAdded = (r: any) => {
    const a = areaTwinOf(r.name);
    if (a) { takePhoto('bnat', r, a.row); return; }
    add(WORK_CATS_KEY, { id: Date.now() + 4, name: r.name, icon: r.icon || '', created: new Date().toISOString() });
  };
  /** Editing an industry shares its emoji and cover photo with the area of the same name. */
  const onIndustryEdited = (before: any, after: any) => syncIndTwin('bnat', before, after);
  const linked = (show: boolean, other: string) => (show ? <span className="tag" title={`Its name, emoji and sub-categories stay the same in ${other}, and deleting it removes both`}>🔗 Linked</span> : null);
  return { onFinAdded, onFinEdited, onFinDeleted, onWorkAdded, onWorkEdited, onWorkDeleted, onPersonalEdited, onPersonalAdded, onIndustryAdded, onIndustryEdited, workTwin, finTwin, areaTwinOf, industryTwinOf, linked };
}
