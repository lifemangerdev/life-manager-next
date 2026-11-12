'use client';
import { createPortal } from 'react-dom';
import { scheduleDayMinute } from '@/lib/shiftSchedule';
import { createContext, FormEvent, Fragment, InputHTMLAttributes, ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ASK_FIRST, C, COUNTRY_CODES, delegName, Field, inScope, LEARNING_RESOURCES, monthlyLabel, workDefaults } from '@/lib/config';
import { splitLinks } from '@/lib/links';
import { MEAL_SLOTS } from '@/lib/meals';
import { blocksOf, boldParts, indentLines, inList, isFormatted, ListNode, nextMarker, toggleList } from '@/lib/richtext';
import { colourCss } from '@/lib/colours';
import { fullInMemory, keepSmallCopy, loadFull, smallCopy } from '@/lib/photocache';
import { scopeLocked, setScope, useScope } from '@/lib/scope';
import { fromCommas, DAYS, fmtDate, fmtDateTime, fmtTime, maskLast4, money, today, weekDays, daysAgo } from '@/lib/util';
import { placeManyIn, usePointerSort } from './PointerSort';
import { attDB, shrinkImage, useStore } from '@/lib/store';
import { isMapsLink, parseMapsLink } from '@/lib/geo';
import { nameKey, PROD_CATS_KEY, prodCatNames, prodIcon, uniqByName } from '@/lib/categories';
import { Cropper } from './Cropper';
import { appLang, t } from '@/lib/i18n';
import { registerSheet, Sheet } from '@/lib/export';
import { CopyBtn, Empty, LinkOut, MaskCell, SelAll, SelBar, useSelection, YNToggle } from './ui';

const MAX_PDF = 5 * 1024 * 1024;
export const fmtStamp = (iso: string) => fmtDateTime(iso);

export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="password-input">
      <input {...props} type={visible ? 'text' : 'password'} />
      <button
        type="button"
        className="password-toggle"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        title={visible ? 'Hide password' : 'Show password'}
        onClick={() => setVisible((value) => !value)}
      >
        {visible ? '🙈' : '👁️'}
      </button>
    </span>
  );
}

const readDataUrl = (file: File) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(file);
  });

/** Open a stored attachment in a new tab (browsers block opening data: URLs directly). */
let ignorePopUntil = 0;

// an item the sidebar search asked to show; the list it belongs to picks it up when it appears (or is already open)
let pendingFind: { k: string; text: string } | null = null;
// another page asked to add to a list, e.g. Clothing › "Add clothing budget": its add form opens with these values
let pendingAdd: { k: string; defaults: Record<string, string> } | null = null;
export function addInList(k: string, defaults: Record<string, string>) {
  pendingAdd = { k, defaults };
  setTimeout(() => window.dispatchEvent(new Event('lm-add')), 50);
}

/** Whether the sidebar search is about to show an item of list `k` (a page can then open on All instead of a filter tab). */
export const findingIn = (k: string) => pendingFind?.k === k;
export function findInList(k: string, text: string) {
  pendingFind = { k, text };
  setTimeout(() => window.dispatchEvent(new Event('lm-find')), 50);
}

/** "@asha", "asha/" or "https://www.instagram.com/asha?igsh=…" → "asha". */
const toHandle = (f: Field, v: string) => {
  const m = v.trim().match(f.link!.from);
  return (m ? decodeURIComponent(m[1]) : v.trim()).replace(/^@+/, '').replace(/\/+$/, '');
};

export const isUrl = (v: string) => /^https?:\/\/\S+$/i.test(v.trim());
export const linkName = (u: string) => {
  try { const x = new URL(u); return decodeURIComponent(x.pathname.split('/').filter(Boolean).pop() || x.hostname); } catch { return u; }
};

/**
 * Read a 'file' field from submitted form data: a new upload (stored in the attachment store under `id`), a pasted link,
 * a removal, or the unchanged `old` value. Used by every list and by the Profile page.
 */
export async function readFileField(f: Field, fd: FormData, old: any, id: string): Promise<{ v: any } | { err: string }> {
  const file = fd.get(f.n) as File | null;
  const url = String(fd.get(`${f.n}__url`) || '').trim();
  const dropOld = () => old && !old.url && attDB.remove(old.id).catch(() => {});
  if (!file || !file.size) {
    if (fd.get(`${f.n}__rm`)) { dropOld(); return { v: null }; }
    if (url) {
      if (!isUrl(url)) return { err: `${f.l}: the link must start with http:// or https://` };
      if (old?.url !== url) dropOld();
      return { v: { id, name: linkName(url), type: 'link', url } };
    }
    return { v: old?.url ? null : old || null }; // clearing a link removes it
  }
  const isPdf = file.type === 'application/pdf';
  if ((f.img || f.fileKind === 'image') && isPdf) return { err: `${f.l}: please choose an image (JPG, PNG…), not a PDF.` };
  if (f.fileKind === 'pdf' && !isPdf) return { err: `${f.l}: please choose a PDF file.` };
  if (!isPdf && !file.type.startsWith('image/')) return { err: 'Attachment must be a photo or a PDF.' };
  if (isPdf && file.size > MAX_PDF) return { err: 'PDF is too large (max 5 MB).' };
  try {
    const data = isPdf ? await readDataUrl(file) : (await shrinkImage(file)).data;
    const meta = { id, name: file.name, type: isPdf || file.type === 'image/png' ? file.type : 'image/jpeg' };
    await attDB.put({ ...meta, data }); // same id as the old upload, so this replaces it
    return { v: meta };
  } catch {
    return { err: 'Could not read that attachment.' };
  }
}

/**
 * More photos on a row, after its main one: those kept, plus new uploads and links. Each upload gets its own id, so
 * adding or removing one leaves the others alone.
 */
export async function readMorePics(fd: FormData, old: any[] | undefined, idBase: string): Promise<{ v: any[] } | { err: string }> {
  const kept = fd.getAll('__pics_keep').map((x) => JSON.parse(String(x)));
  const out = [...kept];
  const now = Date.now();
  const files = (fd.getAll('__pics') as File[]).filter((x) => x && x.size);
  for (let i = 0; i < files.length; i++) {
    if (!files[i].type.startsWith('image/')) return { err: `More photos: “${files[i].name}” isn't an image.` };
    try {
      const meta = { id: `${idBase}-pic-${now}-${i}`, name: files[i].name, type: files[i].type === 'image/png' ? 'image/png' : 'image/jpeg' };
      await attDB.put({ ...meta, data: (await shrinkImage(files[i])).data });
      out.push(meta);
    } catch {
      return { err: `More photos: could not read “${files[i].name}”.` };
    }
  }
  const still = new Set(out.map((a) => a.id));
  (old || []).forEach((a) => { if (!a.url && !still.has(a.id)) attDB.remove(a.id).catch(() => {}); });
  return { v: out };
}

/** 🗂️ A field rows can be grouped by: a dropdown, chips, tags, a link to another list or a tick box (not hidden ones). */
export const groupsBy = (f: Field) => ['select', 'multi', 'chips', 'tags', 'ref', 'combo', 'checkbox'].includes(f.t || 'text') && !f.hide && !f.noShow && f.n !== 'arch';
const GB_KEY = (k: string) => `lifemgr-groupby-${k}`;
/**
 * 🗂️ Group by: any list as a card per value of the field picked (remembered per list in this browser). A row with several
 * values (chips, tags) is in each of their cards; a category's sub-categories are sub-cards. ✋ Dragged into another card,
 * a row takes that value (one with several values gets it added).
 */
function GroupByView({ k, fields, rows, onOpen, nameOf, photoF, readOnly }: { k: string; fields: Field[]; rows: any[]; onOpen: (r: any) => void; nameOf: (r: any) => string; photoF?: Field; readOnly?: boolean }) {
  const { list, patch } = useStore();
  const [by, setByState] = useState(() => { try { const v = localStorage.getItem(GB_KEY(k)); if (v && fields.some((f) => f.n === v)) return v; } catch {} return fields[0].n; });
  const setBy = (v: string) => { setByState(v); try { localStorage.setItem(GB_KEY(k), v); } catch {} };
  const f = fields.find((x) => x.n === by) || fields[0];
  const none = `No ${f.l.replace(/\?$/, '').toLowerCase()}`;
  const yn = f.yn || ['Yes', 'No'];
  const refs = f.t === 'ref' ? refOpts(f, list) : [];
  const many = ['multi', 'chips', 'tags'].includes(f.t || '');
  const values = (r: any): string[] => {
    const v = fieldVal(f, r, list);
    if (f.t === 'checkbox') return [v ? yn[0] : yn[1]];
    if (f.t === 'ref') { const o = refs.find((x) => x.v === String(v ?? '')); return o ? [o.l] : []; }
    return ([] as any[]).concat(v ?? []).map((x) => String(x ?? '').trim()).filter(Boolean);
  };
  const SEP = ' › ';
  const subbed = !many && rows.some((r) => values(r).some((v) => v.includes(SEP)));
  const top = (v: string) => (subbed ? v.split(SEP)[0] : v);
  const opts = f.t === 'checkbox' ? yn : Array.isArray(f.o) ? (f.o as string[]) : [];
  const move = (r: any, g: string) => {
    if (g === none) return patch(k, r.id, { [f.n]: f.t === 'checkbox' ? false : many ? [] : '', edited: new Date().toISOString() });
    let v: any = g;
    if (f.t === 'checkbox') v = g === yn[0];
    else if (f.t === 'ref') v = refs.find((x) => x.l === g)?.v ?? '';
    else if (many) { const now: string[] = ([] as string[]).concat(r[f.n] || []); v = now.length > 1 ? [...new Set([...now, g])] : [g]; }
    patch(k, r.id, { [f.n]: v, edited: new Date().toISOString() });
  };
  return (
    <>
      <label className="gb-pick">🗂️ Group by{' '}
        <select value={f.n} onChange={(e) => setBy(e.target.value)} aria-label="Group by">
          {fields.map((x) => <option key={x.n} value={x.n}>{x.ic} {x.l.replace(/\?$/, '')}</option>)}
        </select>
      </label>
      <GroupedCards k={k} rows={rows} none={none} nameOf={nameOf}
        groupOf={(r) => [...new Set(values(r).map(top))]}
        subOf={subbed ? (r) => values(r)[0]?.split(SEP)[1] || '' : undefined}
        groupLabel={(g) => { const ic = f.vic?.(list, g); return `${ic ? ic + ' ' : ''}${g}`; }}
        extraGroups={opts} groupOrder={opts.length ? opts : undefined}
        onOpen={onOpen}
        onMove={readOnly || f.derive ? undefined : move}
        img={(r) => (photoF && r[photoF.n] ? <AttImg att={r[photoF.n]} alt="" className="logo" /> : <span className="logo-ic" aria-hidden="true">{f.ic}</span>)} />
    </>
  );
}

/**
 * Rows as a card per group (a team's designations, vendors' categories): each row can be marked (⭐ starred, 📌 pinned) to
 * come first in its group, right there; a row can be in several groups (`groupOf` gives a list), and one in none goes in `none`, last.
 */
export function GroupedCards({ k, rows, extraGroups = [], groupOf, groupLabel, groupExtra, none, mark, onOpen, img, onMove, badge, onReorder, subOf, subsOf, subLabel, groupOrder, nameOf }: {
  k: string; rows: any[]; groupOf: (r: any) => string | string[]; groupLabel?: (g: string) => ReactNode; none: string;
  /** a 📌 / ⭐ to mark a row (marked ones first); without it, none */
  mark?: { field: string; on: string; off: string; word: string; done?: string }; onOpen: (r: any) => void; img: (r: any) => ReactNode;
  groupExtra?: (g: string) => ReactNode; extraGroups?: string[];
  /** ✋ with it, a row can be dragged (held on a phone) into another group, which it then joins (e.g. a budget item's business area);
   *  with sub-cards, dropped in one the group is "Group › Sub" */
  onMove?: (row: any, group: string) => void;
  /** something small after a row's name (e.g. a budget item's 🟢 in stock / 🔴 out of stock) */
  badge?: (row: any) => ReactNode;
  /** ✋ dragged within its own group: the group's rows in their new order (to save, e.g. as `ord`); its rows then go by `ord` */
  onReorder?: (rows: any[]) => void;
  /** 🗂️ a sub-card per sub-group inside each card (e.g. a category's sub-categories): a row's sub-group, every sub-group a card has
   *  (empty ones too, to drop into) and how its heading reads */
  subOf?: (r: any) => string; subsOf?: (g: string) => string[]; subLabel?: (sub: string, g: string) => ReactNode;
  /** the cards in this order (e.g. One-time, Daily, Weekly…), any others after them A–Z */
  groupOrder?: string[];
  /** what a row is called, when it isn't its name or title (e.g. a task's text) */
  nameOf?: (r: any) => string;
}) {
  const { patch } = useStore();
  const folds = useFolded(true);
  const SEP = ' › ';
  const g = (r: any): string[] => { const v = ([] as string[]).concat(groupOf(r) || []).filter(Boolean); return v.length ? v : [none]; };
  const nameOfRow = (r: any) => (nameOf ? nameOf(r) : String(r.name ?? r.title ?? ''));
  // a row's sub-group in a card: only one that still exists there (one since removed, e.g. a deleted sub-category, puts it in the card itself)
  const subIn = (r: any, grp?: string) => { const v = subOf ? String(subOf(r) || '').trim() : ''; return v && (!subsOf || grp === undefined || subsOf(grp).includes(v)) ? v : ''; };
  // a drop place: a card ("Food") or one of its sub-cards ("Food › Dairy")
  const split = (key: string) => { const i = subOf ? key.indexOf(SEP) : -1; return i < 0 ? { top: key, sub: '' } : { top: key.slice(0, i), sub: key.slice(i + SEP.length) }; };
  const byOrder = (a: any, b: any) => (onReorder ? (a.ord ?? 1e9) - (b.ord ?? 1e9) : 0);
  const itemsOf = (key: string) => {
    const { top, sub } = split(key);
    return rows.filter((r) => g(r).includes(top) && (!subOf || subIn(r, top) === sub)).sort((a, b) => (mark ? Number(!!b[mark.field]) - Number(!!a[mark.field]) : 0) || byOrder(a, b) || nameOfRow(a).localeCompare(nameOfRow(b)));
  };
  // every picked one goes (or just the one dragged); within its own group, it's put where it was dropped
  const sort = usePointerSort((_id, key, index, ids) => {
    const moved = ids.map((id) => rows.find((x) => String(x.id) === id)).filter(Boolean) as any[];
    const { top, sub } = split(key);
    moved.forEach((r) => { if (onMove && (!g(r).includes(top) || (subOf && subIn(r, top) !== sub))) onMove(r, top === none ? none : key); });
    if (onReorder) onReorder(placeManyIn(itemsOf(key), moved, index));
  });
  const ph = (key: string, ids: string[], i: number) => (onMove && sort.showsAt(key, i, ids) ? <div key={'ph' + i} data-sort-ph className="goal-drop-ph in-list" aria-hidden="true">Drop here</div> : null);
  const rank = (x: string) => { const i = groupOrder ? groupOrder.indexOf(x) : -1; return i < 0 ? 1e6 : i; };
  const groups = [...new Set([...rows.flatMap(g), ...extraGroups])].sort((a, b) => Number(a === none) - Number(b === none) || rank(a) - rank(b) || a.localeCompare(b));
  // a card's (or sub-card's) rows, with the placeholder where a dragged one would land
  const list = (key: string, items: any[]) => <>
    {items.map((r, i) => [ph(key, items.map((x) => String(x.id)), i), (
      <div key={r.id} className={'role-p' + (mark && r[mark.field] ? ' starred' : '') + (onMove ? ' sortable' : '') + (sort.dragging === String(r.id) ? ' dragging' : '')} {...(onMove ? sort.item(String(r.id), key, i) : {})}>
        {mark ? <button type="button" className="x role-star" aria-pressed={!!r[mark.field]} aria-label={`${r[mark.field] ? 'Un' + mark.word.toLowerCase() : mark.word} ${nameOfRow(r)}`} title={r[mark.field] ? mark.done || `${mark.word}ned` : mark.word} onClick={() => patch(k, r.id, { [mark.field]: !r[mark.field], edited: new Date().toISOString() })}>{r[mark.field] ? mark.on : mark.off}</button> : null}
        <button type="button" className="role-n withpic" onClick={() => onOpen(r)} title="Open">{img(r)}<span>{nameOfRow(r)}</span></button>{badge?.(r)}{onMove ? sort.pickBtn(String(r.id), nameOfRow(r)) : null}
      </div>
    )])}
    {ph(key, items.map((x) => String(x.id)), items.length)}
  </>;
  const foldKeys = groups.flatMap((grp) => [`grp:${k}:${grp}`, ...(subOf && grp !== none ? [...new Set([...(subsOf?.(grp) || []), ...rows.filter((r) => g(r).includes(grp)).map((r) => subIn(r, grp))])].filter(Boolean).map((sub) => `grp:${k}:${grp}${SEP}${sub}`) : [])]);
  return (
    <>
    <FoldAllBar keys={foldKeys} />
    {onMove ? sort.pickBar : null}
    {/* a budget item's whole name shows, wrapping, not cut off with … */}
    <div className={'roles' + (k === 'bud' ? ' roles-wrap' : '')}>
      {groups.map((grp) => {
        const all = rows.filter((r) => g(r).includes(grp));
        const items = itemsOf(grp);
        const marked = mark ? all.filter((r) => r[mark.field]).length : 0;
        const subs = subOf && grp !== none ? [...new Set([...(subsOf?.(grp) || []), ...all.map((r) => subIn(r, grp))])].filter(Boolean).sort((a, b) => a.localeCompare(b)) : [];
        return (
          <section key={grp} className={'card role-c' + (onMove && sort.dragging && sort.at?.group === grp ? ' drop-into' : '')} {...(onMove ? sort.zone(grp, items.length) : {})}>
            <h4><FoldBtn folded={folds.is(`grp:${k}:${grp}`)} onFlip={() => folds.flip(`grp:${k}:${grp}`)} label={grp} />{grp === none ? <span className="mu">{grp}</span> : groupLabel ? groupLabel(grp) : grp} <small className="mu">{all.length}{marked && mark ? ` · ${mark.on} ${marked}` : ''}</small></h4>
            {folds.is(`grp:${k}:${grp}`) ? null : <>
            {groupExtra?.(grp)}
            {list(grp, items)}
            {subs.map((sub) => {
              const key = `${grp}${SEP}${sub}`, its = itemsOf(key);
              return (
                <div key={sub} className={'role-sub' + (onMove && sort.dragging && sort.at?.group === key ? ' drop-into' : '')} {...(onMove ? sort.zone(key, its.length) : {})}>
                  <h5><FoldBtn folded={folds.is(`grp:${k}:${key}`)} onFlip={() => folds.flip(`grp:${k}:${key}`)} label={sub} />{subLabel ? subLabel(sub, grp) : sub} <small className="mu">{its.length}</small></h5>
                  {folds.is(`grp:${k}:${key}`) ? null : its.length || (onMove && sort.dragging && sort.at?.group === key) ? list(key, its) : <small className="mu role-sub-empty">Nothing here</small>}
                </div>
              );
            })}
            </>}
          </section>
        );
      })}
    </div>
    </>
  );
}

/** A row's extra photos, small; clicking one enlarges it. */
export function PicStrip({ pics, alt }: { pics?: any[]; alt: string }) {
  if (!pics?.length) return null;
  return <div className="picstrip">{pics.map((a) => <AttImg key={a.id} att={a} alt={alt} className="picthumb" />)}</div>;
}

/** The form's 🖼️ More photos: choose several at a time, add links, remove any. */
export function MorePics({ current }: { current?: any[] }) {
  const [kept, setKept] = useState<any[]>(current || []);
  const [added, setAdded] = useState<{ url: string; file: File }[]>([]);
  const [link, setLink] = useState('');
  const box = useRef<HTMLInputElement>(null);
  const sync = (list: { file: File }[]) => { if (!box.current) return; const dt = new DataTransfer(); list.forEach((x) => dt.items.add(x.file)); box.current.files = dt.files; };
  const addLink = () => {
    const u = link.trim();
    if (!isUrl(u)) return;
    setKept([...kept, { id: `link-${Date.now()}`, name: linkName(u), type: 'link', url: u }]);
    setLink('');
  };
  return (
    <div className="mf morepics" data-f="pics">
      <span className="field-label">🖼️ More photos (optional)</span>
      {kept.map((a) => <input key={a.id} type="hidden" name="__pics_keep" value={JSON.stringify(a)} />)}
      <input ref={box} type="file" name="__pics" accept="image/*" multiple aria-label="Add more photos" onChange={(e) => {
        const next = [...added, ...Array.from(e.target.files || []).map((file) => ({ file, url: URL.createObjectURL(file) }))];
        setAdded(next);
        sync(next);
      }} />
      <span className="morepics-link">
        <input type="url" placeholder="Or paste a photo link" aria-label="Photo link" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }} />
        <button type="button" className="fclear" onClick={addLink}>Add link</button>
      </span>
      {kept.length || added.length ? (
        <div className="picstrip">
          {kept.map((a) => <span key={a.id} className="picedit"><AttImg att={a} alt="" className="picthumb" /><button type="button" className="x" aria-label="Remove photo" onClick={() => setKept(kept.filter((x) => x !== a))}>✕</button></span>)}
          {added.map((a, i) => <span key={a.url} className="picedit"><img src={a.url} alt="" className="picthumb" /><button type="button" className="x" aria-label="Remove photo" onClick={() => { const next = added.filter((_, j) => j !== i); URL.revokeObjectURL(a.url); setAdded(next); sync(next); }}>✕</button></span>)}
        </div>
      ) : null}
    </div>
  );
}

/** A date / time box with a "Not sure" tick: ticked, the box is cleared and disabled, so the row saves with no value. */
function UnsureInput({ f, t, def, startUnsure }: { f: Field; t: string; def: string; startUnsure: boolean }) {
  const [unsure, setUnsure] = useState(startUnsure);
  const [v, setV] = useState(startUnsure ? '' : def);
  return (
    <span className="unsure">
      <input name={f.n} type={t} value={v} disabled={unsure} onChange={(e) => setV(e.target.value)} />
      <label className="unsure-tick" title={`Save without a ${f.l.toLowerCase()}`}>
        <input type="checkbox" checked={unsure} onChange={(e) => { setUnsure(e.target.checked); if (!e.target.checked && !v) setV(def || new Date().toTimeString().slice(0, 5)); }} /> {f.unsure}
      </label>
    </span>
  );
}

/** Tick-boxes for a 'multi' field (e.g. days of the week), with "Select all" in front — unless it has its own "all" choice (`any`, e.g. a budget's All seasons). */
function MultiCheck({ f, initial }: { f: Field; initial: string[] }) {
  // weekday pickers list the days from the week's first day (Settings)
  const opts = f.o === DAYS ? weekDays() : (f.o as string[]);
  const [sel, setSel] = useState<string[]>(initial.filter((o) => opts.includes(o)));
  const all = sel.length === opts.length, some = sel.length > 0 && !all;
  return (
    <div className="ms">
      {f.any ? null : (
        <label className="msall">
          <input type="checkbox" checked={all} ref={(el) => { if (el) el.indeterminate = some; }} onChange={() => setSel(all ? [] : opts)} /> Select all
        </label>
      )}
      {opts.map((o) => (
        <label key={o}>
          <input type="checkbox" name={f.n} value={o} checked={sel.includes(o)} onChange={(e) => setSel(e.target.checked ? opts.filter((x) => x === o || sel.includes(x)) : sel.filter((x) => x !== o))} /> {o}
        </label>
      ))}
    </div>
  );
}

/** Open an attachment in a new tab: links open directly, stored files via a blob URL (browsers block opening data: URLs). */
const openAtt = async (att: any) => {
  if (att.url) { window.open(att.url, '_blank', 'noopener,noreferrer'); return; }
  const w = window.open('', '_blank');
  const a = await attDB.get(att.id);
  if (!a) { w?.close(); return; }
  const url = URL.createObjectURL(await (await fetch(a.data)).blob());
  if (w) w.location.href = url;
};

/** A stored attachment as a blob URL (the caller revokes it). */
const attBlobUrl = async (att: any) => {
  const a = await attDB.get(att.id);
  return a ? URL.createObjectURL(await (await fetch(a.data)).blob()) : '';
};

const downloadAtt = async (att: any) => {
  const url = await attBlobUrl(att);
  if (!url) return;
  const el = document.createElement('a');
  el.href = url;
  el.download = att.name || (att.type === 'application/pdf' ? 'document.pdf' : 'photo.jpg');
  document.body.appendChild(el);
  el.click();
  el.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** Preview + Download buttons for a stored photo / PDF; the preview opens in a modal. Links just open in a new tab. */
function AttActions({ att }: { att: any }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSrc('');
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); URL.revokeObjectURL(src); };
  }, [src]);
  if (att.url) return <span className="linkout"><button type="button" className="lk" title={att.url} onClick={() => openAtt(att)}>🔗 View</button><CopyBtn text={att.url} /></span>;
  const isPdf = att.type === 'application/pdf';
  return (
    <span className="linkout">
      <button type="button" className="lk" title={att.name} onClick={async () => setSrc(await attBlobUrl(att))}>{isPdf ? '📄' : '🖼️'} Preview</button>
      <button type="button" className="lk" title={`Download ${att.name || ''}`} onClick={() => downloadAtt(att)}>⬇️ Download</button>
      {src ? (
        <div className="modal-bg top" onClick={() => setSrc('')}>
          <div className="modal wide att-prev" role="dialog" aria-modal="true" aria-label={att.name || 'Preview'} onClick={(e) => e.stopPropagation()}>
            <div className="att-prev-hd">
              <h3>{att.name || 'Preview'}</h3>
              <button type="button" className="lk" onClick={() => downloadAtt(att)}>⬇️ Download</button>
              <button type="button" className="lk" aria-label="Close" onClick={() => setSrc('')}>✕</button>
            </div>
            {isPdf ? <iframe src={src} title={att.name || 'PDF'} /> : <img src={src} alt={att.name || ''} />}
          </div>
        </div>
      ) : null}
    </span>
  );
}

const isRequired = (f: Field) => ['text', 'number', 'password'].includes(f.t || 'text') && f.n !== 'notes' && f.n !== 'det' && !f.opt;
const fieldMark = (f: Field) => f.needWhen ? null : (f.opt || f.n === 'notes' || f.n === 'det')
  ? <span className="field-mark optional">(optional)</span>
  : <span className="field-mark required" title="Required">*</span>;

type Sug = { v: string; hint?: string; img?: any; rank?: number };
/** 🎨 a round swatch of a colour's name, beside the text (nothing for a name that isn't a colour). */
export const Swatch = ({ c }: { c: any }) => { const bg = colourCss(c); return bg ? <span className="swatch" style={{ background: bg }} aria-hidden="true" /> : null; };

/** Suggestions for a 'combo' / 'chips' field from its `from` sources, with an optional hint and logo per value. */
function useSuggestions(f: Field, k: string): Sug[] {
  const { list } = useStore();
  const out = new Map<string, Sug>();
  // a combo with fixed options (e.g. countries) suggests those, plus anything already typed in this list
  (f.o || []).forEach((v: string) => out.set(v.toLowerCase(), { v, hint: f.oHint }));
  (f.opts ? f.opts(list) : []).forEach((v: string) => out.set(v.toLowerCase(), { v, hint: f.oHint }));
  (f.from || [[k, f.n]]).forEach(([c, n, label], i) =>
    list(c).forEach((r: any) =>
      [].concat(r[n] || []).forEach((v: string) => {
        const key = String(v).trim().toLowerCase();
        if (key && !out.has(key)) out.set(key, { v, hint: f.sl ? f.sl(r) : label, rank: i });
      })
    )
  );
  if (f.logoFrom) {
    const [c, n, pf] = f.logoFrom;
    list(c).forEach((r: any) => {
      const s = out.get(String(r[n] || '').trim().toLowerCase());
      if (s && r[pf]) s.img = r[pf];
    });
  }
  // sources with their own label (🏪 Vendor, 👤 Contact) stay in the order asked for, so a long contact list can't push vendors off the menu
  const ranked = (f.from || []).some((x) => x[2]);
  return [...out.values()].sort((a, b) => (ranked ? (a.rank ?? -1) - (b.rank ?? -1) : 0) || a.v.localeCompare(b.v));
}

/** Dropdown under a text input: opens on focus, filters as you type, arrow keys + Enter or click to pick. */
function useDropdown(items: Sug[], q: string, onPick: (v: string) => void, create?: (v: string) => boolean, noun = '', swatch = false) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const needle = q.trim().toLowerCase();
  const matches = items.filter((s) => !needle || s.v.toLowerCase().includes(needle)).slice(0, 300);
  // `create`: typing something that isn't one of the choices offers "＋ Create" for it (last, or first when nothing matches)
  const offer = !!create && !!needle && !items.some((s) => s.v.toLowerCase() === needle) && create(q.trim());
  const shown: (Sug & { isNew?: boolean })[] = offer ? [...matches, { v: q.trim(), isNew: true }] : matches;
  const pick = (v: string) => { onPick(v); setOpen(false); setHi(0); };
  const inputProps = {
    onFocus: () => setOpen(true),
    onClick: () => setOpen(true),
    onBlur: () => setOpen(false),
    role: 'combobox',
    'aria-expanded': open && shown.length > 0,
    'aria-autocomplete': 'list' as const,
  };
  /** returns true when the key was used by the dropdown */
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      setHi((h) => Math.max(0, Math.min(shown.length - 1, h + (e.key === 'ArrowDown' ? 1 : -1))));
      return true;
    }
    if (e.key === 'Enter' && open && shown[hi] && needle) { e.preventDefault(); pick(shown[hi].v); return true; }
    if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); return true; }
    return false;
  };
  const menu =
    open && shown.length ? (
      <ul className="sug-list" role="listbox">
        {shown.map((s, i) => (
          <li
            key={s.v}
            role="option"
            aria-selected={i === hi}
            className={i === hi ? 'on' : ''}
            onMouseEnter={() => setHi(i)}
            // mousedown, not click: keeps focus in the input so onBlur doesn't close the list first
            onMouseDown={(e) => { e.preventDefault(); pick(s.v); }}
          >
            {s.isNew ? <span className="sug-new">＋ Create {noun ? `${noun} ` : ''}“{s.v}”</span> : <>
            {s.img ? <AttImg att={s.img} alt="" className="logo" /> : null}
            {swatch ? <Swatch c={s.v} /> : null}
            <span>{s.v}</span>
            {s.hint ? <small className="mu">{s.hint}</small> : null}
            </>}
          </li>
        ))}
      </ul>
    ) : null;
  return { inputProps, onKey, menu, setHi };
}

/** Set an input's value as if the user typed it, so React state and the form's onChange both see the change. */
export const setFieldValue = (el: HTMLInputElement, v: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
};

// a pasted Google Maps link opens as it is, and its map preview uses the pinned spot
const gmapsLink = (q: string) => (isMapsLink(q) ? q.trim() : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`);
const gmapsEmbed = (q: string) => {
  if (isMapsLink(q)) { const p = parseMapsLink(q); q = p.lat !== undefined ? `${p.lat},${p.lon}` : p.name || ''; if (!q) return ''; }
  return `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=15&output=embed`;
};

/** Address suggestions from Google Places (needs your API key, Settings › Google Maps). Throws Google's message on failure. */
async function googlePlaces(q: string, key: string): Promise<string[]> {
  const r = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key },
    body: JSON.stringify({ input: q, languageCode: 'en' }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error?.message || `Google Places error ${r.status}`);
  return (j.suggestions || []).map((s: any) => s.placePrediction?.text?.text).filter(Boolean);
}

/** Address suggestions from OpenStreetMap (free, no key). */
async function osmPlaces(q: string): Promise<string[]> {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=en&q=${encodeURIComponent(q)}`);
  return r.ok ? ((await r.json()) as any[]).map((x) => String(x.display_name)) : [];
}

/**
 * Address box: suggestions while typing — from Google Places when there's a Google Maps API key (Settings or built in), else from
 * OpenStreetMap — with "Open in Google Maps" and a Google map preview of whatever's typed.
 */
function AddressInput({ f, initial }: { f: Field; initial: string }) {
  const { S } = useStore();
  // a key typed in Settings, else the app's built-in one (.env.local)
  const key = String(S.prof?.gmapsKey || process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || '').trim();
  const [src, setSrc] = useState('');
  const [v, setV] = useState(initial);
  const [hits, setHits] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [map, setMap] = useState(false);
  const [hi, setHi] = useState(-1);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ref = useRef<HTMLInputElement>(null);
  const search = (q: string) => {
    clearTimeout(timer.current);
    // a pasted Google Maps link is used as it is, nothing to suggest
    if (q.trim().length < 4 || isMapsLink(q)) { setHits([]); return; }
    // wait for a pause in typing (fewer paid Google calls; OpenStreetMap asks for no more than one search a second)
    timer.current = setTimeout(async () => {
      setBusy(true);
      let list: string[] = [], from = '';
      if (key) {
        try { list = await googlePlaces(q.trim(), key); from = 'Google'; }
        catch (e: any) { from = `OpenStreetMap — Google said: ${e.message}`; }
      }
      if (!from || from.startsWith('OpenStreetMap')) {
        try { list = await osmPlaces(q.trim()); from = from || 'OpenStreetMap'; } catch { list = []; }
      }
      setHits([...new Set(list)]); setSrc(from);
      setOpen(true); setHi(-1);
      setBusy(false);
    }, key ? 400 : 700);
  };
  const pick = (a: string) => { if (ref.current) setFieldValue(ref.current, a); setV(a); setOpen(false); setHits([]); };
  return (
    <span className="addr">
      <span style={{ position: 'relative', display: 'block' }}>
        <input
          ref={ref}
          name={f.n}
          value={v}
          placeholder={f.ph}
          autoComplete="off"
          onChange={(e) => { setV(e.target.value); search(e.target.value); }}
          onFocus={() => hits.length && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            // Enter never saves the form from here: it picks the highlighted (or first) suggestion, if any
            if (e.key === 'Enter') { e.preventDefault(); if (open && hits.length) pick(hits[Math.max(hi, 0)]); return; }
            if (!open || !hits.length) return;
            if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, hits.length - 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
            else if (e.key === 'Escape') { e.preventDefault(); setOpen(false); }
          }}
        />
        {open && hits.length ? (
          <span className="nsearch-list" role="listbox" style={{ display: 'block' }}>
            {hits.map((a, i) => (
              <button type="button" key={a} role="option" aria-selected={i === hi} className={i === hi ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); pick(a); }}>📍 {a}</button>
            ))}
          </span>
        ) : null}
      </span>
      <span className="addr-act">
        {busy ? <small className="mu">Searching…</small> : src ? <small className="mu" title={src}>Suggestions: {src.length > 60 ? src.slice(0, 60) + '…' : src}</small> : null}
        {v.trim() ? <a href={gmapsLink(v)} target="_blank" rel="noopener noreferrer">🗺️ Open in Google Maps</a> : null}
        {v.trim() ? <button type="button" className="lk" onClick={() => setMap(!map)}>{map ? 'Hide map' : 'Show map'}</button> : null}
      </span>
      {map && v.trim() && gmapsEmbed(v) ? <iframe className="addr-map" title="Map preview" src={gmapsEmbed(v)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" /> : null}
    </span>
  );
}

/** Text input with suggestions; picking one fires a normal input event so the form's onChange sees it. */
export function Combo({ f: field, k, initial }: { f: Field; k: string; initial: string }) {
  const ref = useRef<HTMLInputElement>(null);
  // with `oBy`, follow another field in the same form (e.g. the state) and suggest what it maps to (its cities)
  const [dep, setDep] = useState('');
  useEffect(() => {
    const form = ref.current?.form;
    if (!form || !field.oBy) return;
    const name = field.oBy[0];
    const read = () => setDep(String((form.elements.namedItem(name) as HTMLInputElement | null)?.value || '').trim());
    read();
    const on = (e: Event) => (e.target as HTMLInputElement).name === name && read();
    form.addEventListener('input', on);
    form.addEventListener('change', on);
    return () => { form.removeEventListener('input', on); form.removeEventListener('change', on); };
  }, [field.oBy]);
  const depKey = field.oBy && Object.keys(field.oBy[1]).find((x) => x.toLowerCase() === dep.toLowerCase());
  const f = field.oBy ? { ...field, o: depKey ? field.oBy[1][depKey] : [], ph: depKey ? `Cities in ${depKey}` : field.ph } : field;
  const items = useSuggestions(f, k);
  const [q, setQ] = useState(initial);
  // `create` (e.g. 'merchant'): a name that isn't one of the suggestions is offered as "＋ Create merchant “…”"
  const dd = useDropdown(items, q, (v) => setFieldValue(ref.current!, v), f.create ? () => true : undefined, f.create || '');
  return (
    <div className="sug">
      <input
        ref={ref}
        name={f.n}
        value={q}
        placeholder={f.ph}
        autoComplete="off"
        required={!f.opt}
        {...dd.inputProps}
        onChange={(e) => { setQ(e.target.value); dd.setHi(0); }}
        onKeyDown={(e) => dd.onKey(e)}
      />
      {dd.menu}
    </div>
  );
}

/** Searchable multi-pick: pick suggestions or type new values; each value becomes a removable chip. */
/** The values in a form's chips / tags box. */
export const chipValues = (form: HTMLFormElement, name: string) => Array.from(form.querySelectorAll<HTMLInputElement>(`[data-chips="${name}"] input[type=hidden]`)).map((x) => x.value);
/** Replace the values in a form's chips / tags box (e.g. tags carried over from a linked row). */
export const setChipValues = (form: HTMLFormElement, name: string, vals: string[]) =>
  form.querySelector(`[data-chips="${name}"]`)?.dispatchEvent(new CustomEvent('chips:set', { detail: vals }));

function Chips({ f, k, initial, hash }: { f: Field; k: string; initial: string[]; hash?: boolean }) {
  const fallback = f.default ? [f.default] : [];
  const [vals, setVals] = useState<string[]>(initial.length ? initial : fallback);
  const [q, setQ] = useState('');
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    const on = (e: Event) => setVals([...new Set((e as CustomEvent<string[]>).detail)]);
    el?.addEventListener('chips:set', on);
    return () => el?.removeEventListener('chips:set', on);
  }, []);
  const items = useSuggestions(f, k).filter((s) => !vals.some((x) => x.toLowerCase() === s.v.toLowerCase()));
  // tells the form, which can't see these as it does a box being typed in
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } box.current?.dispatchEvent(new CustomEvent('chips:changed', { bubbles: true, detail: f.n })); }, [vals, f.n]);
  const addVal = (v: string) => {
    v = v.trim();
    if (hash) v = v.replace(/^#+/, '').trim();
    if (f.noCreate && !items.some((x) => x.v.trim().toLowerCase() === v.toLowerCase())) return;
    if (v && !vals.some((x) => x.toLowerCase() === v.toLowerCase())) setVals([...vals, v]);
    setQ('');
  };
  // a name not used yet offers "＋ Create" unless this field only allows configured choices
  const dd = useDropdown(items, q, addVal, f.noCreate ? undefined : (v) => !vals.some((x) => x.toLowerCase() === v.replace(hash ? /^#+/ : /^$/, '').toLowerCase()), f.create || '', !!f.swatch);
  return (
    <div className="chips sug" ref={box} data-chips={f.n}>
      {vals.map((v) => (
        <span key={v} className="tag">
          {f.swatch ? <Swatch c={v} /> : null}{hash ? '#' : ''}{v}
          <button type="button" aria-label={`Edit ${v}`} title={`Edit ${v}`} onClick={() => { setVals(vals.filter((x) => x !== v)); setQ(v); requestAnimationFrame(() => box.current?.querySelector<HTMLInputElement>('input:not([type="hidden"])')?.focus()); }}>✎</button>
          <button type="button" aria-label={`Remove ${v}`} title={`Remove ${v}`} onClick={() => setVals(vals.filter((x) => x !== v))}>×</button>
          <input type="hidden" name={f.n} value={v} />
        </span>
      ))}
      <input
        value={q}
        placeholder={f.ph}
        autoComplete="off"
        {...dd.inputProps}
        onChange={(e) => { setQ(e.target.value); dd.setHi(0); }}
        onKeyDown={(e) => {
          if (dd.onKey(e)) return;
          if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addVal(q); }
          else if (e.key === 'Backspace' && !q && vals.length) setVals(vals.slice(0, -1));
        }}
        onBlur={(e) => { dd.inputProps.onBlur(); addVal(q); }}
      />
      {dd.menu}
    </div>
  );
}

/** A row's own copy of another row's stored photo / file under `id` (links are shared as they are); drops the `old` copy it replaces. */
export async function copyAtt(att: any, id: string, old?: any) {
  if (old && !old.url && old.id !== id) attDB.remove(old.id).catch(() => {});
  if (!att) { if (old && !old.url && old.id === id) attDB.remove(id).catch(() => {}); return null; }
  if (att.url) return { ...att };
  const a = await attDB.get(att.id).catch(() => null);
  if (!a) return null;
  await attDB.put({ ...a, id });
  return { ...att, id };
}

/** Shows a photo attachment: a linked one straight from its URL, an uploaded one from the attachment store. */
export function AttImg({ att, alt, className, style }: { att: any; alt: string; className?: string; style?: React.CSSProperties }) {
  const [src, setSrc] = useState(att.url || (att.id ? fullInMemory(String(att.id)) : ''));
  const [bad, setBad] = useState(false);
  // fetched once it's near the screen: first a small copy, then the full image
  const [near, setNear] = useState(false);
  const spot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (near || att.url || !spot.current) return;
    if (typeof IntersectionObserver === 'undefined') { setNear(true); return; }
    const io = new IntersectionObserver((seen) => { if (seen.some((x) => x.isIntersecting)) setNear(true); }, { rootMargin: '300px' });
    io.observe(spot.current);
    return () => io.disconnect();
  });
  useEffect(() => {
    setBad(false);
    if (att.url) { setSrc(att.url); return; }
    const id = String(att.id);
    const had = fullInMemory(id);
    setSrc(had);
    if (had || !near) return;
    let on = true, shown = false;
    smallCopy(id).then((small) => { if (on && small && !shown) setSrc(small); });
    loadFull(id, (x) => attDB.get(x).then((a) => a?.data)).then((data) => {
      if (!data) return;
      keepSmallCopy(id, data);
      shown = true;
      if (on) setSrc(data);
    }).catch(() => {});
    return () => { on = false; };
  }, [att.id, att.url, near]);
  if (bad) return <div className={className} title="Couldn’t load this photo link">🖼️</div>;
  return src ? <img src={src} alt={alt} className={className} style={style} referrerPolicy="no-referrer" draggable={false} data-zoom onError={() => setBad(true)} /> : <div ref={spot} className={className} />;
}

/** File + link inputs for a 'file' field; photo fields preview the chosen file or link as you add it. */
export function FilePick({ f, current }: { f: Field; current?: any }) {
  const [prev, setPrev] = useState('');
  const [rm, setRm] = useState(false);
  // documents (Aadhaar, PAN…): the number is read from the upload, on this device, into the form's number box
  const [scan, setScan] = useState<{ msg: string; found?: string; box?: HTMLInputElement } | null>(null);
  const readNumber = async (file: File, form: HTMLFormElement | null) => {
    const box = form?.elements.namedItem('no');
    if (!f.scan || !(box instanceof HTMLInputElement)) return;
    const { scanDocument, SCAN_LABEL } = await import('@/lib/docscan');
    const label = SCAN_LABEL[f.scan];
    try {
      setScan({ msg: '🔍 Looking for the ' + label + '…' });
      const r = await scanDocument(f.scan, file, (msg) => setScan({ msg: '🔍 ' + msg }));
      if (!r) return setScan(null);
      const shown = (v: string) => (f.scan === 'adh' ? v.replace(/(\d{4})(?=\d)/g, '$1 ') : v);
      if (!r.no) return setScan({ msg: `Couldn’t find a ${label} in this file. Type it in, or try a sharper, straight-on photo.` });
      const now = box.value.replace(/\s/g, '').toUpperCase();
      if (!now) { setFieldValue(box, r.no); return setScan({ msg: `✓ Found ${label} ${shown(r.no)}: filled in. Please check it.` }); }
      if (now === r.no) return setScan({ msg: `✓ The ${label} matches this file.` });
      setScan({ msg: `Found ${label} ${shown(r.no)} in this file, which differs from the one typed.`, found: r.no, box });
    } catch (e) {
      console.error('Could not read the document.', e);
      setScan({ msg: `Couldn’t read this file. Type the ${label} in.` });
    }
  };
  useEffect(() => () => { if (prev.startsWith('blob:')) URL.revokeObjectURL(prev); }, [prev]);
  // ✂️ remove the background of the photo picked (or the current one), on this device; the cut-out replaces it as a PNG
  const fileBox = useRef<HTMLInputElement>(null), urlBox = useRef<HTMLInputElement>(null);
  const [bg, setBg] = useState('');
  const cutOut = async () => {
    const box = fileBox.current;
    if (!box) return;
    const picked = box.files?.[0];
    const link = urlBox.current?.value.trim();
    try {
      setBg('Getting the photo…');
      const src: Blob | string | undefined = picked ? picked
        : link && isUrl(link) ? link
        : current?.url ? current.url
        : current ? (await attDB.get(current.id))?.data : undefined;
      if (!src) return setBg('');
      const { removeBg, cutoutName } = await import('@/lib/bgremove');
      const png = await removeBg(src, setBg);
      const dt = new DataTransfer();
      dt.items.add(new File([png], cutoutName(picked?.name || current?.name || 'photo'), { type: 'image/png' }));
      box.files = dt.files;
      if (urlBox.current) urlBox.current.value = '';
      setRm(false);
      setPrev(URL.createObjectURL(png));
      setBg('✓ Background removed. Save to keep it.');
    } catch (e) {
      console.error('Could not remove the background.', e);
      setBg('Couldn’t remove the background (a photo link may not allow it — download the photo and pick the file instead).');
    }
  };
  const busy = !!bg && !bg.startsWith('✓') && !bg.startsWith('Couldn');
  // ⬚ crop the photo picked (or the current one) before saving; the crop replaces the picked file
  const [crop, setCrop] = useState<{ src: string; name: string } | null>(null);
  const startCrop = async () => {
    const picked = fileBox.current?.files?.[0];
    const link = urlBox.current?.value.trim();
    const src = picked ? URL.createObjectURL(picked)
      : link && isUrl(link) ? link
      : current?.url ? current.url
      : current ? (await attDB.get(current.id).catch(() => null))?.data : '';
    if (src) setCrop({ src, name: picked?.name || current?.name || 'photo.jpg' });
  };
  const endCrop = (file?: File) => {
    if (crop?.src.startsWith('blob:')) URL.revokeObjectURL(crop.src);
    setCrop(null);
    const box = fileBox.current;
    if (!file || !box) return;
    const dt = new DataTransfer();
    dt.items.add(file);
    box.files = dt.files;
    if (urlBox.current) urlBox.current.value = '';
    setRm(false);
    setPrev(URL.createObjectURL(file));
    setBg('✓ Cropped. Save to keep it.');
  };
  return (
    <>
      <input
        ref={fileBox}
        name={f.n}
        type="file"
        accept={f.fileKind === 'pdf' ? 'application/pdf' : f.img || f.fileKind === 'image' ? 'image/*' : 'image/*,application/pdf'}
        onChange={(e) => {
          const file = e.target.files?.[0];
          setPrev(file && (file.type.startsWith('image/') || f.fileKind === 'pdf') ? URL.createObjectURL(file) : '');
          if (file) readNumber(file, e.target.form); else setScan(null);
          // a photo with a set shape (e.g. a square profile photo) opens the cropper as soon as it's picked or pasted
          if (f.crop && file?.type.startsWith('image/') && !/-cropped\.(png|jpg)$/.test(file.name)) startCrop();
        }}
      />
      {scan ? (
        <span className="mu" role="status" style={{ fontSize: 12 }}>
          {scan.msg}
          {scan.found ? <> <button type="button" className="fclear" style={{ padding: '2px 8px', fontSize: 12 }} onClick={() => { setFieldValue(scan.box!, scan.found!); setScan({ msg: '✓ Updated. Please check it.' }); }}>Use it</button></> : null}
        </span>
      ) : null}
      <input
        ref={urlBox}
        name={`${f.n}__url`}
        type="url"
        inputMode="url"
        defaultValue={current?.url || ''}
        placeholder={f.fileKind === 'pdf' ? '…or paste a PDF link' : f.img || f.fileKind === 'image' ? '…or paste a photo link · Ctrl+V a copied photo' : '…or paste a photo / PDF link · Ctrl+V a copied photo'}
        style={{ fontSize: 12, padding: '5px 8px' }}
        onChange={(e) => setPrev(isUrl(e.target.value) ? e.target.value.trim() : '')}
      />
      {f.fileKind && !rm ? <>
        {prev ? <div style={{ width: '100%' }}>
          {f.fileKind === 'pdf' ? <iframe src={prev} title={`${f.l} preview`} style={{ width: '100%', height: 300, border: '1px solid var(--bd)', borderRadius: 8 }} /> : <img src={prev} className="fprev" alt={`${f.l} preview`} />}
          <a href={prev} download={fileBox.current?.files?.[0]?.name || undefined} target="_blank" rel="noreferrer">⬇️ Download</a>
        </div> : current ? <AttActions att={current} /> : null}
      </> : null}
      {f.img && !rm && (prev || current) ? (
        prev ? <img className="fprev" src={prev} alt="Preview" referrerPolicy="no-referrer" /> : <AttImg att={current} alt="Current" className="fprev" />
      ) : null}
      {f.img && !rm && (prev || current) ? (
        <span className="bgrm">
          <button type="button" className="fclear" disabled={busy} onClick={startCrop} title="Crop or rotate the photo before saving">⬚ Crop</button>
          <button type="button" className="fclear" disabled={busy} onClick={cutOut} title="Cut out the subject, on this device (the first time downloads a ~40 MB AI model)">✂️ {busy ? 'Working…' : 'Remove background'}</button>
          {bg ? <small className="mu" role="status">{bg}</small> : null}
        </span>
      ) : null}
      {crop ? <Cropper src={crop.src} name={crop.name} aspect={f.crop} onDone={endCrop} onClose={() => endCrop()} /> : null}
      {current ? (
        <span className="ms" style={{ padding: 0, fontSize: 12 }}>
          <span className="mu" title={current.name} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 120 }}>Now: {current.name}</span>
          <label><input type="checkbox" name={`${f.n}__rm`} onChange={(e) => setRm(e.target.checked)} /> Remove</label>
        </span>
      ) : null}
    </>
  );
}

/** A 'ref' dropdown with "＋ Add a new …": type a name and it's added to the referenced list (e.g. Places) and picked. */
/** A searchable pick of another list's rows (type to filter), with "＋ Add a new …" for one that isn't there yet. */
function RefAdd({ f, initial }: { f: Field; initial: string }) {
  const { list, add } = useStore();
  const [v, setV] = useState(initial);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const box = useRef<HTMLInputElement>(null);
  // the referenced list's name field (e.g. a place's title)
  const nameF = (C[f.ref!]?.f || []).find((x) => !x.t || x.t === 'text' || x.t === 'combo')?.n || 'name';
  // a value set from outside (e.g. copied from a linked ideal activity) shows here too
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const on = () => setV(el.value);
    el.addEventListener('input', on);
    return () => el.removeEventListener('input', on);
  }, []);
  const pick = (x: string) => {
    if (x === '__new') { setNaming(true); return; }
    setV(x);
    requestAnimationFrame(() => box.current?.dispatchEvent(new CustomEvent('chips:changed', { bubbles: true, detail: f.n })));
  };
  const create = () => {
    const n = name.trim();
    if (!n) return;
    const have = list(f.ref!).filter((r: any) => !f.linkIf || f.linkIf(r)).find((r: any) => String(r[nameF] || '').trim().toLowerCase() === n.toLowerCase());
    const id = have ? have.id : Date.now();
    if (!have) add(f.ref!, { id, ...f.addNewWith, [nameF]: n, created: new Date().toISOString() });
    setNaming(false); setName('');
    pick(String(id));
  };
  const opts: PickOpt[] = [...refOpts(f, list), { v: '__new', l: `＋ Add a new ${f.addNew}…` }];
  return (
    <>
      <span className="refadd-row">
        <SearchPick opts={opts} value={v} onPick={pick} none={f.none || '—'} label={f.l} />
        {/* ＋ a new one, without opening the list first */}
        {naming ? null : <button type="button" className="fclear refadd-btn" title={`Create a new ${f.addNew}`} onClick={() => setNaming(true)}>＋ Create</button>}
      </span>
      <input ref={box} type="hidden" name={f.n} value={v} />
      {naming ? (
        <span className="refadd">
          <input autoFocus value={name} placeholder={`New ${f.addNew}'s name`} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); create(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setNaming(false); } }} />
          <button type="button" className="fclear" onClick={create}>Add</button>
          <button type="button" className="x" aria-label="Cancel" onClick={() => setNaming(false)}>✕</button>
        </span>
      ) : null}
    </>
  );
}

/**
 * A person without a photo: their initials (first and last name, "Ramesh Kumar" → RK) on a colour that follows their
 * gender — pink for female, blue for male, green otherwise.
 */
export function Avatar({ r, className }: { r: any; className?: string }) {
  const words = String(r.name || '').trim().split(/\s+/).filter(Boolean);
  const ini = ((words[0]?.[0] || '') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase() || '?';
  const g = String(r.gender || '').toLowerCase();
  const bg = g === 'female' ? '#e0579d' : g === 'male' ? '#3b82c4' : '#3f9a63';
  return <span className={'avatar ' + (className || '')} style={{ background: bg }} aria-hidden="true">{ini}</span>;
}

/** The WhatsApp logo (its glyph, in WhatsApp green), for the chat button next to phone numbers. */
const WaIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" style={{ display: 'block' }}>
    <path fill="#25D366" d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.42.25-.7.25-1.29.17-1.42-.07-.12-.27-.2-.57-.35zM12.04 21.5h-.01a9.45 9.45 0 0 1-4.82-1.32l-.35-.21-3.58.94.96-3.49-.23-.36a9.42 9.42 0 0 1-1.45-5.04c0-5.21 4.24-9.45 9.46-9.45 2.53 0 4.9.99 6.69 2.78a9.4 9.4 0 0 1 2.77 6.69c0 5.21-4.24 9.46-9.45 9.46zm8.05-17.51A11.32 11.32 0 0 0 12.04.65C5.77.65.66 5.75.66 12.03c0 2 .52 3.96 1.52 5.69L.57 23.36l5.78-1.52a11.36 11.36 0 0 0 5.69 1.45h.01c6.27 0 11.38-5.1 11.38-11.38 0-3.04-1.18-5.9-3.34-8.04z" />
  </svg>
);

/** Set a category picked in two dropdowns (Category, Sub-category) from code, e.g. from a linked budget. */
export const setSplitValue = (input: HTMLInputElement | null | undefined, v: string) => input?.dispatchEvent(new CustomEvent('split:set', { detail: v }));

/**
 * A grouped choice (e.g. "Transportation › Fuel") asked as two dropdowns: the main one, then its sub (or none); the form
 * gets the combined value in a hidden input named like the field, which fires `change` so the form's onChange still sees it.
 */
function SplitSelect({ f, cur, opts, ic, selRef }: { f: Field; cur?: any; opts: any[]; ic: (v: string) => string; selRef: React.RefObject<HTMLSelectElement | null> }) {
  const parse = (v: any): [string, string] => { const [m, ...r] = String(v || '').split(' › '); return [m || '', r.join(' › ')]; };
  const [[main, sub], set] = useState<[string, string]>(() => parse(cur));
  const hidden = useRef<HTMLInputElement>(null);
  const first = useRef(true);
  const value = sub ? `${main} › ${sub}` : main;
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    hidden.current?.dispatchEvent(new Event('change', { bubbles: true }));
    hidden.current?.dispatchEvent(new CustomEvent('chips:changed', { bubbles: true, detail: f.n }));
  }, [value]);
  useEffect(() => {
    const el = hidden.current;
    const on = (e: Event) => set(parse((e as CustomEvent<string>).detail));
    el?.addEventListener('split:set', on);
    return () => el?.removeEventListener('split:set', on);
  }, []);
  const mains = opts.map((o: any) => (typeof o === 'string' ? o : o.g));
  const subs: string[] = (opts.find((o: any) => typeof o !== 'string' && o.g === main) as any)?.o || [];
  const known = !main || mains.includes(main);
  return (
    <span className="split-sel">
      <input ref={hidden} type="hidden" name={f.n} value={value} />
      <select ref={selRef} value={main} aria-label={f.l} onChange={(e) => set([e.target.value, ''])}>
        <option value="">{f.none || 'Select…'}</option>
        {known ? null : <option value={main}>{main}</option>}
        {mains.map((m) => <option key={m} value={m}>{ic(m)}{m}</option>)}
      </select>
      {subs.length ? (
        <select value={sub} aria-label={f.split} onChange={(e) => set([main, e.target.value])} title={f.split}>
          <option value="">{`— ${f.split}: none`}</option>
          {sub && !subs.includes(sub) ? <option value={sub}>{sub}</option> : null}
          {subs.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
      ) : null}
    </span>
  );
}

/**
 * A dropdown; with `alt`, it switches to other choices while another field in the form has one of the given values
 * (e.g. an expense's Category lists the business categories when it's Related to Work; '*' = any value).
 */
function SelectBox({ f, cur }: { f: Field; cur?: any }) {
  const { list } = useStore();
  const ref = useRef<HTMLSelectElement>(null);
  const [alt, setAlt] = useState(false);
  const [dep, setDep] = useState('');
  useEffect(() => {
    const form = ref.current?.form;
    if (!form || !f.alt) return;
    const [dep, vals] = f.alt.when;
    const read = () => {
      const el = form.elements.namedItem(dep) as HTMLInputElement | null;
      const v = String(el?.value || '');
      setAlt(vals.includes('*') ? !!v : vals.includes(v));
      setDep(v);
    };
    read();
    const on = (e: Event) => (e.target as HTMLInputElement).name === dep && read();
    form.addEventListener('change', on);
    form.addEventListener('input', on);
    return () => { form.removeEventListener('change', on); form.removeEventListener('input', on); };
  }, [f.alt]);
  const opts = alt && f.alt ? f.alt.opts(list, dep) : f.opts ? f.opts(list) : f.o!;
  const vic = alt && f.alt?.vic ? f.alt.vic : f.vic;
  // keep a saved value that isn't in the list (e.g. typed before this became a dropdown) so editing doesn't lose it
  const ic = (v: string) => { const i = vic?.(list, v); return i ? i + ' ' : ''; };
  const known = !cur || opts.some((o: any) => (typeof o === 'string' ? o === cur : o.g === cur || o.o.some((x: string) => `${o.g} › ${x}` === cur)));
  if (f.split) return <SplitSelect f={f} cur={cur} opts={opts} ic={ic} selRef={ref} key={alt ? `alt-${dep}` : 'main'} />;
  const flat = flatOptions(opts);
  if (flat.length > LONG_LIST) {
    const first = f.none ? '' : flat[0]?.v ?? '';
    const pickOpts = [...(known || !cur ? [] : [{ v: String(cur), l: String(cur) }]), ...flat.map((o) => ({ v: o.v, l: `${ic(o.v)}${o.l}` }))];
    return <PickField key={alt ? `alt-${dep}` : 'main'} boxRef={ref} name={f.n} label={f.l} none={f.none || 'Select…'} opts={pickOpts} initial={String(cur ?? f.default ?? first)} />;
  }
  return (
    <select ref={ref} name={f.n} defaultValue={cur ?? f.default ?? (f.none ? '' : undefined)} key={alt ? `alt-${dep}` : 'main'}>
      {f.none ? <option value="">{f.none}</option> : null}
      {known ? null : <option value={cur}>{cur}</option>}
      {opts.map((o: any) =>
        typeof o === 'string' ? (
          <option key={o} value={o}>{ic(o)}{o}</option>
        ) : (
          <optgroup key={o.g} label={ic(o.g) + o.g}>
            {o.self ? <option value={o.g}>{ic(o.g)}{o.g} — main category</option> : null}
            {o.o.map((x: string) => (
              <option key={x} value={`${o.g} › ${x}`}>{x}</option>
            ))}
          </optgroup>
        )
      )}
    </select>
  );
}

/** A number's digits without its country code: "+91 98765-43210" or "09876543210" → "9876543210" (the code is picked separately). */
const phoneDigits = (v: string, code: string) => {
  let d = String(v || '').replace(/\D/g, '');
  const cd = code.replace(/\D/g, '');
  if (cd && d.length > (cd === '91' ? 10 : 6) && d.startsWith(cd)) d = d.slice(cd.length);
  return d.replace(/^0+(?=\d{10})/, '');
};
/**
 * 📞 Country code + number: only digits, and an Indian (+91) number is exactly 10 of them (other codes up to 15, the
 * international limit). A pasted number with its code or a leading 0 is trimmed to the number itself.
 */
function PhoneInput({ f, initial, code: start }: { f: Field; initial: string; code: string }) {
  const [code, setCode] = useState(start);
  const [num, setNum] = useState(() => phoneDigits(initial, start));
  const india = code === '+91';
  return (
    <div style={{ display: 'flex', gap: 4 }}>
      <select name={f.cc || 'cc'} value={code} onChange={(e) => { setCode(e.target.value); setNum((n) => n.slice(0, e.target.value === '+91' ? 10 : 15)); }} style={{ width: 'auto', flex: 'none' }}>
        {COUNTRY_CODES.map(([c, flag]) => (
          <option key={c} value={c}>{flag} {c}</option>
        ))}
      </select>
      <input name={f.n} type="tel" inputMode="numeric" autoComplete="tel-national" placeholder={india ? '10-digit number' : 'Number'}
        value={num} onChange={(e) => setNum(phoneDigits(e.target.value, code).slice(0, india ? 10 : 15))}
        maxLength={india ? 10 : 15} pattern={india ? '\\d{10}' : '\\d{4,15}'} title={india ? 'An Indian mobile number: 10 digits, without +91' : 'Digits only, without the country code'}
        style={{ minWidth: 0, flex: 1 }} />
    </div>
  );
}

/** A 'ref' that takes several (`many`): a tick box per row (and extra choice), e.g. the businesses a vendor serves. */
function RefMany({ f, initial }: { f: Field; initial: string[] }) {
  const { list } = useStore();
  const [sel, setSel] = useState<string[]>(initial);
  const opts: [string, ReactNode][] = [
    ...refExtras(f, list).map(([v, l]) => [v, l] as [string, ReactNode]),
    ...list(f.ref!).map((r: any) => [String(r.id), <span key={r.id} className="withpic">{f.rimg && r[f.rimg] ? <AttImg att={r[f.rimg]} alt="" className="logo" /> : null}{f.rl ? f.rl(r) : r.id}</span>] as [string, ReactNode]),
  ];
  if (!opts.length) return <span className="mu">{f.none || 'Nothing to pick yet'}</span>;
  return (
    <div className="ms">
      {opts.map(([v, l]) => (
        <label key={v}>
          <input type="checkbox" name={f.n} value={v} checked={sel.includes(v)} onChange={(e) => setSel(e.target.checked ? [...sel, v] : sel.filter((x) => x !== v))} /> {l}
        </label>
      ))}
    </div>
  );
}

function Input({ f, defaults, cc, k, current }: { f: Field; defaults?: Record<string, any>; cc?: string; k: string; current?: any }) {
  const t = f.t || 'text';
  const { list } = useStore();
  if (t === 'ref' && f.many) return <RefMany f={f} initial={([] as any[]).concat(defaults?.[f.n] ?? []).map(String).filter(Boolean)} />;
  if (t === 'ref' && f.search) return <RefSearch f={f} initial={String(defaults?.[f.n] ?? '')} />;
  if (t === 'ref' && f.addNew) return <RefAdd f={f} initial={String(defaults?.[f.n] ?? '')} />;
  if (t === 'ref' && (f.search || refOpts(f, list).length > LONG_LIST)) return <RefSearch f={f} initial={String(defaults?.[f.n] ?? '')} />;
  if (t === 'ref') {
    return (
      <select name={f.n} defaultValue={defaults?.[f.n] ?? ''}>
        <option value="">{f.none || '—'}</option>
        {refExtras(f, list).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        {list(f.ref!).filter((r: any) => !f.linkIf || f.linkIf(r)).map((r: any) => <option key={r.id} value={String(r.id)}>{f.rl ? f.rl(r) : r.id}</option>)}
      </select>
    );
  }
  if (f.maps) return <AddressInput f={f} initial={String(defaults?.[f.n] ?? '')} />;
  if (t === 'combo') return <Combo f={f} k={k} initial={String(defaults?.[f.n] ?? '')} />;
  if (t === 'chips') return <Chips f={f} k={k} initial={[].concat(defaults?.[f.n] || [])} />;
  if (t === 'links') return <LinksInput f={f} initial={[].concat(defaults?.[f.n] || [])} />;
  // tags pick from the ones already used in this list, or create a new one
  if (t === 'tags') return <Chips f={f} k={k} hash initial={[].concat(defaults?.[f.n] || [])} />;
  if (t === 'file') return <FilePick f={f} current={current} />;
  if (t === 'multi') return <MultiCheck f={f} initial={([] as string[]).concat(defaults?.[f.n] || [])} />;
  if (t === 'checkbox') {
    return <input name={f.n} type="checkbox" defaultChecked={!!defaults?.[f.n]} />;
  }
  if (t === 'phone') return <PhoneInput f={f} initial={String(defaults?.[f.n] ?? '')} code={String(defaults?.[f.cc || 'cc'] || cc || '+91')} />;
  if (t === 'select') return <SelectBox f={f} cur={defaults?.[f.n]} />;
  const def = defaults?.[f.n] ?? (t === 'date' && !f.blank && f.n !== 'dob' ? today() : f.now ? new Date().toTimeString().slice(0, 5) : '');
  if (t === 'color') return <input name={f.n} type="color" defaultValue={String(def || '#5b8ff9')} required={isRequired(f)} title={f.ph} />;
  // editing a row saved as "not sure" opens with the box ticked
  if (f.unsure) return <UnsureInput f={f} t={t} def={String(def)} startUnsure={defaults && f.n in defaults ? defaults[f.n] === '' : !!f.unsureFirst} />;
  if (t === 'password') return <PasswordInput name={f.n} defaultValue={def} required={isRequired(f)} placeholder={f.ph} autoComplete="new-password" />;
  if (t === 'checklist') return <ChecklistInput name={f.n} initial={defaults?.[f.n]} budLink={f.budLink} subCat={f.subCat} />;
  if (f.n === 'notes' || f.para) return <NotesInput name={f.n} def={String(def)} ph={f.ph} />;
  if (f.yesterday) return (
    <span className="date-y">
      <input name={f.n} type={t} defaultValue={def} required={isRequired(f)} />
      <button type="button" className="fclear" onClick={(e) => setFieldValue(e.currentTarget.previousElementSibling as HTMLInputElement, daysAgo(1))}>Yesterday</button>
    </span>
  );
  return (
    <input
      name={f.n}
      type={t}
      defaultValue={def}
      required={isRequired(f)}
      step={t === 'number' ? 'any' : undefined}
      min={t === 'number' ? 0 : undefined}
      pattern={f.p}
      title={f.ph}
      placeholder={f.ph}
      style={f.up ? { textTransform: 'uppercase' } : undefined}
    />
  );
}

/** Notes: grows as you type; Enter saves the form like any other box, Shift + Enter starts a new line. */
/** A notes / description box: grows as you type; • List, 1. List and **bold** from the little toolbar (or typed); in a list, Enter starts the next item. */
function NotesInput({ name, def, ph }: { name: string; def: string; ph?: string }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const grow = (el: HTMLTextAreaElement) => { el.style.height = 'auto'; el.style.height = el.scrollHeight + 2 + 'px'; };
  // changes made here go through the box's own value, as typing would, so the form sees them
  const put = (text: string, a: number, b: number) => {
    const el = box.current;
    if (!el) return;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.focus(); el.setSelectionRange(a, b); grow(el);
  };
  const indent = (dir: 1 | -1) => { const el = box.current; if (!el) return false; const r = indentLines(el.value, el.selectionStart, el.selectionEnd, dir); if (r.changed) put(r.text, r.start, r.end); return r.changed; };
  const list = (kind: 'ul' | 'ol') => { const el = box.current; if (!el) return; const r = toggleList(el.value, el.selectionStart, el.selectionEnd, kind); put(r.text, r.start, r.end); };
  const bold = () => {
    const el = box.current;
    if (!el) return;
    const { value: v, selectionStart: a, selectionEnd: b } = el;
    const sel = v.slice(a, b) || 'bold text';
    put(v.slice(0, a) + `**${sel}**` + v.slice(b), a + 2, a + 2 + sel.length);
  };
  return (
    <span className="notes-wrap">
      <span className="notes-tools" role="toolbar" aria-label={`Format ${name}`}>
        <button type="button" title="Bullet list" onMouseDown={(e) => e.preventDefault()} onClick={() => list('ul')}>• List</button>
        <button type="button" title="Numbered list" onMouseDown={(e) => e.preventDefault()} onClick={() => list('ol')}>1. List</button>
        <button type="button" title="Bold (wraps the selected text in **)" onMouseDown={(e) => e.preventDefault()} onClick={bold}><b>B</b></button>
        <button type="button" title="Indent the list item (Tab)" aria-label="Indent" onMouseDown={(e) => e.preventDefault()} onClick={() => indent(1)}>⇥</button>
        <button type="button" title="Move the list item back out (Shift + Tab)" aria-label="Outdent" onMouseDown={(e) => e.preventDefault()} onClick={() => indent(-1)}>⇤</button>
      </span>
      <textarea
        ref={(el) => { (box as any).current = el; if (el) grow(el); }}
        name={name}
        defaultValue={def}
        placeholder={ph || 'Shift + Enter for a new line · “- ” for a bullet, “1. ” for a numbered list'}
        rows={1}
        className="notes-in"
        onInput={(e) => grow(e.currentTarget)}
        onKeyDown={(e) => {
          // in a list, Tab / Shift + Tab indent and outdent (elsewhere Tab moves on to the next field as usual)
          if (e.key === 'Tab' && inList(e.currentTarget.value, e.currentTarget.selectionStart)) { e.preventDefault(); indent(e.shiftKey ? -1 : 1); return; }
          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
          const el = e.currentTarget, v = el.value, at = el.selectionStart;
          const lineStart = v.lastIndexOf('\n', at - 1) + 1, line = v.slice(lineStart, at);
          const marker = nextMarker(line);
          // in a list: Enter starts the next item, and Enter on an empty item ends the list
          if (marker && !e.shiftKey) {
            e.preventDefault();
            if (!line.replace(/^\s*([-•*]|\d+[.)])\s*/, '').trim()) { put(v.slice(0, lineStart) + v.slice(at), lineStart, lineStart); return; }
            put(v.slice(0, at) + '\n' + marker + v.slice(el.selectionEnd), at + 1 + marker.length, at + 1 + marker.length);
            return;
          }
          if (e.shiftKey) return;
          e.preventDefault();
          el.form?.requestSubmit();
        }}
      />
    </span>
  );
}

/** Notes shown with their lists and bold (see lib/richtext); plain text as it is. */
export function RichText({ text, className, style }: { text: any; className?: string; style?: React.CSSProperties }) {
  const t = String(text ?? '');
  if (!isFormatted(t)) return <span className={className} style={{ whiteSpace: 'pre-line', ...style }}><LinkText text={t} /></span>;
  const inline = (s: string) => boldParts(s).map(([x, b], i) => (b ? <b key={i}><LinkText text={x} /></b> : <LinkText key={i} text={x} />));
  // a list, with any lists indented under its items
  const listOf = (n: ListNode, key: any): ReactNode => {
    const items = n.items.map((x, j) => <li key={j}>{inline(x.text)}{x.kids.map((k, m) => listOf(k, m))}</li>);
    return n.t === 'ul' ? <ul key={key}>{items}</ul> : <ol key={key} start={n.start}>{items}</ol>;
  };
  return (
    <span className={'rich' + (className ? ' ' + className : '')} style={style}>
      {blocksOf(t).map((b, i) => (b.t === 'p' ? (b.text.trim() ? <span key={i} className="rich-p">{inline(b.text)}</span> : null) : listOf(b, i)))}
    </span>
  );
}

/* ---------- Links: items picked from other lists, e.g. the courses / books / videos a skill was learned from ---------- */

/** A linked row's name: its name field, or what the source works out (e.g. "Aadhaar Card ••••1234"). */
const linkedName = (n: string | ((r: any) => string), r: any) => String((typeof n === 'function' ? n(r) : r[n]) || '').trim();

/** A 'links' value ("crs:12", …) as the items it points to (ones since deleted are skipped). */
export function linkedItems(f: Field, v: any, list: (k: string) => any[]) {
  return ([].concat(v || []) as string[]).flatMap((stored) => {
    // with `amounts`, how much is kept after an @ ("bud:12@200")
    const [key, amt = ''] = String(stored).split('@');
    const [k, id] = key.split(':');
    const src = (f.links || []).find(([c]) => c === k);
    const r = src && list(k).find((x: any) => String(x.id) === id);
    return r ? [{ key, amt, row: r, unit: f.amounts?.(r) || '', name: linkedName(src[1], r) || '—', label: src[2], img: src[3] ? r[src[3]] : null }] : [];
  });
}

function LinksInput({ f, initial }: { f: Field; initial: string[] }) {
  const { list, add } = useStore();
  const [vals, setVals] = useState<string[]>(initial);
  // values set from elsewhere (setChipValues, e.g. an exercise's equipment copied in when it's picked)
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    const on = (e: Event) => setVals([...new Set((e as CustomEvent<string[]>).detail)]);
    el?.addEventListener('chips:set', on);
    return () => el?.removeEventListener('chips:set', on);
  }, []);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const needle = q.trim().toLowerCase();
  const keyOf = (v: string) => v.split('@')[0];
  const setAmt = (key: string, amt: string) => setVals(vals.map((v) => (keyOf(v) === key ? (amt ? `${key}@${amt}` : key) : v)));
  const all = (f.links || []).flatMap(([k, n, label, pf]) => list(k).filter((r: any) => !f.linkIf || f.linkIf(r)).map((r: any) => ({ key: `${k}:${r.id}`, name: linkedName(n, r), label, img: pf ? r[pf] : null })))
    .filter((x) => x.name && !vals.some((v) => keyOf(v) === x.key));
  const shown = all.filter((x) => !needle || x.name.toLowerCase().includes(needle) || x.label.toLowerCase().includes(needle)).slice(0, 50);
  const pick = (key: string) => { setVals([...vals, key]); setQ(''); setHi(0); };
  // ＋ a name that isn't in the list yet (`linkNew`): added to it, e.g. as a new skill, and linked
  const nl = f.linkNew ? (f.links || []).find(([k]) => k === f.linkNew) : undefined;
  const typed = q.trim();
  const canNew = !!nl && !!typed && !list(nl[0]).some((r: any) => linkedName(nl[1], r).toLowerCase() === typed.toLowerCase());
  const addNew = () => {
    if (!nl || !canNew) return;
    const id = Date.now();
    add(nl[0], { id, [String(nl[1])]: typed, created: new Date().toISOString() });
    pick(`${nl[0]}:${id}`);
  };
  const newLabel = nl ? nl[2].replace(/^\S+ /, '').toLowerCase() : '';
  return (
    <div className={'chips sug' + (f.n === 'ingr' ? ' dish-ingr' : '')} ref={box} data-chips={f.n}>
      {linkedItems(f, vals, list).map((x) => (
        <span key={x.key} className="tag withpic">
          {x.img ? <AttImg att={x.img} alt={x.name} className={f.n === 'ingr' ? 'dish-ingr-photo' : 'logo'} /> : null}{x.name}
          {f.amounts ? <><input className="link-amt" type="number" min="0" step="any" inputMode="decimal" value={x.amt} placeholder="How much" aria-label={`How much ${x.name}${x.unit ? ` (${x.unit})` : ''}`} onChange={(e) => setAmt(x.key, e.target.value)} />{x.unit ? <small className="mu">{x.unit}</small> : null}</> : null}
          <button type="button" aria-label={`Remove ${x.name}`} onClick={() => setVals(vals.filter((v) => keyOf(v) !== x.key))}>×</button>
          <input type="hidden" name={f.n} value={x.amt ? `${x.key}@${x.amt}` : x.key} />
        </span>
      ))}
      <input
        value={q} placeholder={f.ph} autoComplete="off"
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => { setQ(e.target.value); setHi(0); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, shown.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
          else if (e.key === 'Enter') { e.preventDefault(); if (shown[hi]) pick(shown[hi].key); else addNew(); }
          else if (e.key === 'Backspace' && !q && vals.length) setVals(vals.slice(0, -1));
        }}
      />
      {open ? (
        <span className="nsearch-list" role="listbox" style={{ display: 'block' }}>
          {canNew ? (
            <button type="button" role="option" aria-selected={!shown.length} className={'withpic' + (!shown.length ? ' on' : '')} onMouseDown={(e) => { e.preventDefault(); addNew(); }}>
              <span style={{ flex: 1 }}>＋ Add “{typed}” as a new {newLabel}</span>
            </button>
          ) : null}
          {shown.length ? shown.map((x, i) => (
            <button key={x.key} type="button" role="option" aria-selected={i === hi} className={'withpic' + (i === hi ? ' on' : '')} onMouseEnter={() => setHi(i)} onMouseDown={(e) => { e.preventDefault(); pick(x.key); }}>
              {x.img ? <AttImg att={x.img} alt={x.name} className={f.n === 'ingr' ? 'dish-ingr-photo' : 'logo'} /> : null}<span style={{ flex: 1 }}>{x.name}</span><small className="mu">{x.label}</small>
            </button>
          )) : canNew ? null : <span className="mu" style={{ display: 'block', fontSize: 12, padding: '6px 10px' }}>{all.length ? 'Nothing matches' : `Nothing to link yet: add some in ${(f.links || []).map(([, , l]) => l.replace(/^\S+ /, '') + 's').join(', ')} first.`}</span>}
        </span>
      ) : null}
    </div>
  );
}

/* ---------- Checklists: items with an optional level of sub-items, e.g. a schedule activity's Sub ---------- */

type CheckItem = { t: string; d?: boolean; x?: 1; s?: 1; p?: any; g?: string; m?: number; b?: string | string[]; own?: 1; c?: string; n?: string }; // n: its notes (Lists › Activity list) // c: its own category (blank: its activity's) // b: the budget item(s) it's linked to; own: named by you, not after them // text, done, missed, sub-item, photo, delegated to (a contact id or "ven:<id>"), minutes it takes
/** A stored checklist; notes saved as plain text before become one unticked item per line. */
export const checkItems = (v: any): CheckItem[] =>
  Array.isArray(v) ? v.filter((x) => x && typeof x.t === 'string')
  : typeof v === 'string' ? v.split('\n').map((t) => t.trim()).filter(Boolean).map((t) => ({ t }))
  : [];
/** An item linked to a budget item (`b`) takes its name and photo from it, so they stay the same; if that's deleted, the name it had stays. */
/** The budget items a checklist item is linked to (older items hold one id). */
/**
 * 🔗 What a sub-activity can be linked to: budget items (kept by their id, as before) and, as "<list>:<id>", your music,
 * words, movies, documentaries, podcasts, videos, books, courses, contacts, people you haven't met and dishes — each with its name and photo —
 * and the meal plan's meals ("mplan:<slot>"), which show today's planned food.
 */
export const linkables = (list: (k: string) => any[]): any[] => [
  ...list('bud').map((b: any) => ({ id: String(b.id), name: b.name, photo: b.photo, cat: b.cat, arch: b.arch })),
  ...([...LEARNING_RESOURCES, ['word', 'word', '🔤 Word', 'photo'], ['con', 'name', '👤 Contact', 'photo'], ['nm', 'name', '🧑 Not met', 'photo'], ['dish', 'name', '🍲 Dish', 'photo']] as [string, string, string, string][]).flatMap(([k, nf, label, pf]) =>
    list(k).filter((r: any) => r[nf]).map((r: any) => ({ id: `${k}:${r.id}`, name: String(r[nf]), photo: r[pf], cat: label, arch: r.arch }))),
  // 🍽️ a meal of the weekly meal plan: today's food for it (and that dish's photo), so it follows the plan day by day
  ...MEAL_SLOTS.map(([slot, label]) => {
    const plan: any = list('mealPlan'), day = DAYS[(new Date().getDay() + 6) % 7];
    const food = String(plan?.[day]?.[slot] || '').split('\n').map((x) => x.trim()).filter(Boolean);
    // the photo of a dish in it: the first planned food that is (or names) a dish with a photo, e.g. "Poha (1 plate)" → Poha
    const low = (v: any) => String(v || '').trim().toLowerCase();
    const dishes = list('dish').filter((d: any) => d.name && d.photo);
    const dish = food.map((f) => dishes.find((d: any) => low(d.name) === low(f)) || dishes.find((d: any) => low(f).includes(low(d.name)))).find(Boolean);
    return { id: `mplan:${slot}`, name: food.length ? food.join(', ') : `${label} (meal plan)`, photo: dish?.photo, cat: `🍽️ ${label} · meal plan` };
  }),
];
export const budIdsOf = (x: CheckItem): string[] => ([] as any[]).concat(x.b ?? []).map(String).filter(Boolean);
/**
 * An item linked to budget items is named after them (one: its name and photo, which stay in step with it; several: their names
 * joined, e.g. "Toothbrush + Toothpaste") until you give it a name of your own; if one it's linked to is deleted, the name it had stays.
 */
export const fromBudget = (x: CheckItem, buds: any[]): CheckItem => {
  const ids = budIdsOf(x);
  if (!ids.length) return x;
  const rs = ids.map((id) => buds.find((y: any) => String(y.id) === id)).filter(Boolean);
  const one = ids.length === 1 ? rs[0] : null;
  const t = x.own && x.t.trim() ? x.t : one ? String(one.name || x.t) : rs.length ? rs.map((r: any) => String(r.name)).join(' + ') : x.t;
  // one link: its photo; several: your own photo if you gave one, else the first of them that has a photo
  return { ...x, t, p: one ? one.photo : x.p || rs.find((r: any) => r.photo)?.photo };
};
/** Tick or untick item i: a main item takes its sub-items with it; ticking a parent's last sub-item ticks the parent. */
const tick = (items: CheckItem[], i: number, d: boolean) => {
  const n = items.map((x) => ({ ...x }));
  const set = (j: number) => { n[j].d = d; if (d) delete n[j].x; };
  set(i);
  if (!n[i].s) for (let j = i + 1; j < n.length && n[j].s; j++) set(j);
  else {
    let p = i; while (p > 0 && n[p].s) p--;
    if (!n[p].s) { let all = true; for (let j = p + 1; j < n.length && n[j].s; j++) all = all && !!n[j].d; n[p].d = all; }
  }
  return n;
};
/** ✕ Mark item i missed (it wasn't done, so its tick goes), or clear that; a main item takes its sub-items with it. */
const missItem = (items: CheckItem[], i: number, on: boolean) => {
  const n = items.map((x) => ({ ...x }));
  const set = (j: number) => { if (on) { n[j].x = 1; n[j].d = false; } else delete n[j].x; };
  set(i);
  if (!n[i].s) for (let j = i + 1; j < n.length && n[j].s; j++) set(j);
  return n;
};

/** 🖼️ a photo on a checklist item: pick one (saved as an attachment), or click the thumbnail to remove it. */
/** A sub-item's photo from a pasted link; null when it isn't a link. */
export const checkPhotoLink = (text: string, id = `chk-${Date.now()}`) => { const url = text.trim(); return isUrl(url) ? { id, name: linkName(url), type: 'link', url } : null; };

export function CheckPhoto({ p, onSet }: { p?: any; onSet: (p: any) => void }) {
  const pick = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const applyLink = () => {
    const text = link || '';
    if (!text.trim()) { setLink(null); setBad(false); return; }
    const att = checkPhotoLink(text);
    if (!att) { setBad(true); return; }
    onSet(att); setLink(null); setBad(false);
  };
  const read = async (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    setBusy(true);
    try {
      const meta = { id: `chk-${Date.now()}`, name: file.name, type: file.type === 'image/png' ? 'image/png' : 'image/jpeg' };
      await attDB.put({ ...meta, data: (await shrinkImage(file)).data });
      if (p && !p.url) attDB.remove(p.id).catch(() => {});
      onSet(meta);
    } catch {} finally { setBusy(false); }
  };
  const cut = async () => {
    if (!p) return;
    setBusy(true);
    try {
      const src = p.url || (await attDB.get(p.id))?.data;
      if (!src) return;
      const { removeBg, cutoutName } = await import('@/lib/bgremove');
      await read(new File([await removeBg(src)], cutoutName(p.name), { type: 'image/png' }));
    } catch (e) { console.error('Could not remove the background.', e); } finally { setBusy(false); }
  };
  return (
    <>
      <input ref={pick} type="file" accept="image/*" hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ''; }} />
      {p ? (
        <>
          <button type="button" className="chk-pic" title="Remove photo" onClick={() => { if (!p.url) attDB.remove(p.id).catch(() => {}); onSet(undefined); }}><AttImg att={p} alt="" className="logo" /></button>
          <button type="button" className="x" title="Remove the photo's background" aria-label="Remove the photo's background" disabled={busy} onClick={cut}>{busy ? '…' : '✂️'}</button>
        </>
      ) : (
        link !== null ? (
          <input
            type="url" autoFocus className={'chk-link' + (bad ? ' bad' : '')} value={link} placeholder="Paste photo link, then Enter"
            aria-label="Photo link" title={bad ? 'The link must start with http:// or https://' : 'Photo link'} aria-invalid={bad}
            onChange={(e) => { setLink(e.target.value); setBad(false); }} onBlur={applyLink}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); applyLink(); }
              else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setLink(null); setBad(false); }
            }}
          />
        ) : (
          <>
            <button type="button" className="x" title="Upload a photo" aria-label="Upload a photo" disabled={busy} onClick={() => pick.current?.click()}>{busy ? '…' : '🖼️'}</button>
            <button type="button" className="x" title="Add a photo from a link" aria-label="Add a photo from a link" disabled={busy} onClick={() => setLink('')}>🔗</button>
          </>
        )
      )}
    </>
  );
}

type PickOpt = { v: string; l: string; img?: any; hint?: string };
/**
 * 🔎 A dropdown you can type into: the list filters as you type (arrow keys + Enter, or click), for long lists such as
 * the contacts and vendors a task can be delegated to. `none` is the empty choice (e.g. "— (me)").
 */
export function SearchPick({ opts, value, onPick, none, label, className }: { opts: PickOpt[]; value: string; onPick: (v: string) => void; none: string; label: string; className?: string }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const cur = opts.find((o) => o.v === value);
  const needle = q.trim().toLowerCase();
  const shown = [{ v: '', l: none }, ...opts].filter((o) => !needle || o.l.toLowerCase().includes(needle) || (o.hint || '').toLowerCase().includes(needle)).slice(0, 100);
  const pick = (v: string) => { onPick(v); setQ(''); setOpen(false); setHi(0); };
  return (
    <span className={'spick sug' + (className ? ' ' + className : '')}>
      <input
        value={open ? q : cur?.l || ''}
        placeholder={open ? `🔎 Search… (now: ${cur?.l || none})` : none}
        aria-label={label}
        role="combobox"
        aria-expanded={open}
        autoComplete="off"
        onFocus={() => { setOpen(true); setQ(''); setHi(0); }}
        onBlur={() => setOpen(false)}
        onChange={(e) => { setQ(e.target.value); setHi(0); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); setHi((h) => Math.max(0, Math.min(shown.length - 1, h + (e.key === 'ArrowDown' ? 1 : -1)))); }
          else if (e.key === 'Enter') { e.preventDefault(); if (open && shown[hi]) pick(shown[hi].v); }
          else if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); (e.target as HTMLInputElement).blur(); }
        }}
      />
      {open ? (
        <ul className="sug-list" role="listbox">
          {shown.length ? shown.map((o, i) => (
            <li key={o.v || '-'} role="option" aria-selected={o.v === value} className={i === hi ? 'on' : ''} onMouseEnter={() => setHi(i)} onMouseDown={(e) => { e.preventDefault(); pick(o.v); }}>
              {o.img ? <AttImg att={o.img} alt="" className="logo" /> : null}
              <span>{o.l}</span>
              {o.v === value ? <small className="mu">✓</small> : o.hint ? <small className="mu">{o.hint}</small> : null}
            </li>
          )) : <li className="mu" aria-disabled="true"><span>Nothing matches</span></li>}
        </ul>
      ) : null}
    </span>
  );
}

/** The choices of a 'ref' field: its extra ones (e.g. vendors as "ven:<id>"), then the referenced rows. */
const refOpts = (f: Field, list: (k: string) => any[]): PickOpt[] => [
  ...refExtras(f, list).map(([v, l]) => ({ v, l })),
  ...list(f.ref!).filter((r: any) => !f.linkIf || f.linkIf(r)).map((r: any) => ({ v: String(r.id), l: f.rl ? f.rl(r) : String(r.id), img: f.rimg ? r[f.rimg] : undefined })),
];

/** A 'ref' field with `search`: the SearchPick, plus the hidden value the form saves. */
/** A long list's search box, behaving as a dropdown would in its form: it submits, tells the form when picked, and takes values set from elsewhere. */
function PickField({ name, label, none, opts, initial, boxRef }: { name: string; label: string; none: string; opts: PickOpt[]; initial: string; boxRef?: React.RefObject<any> }) {
  const [v, setV] = useState(initial);
  const own = useRef<HTMLInputElement>(null);
  const box = boxRef || own;
  useEffect(() => {
    const el = box.current as HTMLInputElement | null;
    if (!el) return;
    const on = () => setV(el.value);
    el.addEventListener('input', on);
    return () => el.removeEventListener('input', on);
  }, [box]);
  const pick = (x: string) => { setV(x); requestAnimationFrame(() => (box.current as HTMLElement | null)?.dispatchEvent(new CustomEvent('chips:changed', { bubbles: true, detail: name }))); };
  return (
    <>
      <SearchPick opts={opts} value={v} onPick={pick} none={none} label={label} />
      <input ref={box as any} type="hidden" name={name} value={v} />
    </>
  );
}
function RefSearch({ f, initial }: { f: Field; initial: string }) {
  const { list } = useStore();
  return <PickField name={f.n} label={f.l} none={f.none || '—'} opts={refOpts(f, list)} initial={initial} />;
}
const LONG_LIST = 10;
/** A dropdown's choices as one flat list, sub-categories named with their main one. */
export const flatOptions = (opts: any[]): { v: string; l: string }[] => opts.flatMap((o: any) => (typeof o === 'string' ? [{ v: o, l: o }] : [...(o.self ? [{ v: o.g, l: o.g }] : []), ...o.o.map((x: string) => ({ v: `${o.g} › ${x}`, l: `${o.g} › ${x}` }))]));

/** 🤝 who a checklist item is delegated to: me, a contact or a vendor ("ven:<id>"), searchable. */
function DelegPick({ v, label, onSet }: { v?: string; label: string; onSet: (g: string | undefined) => void }) {
  const { list } = useStore();
  const opts: PickOpt[] = [
    ...list('con').map((c: any) => ({ v: String(c.id), l: c.name, img: c.photo, hint: '👤 Contact' })),
    ...list('ven').map((x: any) => ({ v: `ven:${x.id}`, l: `🏪 ${x.name}`, img: x.logo, hint: 'Vendor' })),
    // 🤖 in the age of AI: an app or AI tool, or a device (phone, smart speaker, robot vacuum…) can do it
    ...list('sw').filter((x: any) => x.name).map((x: any) => ({ v: `sw:${x.id}`, l: `💻 ${x.name}`, img: x.photo, hint: 'Software / app' })),
    ...list('bud').filter((x: any) => x.name && !x.arch && x.kind !== 'Service').map((x: any) => ({ v: `bud:${x.id}`, l: `📦 ${x.name}`, img: x.photo, hint: 'Device / item' })),
  ];
  return <SearchPick className={'chk-deleg' + (v ? ' set' : '')} opts={opts} value={v || ''} onPick={(g) => onSet(g || undefined)} none="🤝 Me" label={`Delegate ${label || 'item'}`} />;
}

/** 90 → "1h 30m", 20 → "20m". */
const trimMins = (m: number) => String(Math.round(m * 100) / 100);
export const fmtMinsShort = (m: number) => (m < 60 ? `${trimMins(m)}m` : `${Math.floor(m / 60)}h${m % 60 ? ` ${trimMins(m % 60)}m` : ''}`);

function ChecklistInput({ name, initial, budLink, subCat }: { name: string; initial: any; budLink?: boolean; subCat?: boolean }) {
  const { list } = useStore();
  // 🧩 each item's own category, from the same list as its activity's (blank: the activity's)
  const cats = subCat ? prodCatNames(list(PROD_CATS_KEY)) : [];
  const buds = budLink ? linkables(list) : [];
  const budOpts = (cur?: string) => buds.filter((b: any) => b.name && (!b.arch || String(b.id) === cur)).map((b: any) => ({ v: String(b.id), l: b.name, img: b.photo, hint: b.cat }));
  const blank = (s?: boolean): CheckItem => (s ? { t: '', s: 1 } : { t: '' });
  const [items, setItems] = useState<CheckItem[]>(() => { const x = checkItems(initial); return x.length ? x : [blank()]; });
  const boxes = useRef<(HTMLTextAreaElement | null)[]>([]);
  // an item's box grows to fit its text, so a long item wraps instead of scrolling out of sight
  const fit = (el: HTMLTextAreaElement | null) => { if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; } };
  useEffect(() => { boxes.current.forEach(fit); });
  const [focus, setFocus] = useState<number | null>(null);
  useEffect(() => { if (focus !== null) { boxes.current[focus]?.focus(); setFocus(null); } }, [focus, items]);
  const set = (i: number, ch: Partial<CheckItem>) => setItems(items.map((x, j) => { if (j !== i) return x; const y = { ...x, ...ch }; if (!y.s) delete y.s; return y; }));
  const insert = (i: number, sub: boolean) => { const n = [...items]; n.splice(i + 1, 0, blank(sub)); setItems(n); setFocus(i + 1); };
  // 🗑️ a sub-activity with a name is removed only once you say so (an empty line just goes)
  const [askDel, setAskDel] = useState<number | null>(null);
  const remove = (i: number) => {
    const n = items.filter((_, j) => j !== i);
    if (n[0]?.s) delete n[0].s; // the first item can't be a sub-item
    setItems(n.length ? n : [blank()]);
    setFocus(Math.max(0, i - 1));
  };
  // ↑ / ↓: a main item moves with its sub-items past the neighbouring main item; a sub-item moves within its main item
  const block = (i: number) => { let j = i + 1; while (!items[i].s && j < items.length && items[j].s) j++; return [i, items[i].s ? i + 1 : j]; };
  const move = (i: number, dir: -1 | 1) => {
    if (items[i].s) {
      const j = i + dir;
      if (j < 0 || j >= items.length || !items[j].s) return;
      const n = [...items]; [n[i], n[j]] = [n[j], n[i]]; setItems(n); setFocus(j);
      return;
    }
    const [a, b] = block(i);
    if (dir < 0) {
      let p = a - 1; while (p >= 0 && items[p].s) p--;
      if (p < 0) return;
      setItems([...items.slice(0, p), ...items.slice(a, b), ...items.slice(p, a), ...items.slice(b)]); setFocus(p);
    } else {
      if (b >= items.length) return;
      const [, d] = block(b);
      setItems([...items.slice(0, a), ...items.slice(b, d), ...items.slice(a, b), ...items.slice(d)]); setFocus(a + (d - b));
    }
  };
  // dragging ⠿ onto another item puts it (a main item with its sub-items) just before that one
  const [dragI, setDragI] = useState<number | null>(null);
  const [overI, setOverI] = useState<number | null>(null);
  const dropOn = (to: number) => {
    const from = dragI;
    setDragI(null); setOverI(null);
    if (from === null || from === to) return;
    const [a, b] = block(from);
    if (to >= a && to < b) return; // onto itself or its own sub-items
    let at = to;
    if (!items[from].s && items[to].s) { at = to; while (at > 0 && items[at].s) at--; } // a main item lands before the whole group
    const moving = items.slice(a, b), rest = [...items.slice(0, a), ...items.slice(b)];
    const pos = at > a ? at - moving.length : at;
    const n = [...rest.slice(0, pos), ...moving, ...rest.slice(pos)];
    if (n[0]?.s) n[0] = { t: n[0].t, ...(n[0].d ? { d: n[0].d } : {}) }; // the first item can't be a sub-item
    setItems(n); setFocus(pos);
  };
  // an item linked to budget items saves under the name it shows (theirs, unless you named it)
  const saved = items.map((x) => ({ ...x, t: (budIdsOf(x).length ? fromBudget(x, buds).t : x.t).trim() })).map(({ p, ...x }) => (budIdsOf(x).length === 1 ? x : { ...x, ...(p ? { p } : {}) })).filter((x) => x.t);
  // 🔗 what an item is linked to, with ＋ Link: beside its tools, or on a line of its own under the name once there are several
  const buds_ = (x: CheckItem, i: number, row?: boolean) => (budLink ? (
            <span className={'chk-buds' + (row ? ' chk-buds-row' : '')}>
              {budIdsOf(x).map((id) => { const r = buds.find((y: any) => String(y.id) === id); return (
                <span key={id} className="tag withpic">{r?.photo ? <AttImg att={r.photo} alt="" className="logo" /> : '🔗 '}{r?.name || 'Deleted item'}
                  <button type="button" aria-label={`Unlink ${r?.name || 'linked item'}`} title="Unlink" onClick={() => { const rest = budIdsOf(x).filter((y) => y !== id); set(i, { b: rest.length ? (rest.length === 1 ? rest[0] : rest) : undefined }); }}>×</button>
                </span>
              ); })}
              <SearchPick className="chk-deleg" opts={budOpts().filter((o) => !budIdsOf(x).includes(o.v))} value="" none={budIdsOf(x).length ? '＋ 🔗 Link' : '🔗 Link'} label={`Link ${x.t || 'item'} to a budget item, song, word, movie, book, contact…`}
                onPick={(id) => {
                  const r = buds.find((y: any) => String(y.id) === id);
                  if (!id || !r) return;
                  const ids = [...budIdsOf(x), id];
                  // linking (another) budget item keeps a name you gave it; else it's named after them
                  set(i, ids.length === 1 ? { b: id, ...(x.own ? {} : { t: String(r.name), p: undefined }) } : { b: ids });
                }} />
            </span>
          ) : null);
  return (
    <div className="chk-ed">
      <input type="hidden" name={name} value={saved.length ? JSON.stringify(saved) : ''} />
      {askDel !== null && items[askDel] ? createPortal(
        <div className="modal-bg chk-del" onClick={(e) => { e.stopPropagation(); setAskDel(null); }} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setAskDel(null); } }}>
          <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="chk-del-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="chk-del-title">Delete this sub-activity?</h3>
            <p>Are you sure you want to delete “{fromBudget(items[askDel], buds).t}”?{items[askDel + 1]?.s && !items[askDel].s ? ' Its sub-items stay, under the one above.' : ''}</p>
            <div className="modal-act">
              <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} autoFocus onClick={() => setAskDel(null)}>{t('Cancel')}</button>
              <button type="button" className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={() => { remove(askDel); setAskDel(null); }}>Delete</button>
            </div>
          </div>
        </div>, document.body) : null}
      {items.map((x, i) => (
        <div
          key={i}
          className={'chk-row' + (x.s ? ' sub' : '') + (dragI === i ? ' dragging' : '') + (overI === i && dragI !== i ? ' dragover' : '')}
          onDragOver={(e) => { if (dragI === null) return; e.preventDefault(); if (overI !== i) setOverI(i); }}
          onDrop={(e) => { e.preventDefault(); dropOn(i); }}
        >
          <span className="draghd" draggable title="Drag to move" aria-hidden="true"
            onDragStart={(e) => { setDragI(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); }}
            onDragEnd={() => { setDragI(null); setOverI(null); }}>⠿</span>
          <input type="checkbox" checked={!!x.d} onChange={(e) => setItems(tick(items, i, e.target.checked))} aria-label={`Done: ${x.t || 'item'}`} />
          <textarea
            className="chk-txt"
            rows={1}
            ref={(el) => { boxes.current[i] = el; }}
            value={fromBudget(x, buds).t}
            title={budIdsOf(x).length && !x.own ? 'Named after what it’s linked to: type to give it your own name (clear it to go back)' : undefined}
            // with budget items linked, typing gives it a name of its own; clearing it goes back to theirs
            onChange={(e) => { set(i, budIdsOf(x).length ? { t: e.target.value, own: e.target.value.trim() ? 1 : undefined } : { t: e.target.value }); fit(e.target); }}
            placeholder={x.s ? 'Sub-item' : i ? 'Item' : 'First item'}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); move(i, e.key === 'ArrowUp' ? -1 : 1); }
              else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); insert(i, !!x.s); }
              else if (e.key === 'Tab' && !e.shiftKey && i > 0 && !x.s) { e.preventDefault(); set(i, { s: 1 }); }
              else if (e.key === 'Tab' && e.shiftKey && x.s) { e.preventDefault(); set(i, { s: undefined }); }
              else if (e.key === 'Backspace' && !fromBudget(x, buds).t && items.length > 1) { e.preventDefault(); remove(i); }
            }}
          />
          {/* the item's tools: on the same line when there's room, else wrapped under its name */}
          <span className="chk-tl">
          {/* ⏱️ how long it takes, in minutes */}
          <input type="text" inputMode="decimal" className="chk-min" value={x.m ?? ''} onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value)) set(i, { m: e.target.value === '' ? undefined : (e.target.value as any) }); }} placeholder="min" title="Duration (minutes)" aria-label={`Minutes for ${x.t || 'item'}`} />
          {budIdsOf(x).length === 1 ? (fromBudget(x, buds).p ? <AttImg att={fromBudget(x, buds).p} alt="" className="logo" /> : null) : <CheckPhoto p={x.p} onSet={(p) => set(i, { p })} />}
          {/* 💰 budget items it uses: one (e.g. Socks) gives it that item's name and photo; several (e.g. Toothbrush, Toothpaste) keep its own name */}
          {budIdsOf(x).length > 1 ? null : buds_(x, i)}
          {subCat ? (
            <select className={'chk-cat' + (x.c ? ' set' : '')} value={x.c || ''} title="Category (blank: the activity's)" aria-label={`Category of ${x.t || 'item'}`} onChange={(e) => set(i, { c: e.target.value || undefined })}>
              <option value="">🧩 Activity's category</option>
              {[...new Set([...cats, ...(x.c ? [x.c] : [])])].map((cv) => <option key={cv} value={cv}>{prodIcon(list(PROD_CATS_KEY), cv) || '🧩'} {cv}</option>)}
            </select>
          ) : null}
          {/* 🤝 delegated to a contact or a vendor, like a task */}
          <DelegPick v={x.g} label={x.t} onSet={(g) => set(i, { g })} />
          <button type="button" className="x" title="Move up (Alt + ↑)" aria-label={`Move ${x.t || 'item'} up`} onClick={() => move(i, -1)}>↑</button>
          <button type="button" className="x" title="Move down (Alt + ↓)" aria-label={`Move ${x.t || 'item'} down`} onClick={() => move(i, 1)}>↓</button>
          <button type="button" className="x" disabled={!x.s && i === 0} title={x.s ? 'Make it a main item' : 'Make it a sub-item of the one above'} onClick={() => set(i, { s: x.s ? undefined : 1 })}>{x.s ? '⇤' : '⇥'}</button>
          <button type="button" className="x" aria-label="Remove item" onClick={() => (fromBudget(x, buds).t.trim() ? setAskDel(i) : remove(i))}>✕</button>
          </span>
          {budIdsOf(x).length > 1 ? buds_(x, i, true) : null}
        </div>
      ))}
      <div className="chk-add">
        <button type="button" className="fclear" onClick={() => insert(items.length - 1, false)}>＋ Add item</button>
        <span className="mu">Enter: next item · Shift + Enter: new line · Tab: sub-item · Shift + Tab: back out · drag ⠿ or Alt + ↑ / ↓: move</span>
      </div>
    </div>
  );
}

/** A new sub-item of `parent` named `name`: it takes the parent's side, area, business and goal (and `inherit`), and the first status. */
export function newSubItem(fields: Field[], parentField: string, nameField: string, inherit: string[] | undefined, parent: any, name: string, id = Date.now()) {
  const kid: any = { id, [nameField]: name, [parentField]: String(parent.id), created: new Date().toISOString() };
  ['share', 'biz', 'cat', 'area', 'work', 'wcat', 'goal', ...(inherit || [])].forEach((n) => { if (fields.some((f) => f.n === n) && parent[n] !== undefined && parent[n] !== '') kid[n] = parent[n]; });
  const st = fields.find((f) => f.n === 'status' && f.t === 'select');
  if (st?.o?.length) kid.status = st.o[0];
  return kid;
}

/**
 * ↳ In a row's add / edit pop-up (in its Main box): its sub-items (a task's sub-tasks), each opening on a click, and a box to
 * add one. Editing, it's added straight away; adding, the names wait in `__subs` and are made when the row is saved.
 */
function SubItemsBox({ k, fields, parent, parentField, label, nameField, inherit, onAdded, onOpen }: { k: string; fields: Field[]; parent: any | null; parentField: string; label: string; nameField: string; inherit?: string[]; onAdded?: (r: any) => void; onOpen: (r: any) => void }) {
  const { list, add } = useStore();
  const [v, setV] = useState('');
  const [waiting, setWaiting] = useState<string[]>([]);
  const kids = parent ? list(k).filter((x: any) => String(x[parentField] ?? '') === String(parent.id) && !x.arch) : [];
  const addKid = () => {
    const name = v.trim();
    if (!name) return;
    if (!parent) { setWaiting([...waiting, name]); setV(''); return; }
    const kid = newSubItem(fields, parentField, nameField, inherit, parent, name);
    add(k, kid);
    onAdded?.(kid);
    setV('');
  };
  const n = kids.length + waiting.length;
  return (
    <div className="mf subitems" style={{ flexBasis: '100%', gridColumn: '1 / -1' }}>
      <span className="field-label">↳ {label[0].toUpperCase() + label.slice(1)}s{n ? ` (${n})` : ''} <span className="mu">(optional)</span></span>
      {parent ? null : <input type="hidden" name="__subs" value={waiting.length ? JSON.stringify(waiting) : ''} />}
      {n ? (
        <ul className="subitems-list">
          {kids.map((x: any) => (
            <li key={x.id} className={x.status === 'Completed' || x.done ? 'done' : ''}>
              <button type="button" className="ov-open" title={`Open this ${label}`} onClick={() => onOpen(x)}>{safeText(x[nameField]) || `Untitled ${label}`}</button>
              {x.status ? <small className="mu">{x.status}</small> : null}
            </li>
          ))}
          {waiting.map((w, i) => (
            <li key={'w' + i}><span>{w}</span><button type="button" className="x" aria-label={`Remove ${w}`} onClick={() => setWaiting(waiting.filter((_, j) => j !== i))}>✕</button></li>
          ))}
        </ul>
      ) : null}
      <span className="subitems-add">
        <input type="text" value={v} placeholder={`Add a ${label}, then Enter`} aria-label={`New ${label}`} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addKid(); } }} />
        <button type="button" className="fclear" disabled={!v.trim()} onClick={addKid}>＋ Add</button>
      </span>
    </div>
  );
}

/** Each click, as on a habit: blank → ✓ done → ✕ missed → blank. */
export function ThreeTick({ t, r, name }: { t: { get: (row: any) => boolean; set: (row: any, done: boolean) => void; missed?: (row: any) => boolean; setMissed?: (row: any, missed: boolean) => void }; r: any; name: string }) {
  const done = t.get(r), miss = !done && !!t.missed?.(r);
  return (
    <button type="button" className={`hk ${done ? 'on' : miss ? 'miss' : ''}`} title={done ? 'Done, click to mark missed' : miss ? 'Missed, click to clear' : 'Click to mark done'} aria-label={`${name}: ${done ? 'done' : miss ? 'missed' : 'not done'}`}
      onClick={() => { if (done) t.setMissed?.(r, true); else if (miss) t.setMissed?.(r, false); else t.set(r, true); }}>
      {done ? '✓' : miss ? '✕' : ''}
    </button>
  );
}

/** Text with any web addresses in it clickable. */
export function LinkText({ text }: { text: any }) {
  return <>{splitLinks(String(text ?? '')).map((p, i) => (p.href ? <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className="lk" onClick={(e) => e.stopPropagation()}>{p.text}</a> : <Fragment key={i}>{p.text}</Fragment>))}</>;
}
/** The same items with nothing ticked. */
export const untick = (v: any): CheckItem[] => checkItems(v).map(({ d, x, ...y }) => y);
/** A checklist shown in a list; with `onSet` its boxes can be ticked right there. */
/** What's folded away in this browser: a checklist (`<key>`) or one of its items' sub-items (`<key>:<i>`). */
const FOLD_KEY = 'lifemgr-chk-folded', FOLD_EV = 'lifemgr-chk-fold';
const readFolded = (): string[] => { try { const v = JSON.parse(localStorage.getItem(FOLD_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const writeFolded = (all: string[]) => {
  try { localStorage.setItem(FOLD_KEY, JSON.stringify(all.slice(-1000))); } catch {}
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(FOLD_EV));
};
/** The folded keys, kept up to date when any list (or a Collapse all) changes them. */
/** ▾ / ▸ on a group card's heading: folds the card to just its heading (remembered in this browser, like other folds). */
export function FoldBtn({ folded, onFlip, label }: { folded: boolean; onFlip: () => void; label: string }) {
  return <button type="button" className="grp-fold" aria-expanded={!folded} title={folded ? `Show ${label}` : `Hide ${label}`} aria-label={`${folded ? 'Show' : 'Hide'} ${label}`} onClick={(e) => { e.stopPropagation(); onFlip(); }} />; // (its ▾ / ▸ is drawn by CSS, so a heading's text stays its own)
}

export function useFolded(key?: string | boolean) {
  const [folded, setFolded] = useState<string[]>([]);
  useEffect(() => {
    if (!key) return;
    const on = () => setFolded(readFolded());
    on();
    window.addEventListener(FOLD_EV, on);
    return () => window.removeEventListener(FOLD_EV, on);
  }, [key]);
  const is = (k: string) => !!key && folded.includes(k);
  const flip = (k: string) => { const all = readFolded(); writeFolded(all.includes(k) ? all.filter((x) => x !== k) : [...all, k]); };
  return { is, flip, folded };
}
/** ⊟ Collapse all: folds these checklists; ⊞ Expand all opens them and their items' sub-items. */
export const foldAll = (keys: string[], fold: boolean) => {
  const all = readFolded().filter((x) => !keys.some((k) => x === k || x.startsWith(k + ':')));
  writeFolded(fold ? [...all, ...keys] : all);
};
/** ⊟ Collapse all / ⊞ Expand all for a view's group cards (these fold keys). */
export function FoldAllBar({ keys }: { keys: string[] }) {
  if (keys.length < 2) return null;
  return (
    <div className="fold-all" role="group" aria-label="Fold the cards">
      <button type="button" className="fclear" onClick={() => foldAll(keys, true)}>⊟ Collapse all</button>
      <button type="button" className="fclear" onClick={() => foldAll(keys, false)}>⊞ Expand all</button>
    </div>
  );
}

/** Which list a cell belongs to (e.g. 'sch' or 'schi'), for what needs it: a sub-activity's timer links to its activity. */
const ListKeyCtx = createContext('');

/** ▶ a sub-activity's timer: named "Activity › Sub-activity", linked to its schedule activity (so it counts towards it). */
function SubTimer({ r, x }: { r: any; x: { t: string; c?: string } }) {
  const { S, add, setKey } = useStore();
  const k = useContext(ListKeyCtx);
  if (k !== 'sch' && k !== 'schi') return null;
  const task = `${String(r.title || '').trim()} › ${String(x.t || '').trim()}`, link = `${k}:${r.id}`;
  const run = S.ttRun;
  const on = !!run && run.todoId === link && run.task === task;
  return on ? <span className="ttplay on" title="Timing this now">⏺</span> : (
    <button type="button" className="ttplay chk-tt" title={`Start timer for “${x.t}”`} aria-label={`Start timer for ${x.t}`}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); import('./pages/timer').then(({ startTimerFor }) => startTimerFor(task, x.c || r.cat || 'Other', link, run, add, setKey)); }}>▶</button>
  );
}

/** `fold` (e.g. a schedule activity's id): the list, and each item's sub-items, can be collapsed (▸) and opened again (▾), remembered in this browser. */
export function ChecklistView({ v, onSet, reset, miss, fold, row }: { v: any; onSet?: (items: CheckItem[]) => void; reset?: boolean; miss?: boolean; fold?: string; row?: any }) {
  const { list } = useStore();
  const items = checkItems(v);
  const folds = useFolded(fold);
  if (!items.length) return null;
  const buds = items.some((x) => budIdsOf(x).length) ? linkables(list) : [];
  const done = items.filter((x) => x.d).length, missedN = items.filter((x) => x.x).length;
  const mins = items.reduce((a, x) => a + (+x.m! || 0), 0);
  const summary = `${done} of ${items.length} done${missedN ? `, ${missedN} missed` : ''}${mins ? ` · ${fmtMinsShort(mins)} in all` : ''}`;
  // a main item's sub-items follow it; folding it hides them
  const ownerOf = (i: number) => { let j = i; while (j > 0 && items[j].s) j--; return j; };
  const hasSubs = (i: number) => !items[i].s && !!items[i + 1]?.s;
  const hidden = (i: number) => !!items[i].s && folds.is(`${fold}:${ownerOf(i)}`);
  const foldBtn = fold ? (
    <button type="button" className="chk-fold" aria-expanded={!folds.is(fold)} title={folds.is(fold) ? 'Show the sub-activities' : 'Hide the sub-activities'} onClick={() => folds.flip(fold)}>
      {folds.is(fold) ? '▸' : '▾'} <span className="mu">☑️ {done}/{items.length}{missedN ? ` · ✕ ${missedN}` : ''}</span>
    </button>
  ) : null;
  // printing and saving (PDF, image) take every item, folded or not, from a hidden copy
  const anyFolded = !!fold && (folds.is(fold) || items.some((_, i) => hidden(i)));
  const forPrint = anyFolded ? (
    <ul className="chk-view chk-print" hidden>
      {items.map((x, i) => <li key={i} className={(x.s ? 'sub' : '') + (x.d ? ' done' : '') + (x.x ? ' missed' : '')}><span className="chk-mark">{x.d ? '✓' : x.x ? '✕' : '☐'}</span> <span className="chk-t">{fromBudget(x, buds).t}</span>{+x.m! > 0 ? <span className="mu chk-dur"> ⏱️ {fmtMinsShort(+x.m!)}</span> : null}</li>)}
    </ul>
  ) : null;
  if (fold && folds.is(fold)) return <div className="chk-wrap"><div className="chk-view chk-folded" title={summary}>{foldBtn}</div>{forPrint}</div>;
  const view = (
    <ul className="chk-view" title={summary}>
      {foldBtn ? <li className="chk-fold-row">{foldBtn}</li> : null}
      {items.map((x, i) => hidden(i) ? null : (
        <li key={i} className={(x.s ? 'sub' : '') + (x.d ? ' done' : '') + (x.x ? ' missed' : '')}>
          {fold && hasSubs(i) ? <button type="button" className="chk-fold chk-fold-i" aria-expanded={!folds.is(`${fold}:${i}`)} aria-label={`${folds.is(`${fold}:${i}`) ? 'Show' : 'Hide'} the sub-items of ${x.t}`} onClick={() => folds.flip(`${fold}:${i}`)}>{folds.is(`${fold}:${i}`) ? '▸' : '▾'}</button> : null}
          <label>{miss && onSet ? (
            // like a habit's tick box, each click: blank → ✓ done → ✕ missed → blank
            <button type="button" className={'chk-cyc' + (x.d ? ' on' : x.x ? ' miss' : '')} title={x.d ? 'Done, click to mark missed' : x.x ? 'Missed, click to clear' : 'Click to mark done'} aria-label={`${x.t}: ${x.d ? 'done' : x.x ? 'missed' : 'not done'}`} onClick={(e) => { e.preventDefault(); onSet(x.d ? missItem(items, i, true) : x.x ? missItem(items, i, false) : tick(items, i, true)); }}>{x.d ? '✓' : x.x ? '✕' : ''}</button>
          ) : <input type="checkbox" checked={!!x.d} disabled={!onSet} onChange={(e) => onSet?.(tick(items, i, e.target.checked))} />}{fromBudget(x, buds).p ? <AttImg att={fromBudget(x, buds).p} alt="" className="logo" /> : null}<span className="chk-t"><LinkText text={fromBudget(x, buds).t} /></span>{+x.m! > 0 ? <span className="mu chk-dur">⏱️ {fmtMinsShort(+x.m!)}</span> : null}{x.n ? <span className="mu chk-note" title={x.n} tabIndex={0} aria-label={`Notes: ${x.n}`}>🗒️</span> : null}{x.c && x.c !== row?.cat ? <span className="tag chk-cat-t" title="Category">{prodIcon(list(PROD_CATS_KEY), x.c) || '🧩'} {x.c}</span> : null}{x.g && delegName(list, x.g) ? <span className="tag chk-who" title="Delegated to">🤝 {delegName(list, x.g)}</span> : null}</label>
          {/* right on the list only ticking and ▶ timing: its photo, who it's delegated to and the rest change in its activity's edit pop-up */}
          {onSet && row && x.t ? <span className="chk-tools"><SubTimer r={row} x={fromBudget(x, buds)} /></span> : null}
          {/* 🔗 several linked items (e.g. Hair oil: the oil, a comb, a towel…) on a line of their own under the name */}
          {budIdsOf(x).length > 1 && x.own ? <span className="chk-links">{budIdsOf(x).map((id) => { const r = buds.find((y: any) => String(y.id) === id); return r ? <span key={id} className="tag withpic chk-bud" title="Budget item">{r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : '💰 '}{r.name}</span> : null; })}</span> : null}
        </li>
      ))}
      {mins ? <li className="chk-total mu">⏱️ {fmtMinsShort(mins)} in all</li> : null}
      {reset && onSet && (done || missedN) ? <li><button type="button" className="fclear chk-reset" title="Untick all of these" onClick={() => onSet(untick(items))}>↺ Reset</button></li> : null}
    </ul>
  );
  return forPrint ? <div className="chk-wrap">{view}{forPrint}</div> : view;
}

/** A 'ref' field's extra choices besides its referenced rows: fixed (e.g. Cash) or read from the store (e.g. businesses). */
export const refExtras = (f: Field, list: (k: string) => any[]): [string, string][] =>
  typeof f.refExtra === 'function' ? f.refExtra(list) : f.refExtra || [];

/** A phone number to compare: its last 10 digits, so "+91 92506 96969" and "9250696969" are the same. */
export const phoneKey = (v: any) => String(v ?? '').replace(/\D/g, '').slice(-10);

/** A row's value for a field: stored, or worked out from the row for derived fields (e.g. time of day). */
export const fieldVal = (f: Field, r: any, list?: (key: string) => any[]) => (f.derive ? f.derive(r, list) : r[f.n]);
export const safeText = (v: any): string => {
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return v.map(safeText).filter(Boolean).join(', ');
  if (v && typeof v === 'object') return String(v.title ?? v.name ?? v.text ?? '');
  return '';
};

function Cell({ f, r, onSet }: { f: Field; r: any; onSet?: (v: any) => void }) {
  const { list } = useStore();
  const v = fieldVal(f, r);
  if (f.onlyIf && !f.onlyIf(r)) return <>—</>;
  // 🔁 a monthly one on a weekday of the month says which: "Monthly · 4th Sunday of the month"
  if (f.n === 'rec' && monthlyLabel(r)) return <>Monthly · {monthlyLabel(r)}</>;
  if (f.copy && v) return <span className="linkout">{String(v)} <CopyBtn text={String(v)} label={`Copy ${f.l.toLowerCase()}`} /></span>;
  // a schedule activity's sub-activities can be folded away
  if (f.t === 'checklist') return <ChecklistView v={v} onSet={onSet} reset={f.reset} miss={f.miss} fold={f.miss && r?.id != null ? `${f.n}-${r.id}` : undefined} row={f.miss ? r : undefined} />;
  // several picked (Which business: Owala's Kitchen, Wayane)
  if (f.t === 'ref' && Array.isArray(v)) return v.length ? <>{v.map((x) => refLabel(f, list, x)).filter(Boolean).join(', ') || '—'}</> : <>—</>;
  if (f.t === 'ref') {
    const extra = refExtras(f, list).find(([e]) => e === String(v));
    if (extra) return <>{extra[1]}</>;
    const x = v ? list(f.ref!).find((y: any) => String(y.id) === String(v)) : null;
    if (!x) return <>—</>;
    const pic = f.rimg && x[f.rimg];
    return <span className="withpic">{pic ? <AttImg att={pic} alt="" className="logo" /> : null}{f.rl ? f.rl(x) : x.id}</span>;
  }
  if (f.t === 'combo' && f.logoFrom && v) {
    const [c, n, pf] = f.logoFrom;
    const pic = list(c).find((x: any) => String(x[n] || '').trim().toLowerCase() === String(v).trim().toLowerCase())?.[pf];
    if (pic) return <span className="withpic"><AttImg att={pic} alt="" className="logo" />{v}</span>;
  }
  if (f.maps && v) return <span>{v} <a href={gmapsLink(String(v))} target="_blank" rel="noopener noreferrer" title="Open in Google Maps" style={{ whiteSpace: 'nowrap' }}>🗺️ Map</a></span>;
  if (f.link && v) return <LinkOut url={f.link.tpl.replace('{v}', encodeURIComponent(v))}>@{v}</LinkOut>;
  if ((f.para || f.n === 'notes') && v) return <RichText text={v} />;
  if (f.t === 'tags') return <>{[].concat(v || []).map((t: string) => <span key={t} className="tag">#{t}</span>)}</>;
  if (f.t === 'chips' && f.logoFrom) {
    // each name with its logo (e.g. a budget's merchants from Vendors), when there is one
    const [c, n, pf] = f.logoFrom;
    const picOf = (t: string) => list(c).find((x: any) => String(x[n] || '').trim().toLowerCase() === String(t).trim().toLowerCase())?.[pf];
    return <>{[].concat(v || []).map((t: string) => { const pic = picOf(t); return <span key={t} className="tag withpic">{pic ? <AttImg att={pic} alt="" className="logo" /> : '🏪 '}{t}</span>; })}</>;
  }
  if (f.t === 'chips') return <>{[].concat(v || []).map((t: string) => { const i = f.vic?.(list, t); return <span key={t} className="tag">{f.swatch ? <Swatch c={t} /> : null}{i ? `${i} ` : ''}{t}</span>; })}</>;
  if (f.t === 'links') return <>{linkedItems(f, v, list).map((x) => <span key={x.key} className="tag withpic">{x.img ? <AttImg att={x.img} alt="" className="logo" /> : null}{x.name}{x.amt ? ` · ${x.amt}${x.unit ? ' ' + x.unit : ''}` : ''}</span>)}</>;
  if (f.t === 'file' && f.img && !v && f.avatar) return <Avatar r={r} className="logo-ic" />;
  if (f.t === 'file' && f.img && !v && f.fallbackIc) return <span className="logo-ic" aria-hidden="true">{f.fallbackIc(list, r)}</span>;
  if (f.t === 'file' && f.img && v) return <span className="linkout"><button className="lk" title={v.url || v.name} onClick={() => openAtt(v)}><AttImg att={v} alt={f.l} className="logo" /></button>{v.url ? <CopyBtn text={v.url} /> : null}</span>;
  if (f.t === 'file') return v ? <span style={{ display: 'inline-flex', flexDirection: 'column', gap: 6 }}>{f.fileKind === 'image' ? <AttImg att={v} alt={f.l} style={{ width: 100, height: 72, objectFit: 'contain' }} /> : null}<AttActions att={v} /></span> : <>—</>;
  if (f.fmt) return <>{f.fmt(v)}</>;
  if (f.vic && v) { const i = f.vic(list, v); if (i) return <>{i} {v}</>; }
  if (f.m) return <>{money(v)}</>;
  if (f.t === 'checkbox' && f.mini && onSet) return <label className="mini-tick"><input type="checkbox" checked={!!v} onChange={(e) => onSet(e.target.checked)} />{f.ic} {f.l}</label>;
  if (f.t === 'checkbox' && f.yn && onSet) return <YNToggle on={!!v} labels={f.yn} onChange={onSet} tick={f.tick} />;
  if (f.t === 'select' && f.inline && onSet)
    return (
      <select className={'isel s-' + String(v || '').toLowerCase().replace(/\s+/g, '-')} value={v || ''} onChange={(e) => onSet(e.target.value)} aria-label={f.l}>
        {f.none ? <option value="">{f.none}</option> : null}
        {(f.o || []).map((o: string) => <option key={o}>{o}</option>)}
      </select>
    );
  if (f.t === 'checkbox') return <>{f.yn ? f.yn[v ? 0 : 1] : v ? '✅' : '—'}</>;
  if (f.t === 'date' && v) return <span style={{ whiteSpace: 'nowrap' }}>{fmtDate(v)}</span>;
  if (f.t === 'time' && v) return <span style={{ whiteSpace: 'nowrap' }}>{fmtTime(v)}</span>;
  if (f.t === 'multi') return <>{[].concat(v || []).join(', ')}</>;
  if (f.t === 'phone') {
    // 📞 call and 💬 WhatsApp right from the number (WhatsApp wants the full number with country code, digits only)
    const shown = ((r.cc || '') + ' ' + (v || '')).trim();
    const full = `${String(r.cc || '+91').replace(/\D/g, '')}${String(v || '').replace(/\D/g, '').slice(-10)}`;
    return v ? (
      <span className="ph-acts">
        <a className="ph-btn" href={`tel:+${full}`} title={`Call ${shown}`} aria-label={`Call ${shown}`} onClick={(e) => e.stopPropagation()}>📞</a>
        <a className="ph-btn" href={`https://wa.me/${full}`} target="_blank" rel="noopener noreferrer" title={`WhatsApp ${shown}`} aria-label={`WhatsApp ${shown}`} onClick={(e) => e.stopPropagation()}><WaIcon /></a>
        <span>{shown}</span>
        <CopyBtn text={shown} label={`Copy ${shown}`} />
      </span>
    ) : <></>;
  }
  // hidden until clicked; passwords also get a copy button (copies without showing it)
  if (f.mask) return v ? <span className="mask-cp"><MaskCell value={String(v ?? '')} hidden={f.mask === 2 ? '••••••••' : maskLast4(v)} />{f.t === 'password' ? <CopyBtn text={String(v)} label={`Copy ${f.l.toLowerCase()}`} /> : null}</span> : <MaskCell value="" hidden="" />;
  // any link (website fields, links typed into text fields) opens in a new tab and can be copied
  if ((f.t === 'url' || typeof v === 'string') && v && isUrl(String(v))) return <LinkOut url={String(v).trim()} />;
  return <LinkText text={safeText(v)} />;
}

// lists whose rows get a picture found by name when saved without one (not people or documents)
const AUTO_PIC = ['goal', 'word', 'bud', 'todo', 'hab', 'sch', 'schi', 'bag', 'plc', 'sw', 'ven', 'biz', 'crs', 'bk', 'mv', 'dcm', 'mus', 'video', 'pod', 'blog', 'sav'];

// what one row is called, for "+ Add …" and the delete confirmation on lists that don't pass `confirmDelete`
const NOUNS: Record<string, string> = {
  frl: 'client', ht: 'height', wt: 'weight', inc: 'income', debt: 'debt', inv: 'investment', meal: 'meal', dish: 'dish', exer: 'exercise', yoga: 'pose', pod: 'podcast', water: 'drink', wp: 'workout', wl: 'workout', chk: 'checkup', wk: 'job',
  prj: 'project', tl: 'time log', mt: 'meeting', sk: 'skill', todo: 'task', ev: 'event', pw: 'login', shop: 'item', hab: 'habit', mus: 'song', sav: 'savings goal', biz: 'business', crs: 'course', video: 'video', nm: 'person', word: 'word', cdoc: 'document',
  idea: 'idea', bag: 'bag', qt: 'quote', goal: 'goal', fb: 'feature request', bug: 'bug report',
};

// lists that open in the List view until another view is picked
const LIST_FIRST = ['word', 'sch', 'schi', 'todo', 'idea'];
// lists that open as cards (photos / covers / posters) unless you've picked the table
const GALLERY_FIRST = ['goal', 'ven', 'bag', 'pcat', 'biz', 'bk', 'mv', 'dcm', 'pod', 'mus', 'nm', 'plc', 'sw', 'crs', 'video', 'blog'];

/* ---------- Sorting ---------- */

const SORTS: [string, string][] = [
  ['default', 'Default order'],
  ['az', 'Name A → Z'],
  ['za', 'Name Z → A'],
  ['amt-high', 'Amount: high → low'],
  ['amt-low', 'Amount: low → high'],
  ['created-new', 'Newest created'],
  ['created-old', 'Oldest created'],
  ['edited-new', 'Recently edited'],
  ['edited-old', 'Least recently edited'],
];
// rows made before creation stamps existed use their id, which is the time they were added
const createdAt = (r: any) => (r.created ? Date.parse(r.created) : +r.id || 0);
const editedAt = (r: any) => (r.edited ? Date.parse(r.edited) : createdAt(r));
/** When a row was added: its `created` stamp, or its id (rows are numbered by the time they were added); '' when unknown. */
export const createdIso = (r: any) => r.created || (+r.id > 1e12 ? new Date(+r.id).toISOString() : '');
/** Separate creation and edit timestamps under a gallery card. */
export const Stamps = ({ r }: { r: any }) => {
  const c = createdIso(r);
  return c || r.edited ? (
    <small className="mu stamps">
      {c ? <time dateTime={c}>Created: {fmtStamp(c)}</time> : null}
      {r.edited ? <time dateTime={r.edited}>Edited: {fmtStamp(r.edited)}</time> : null}
    </small>
  ) : null;
};

// far quicker than localeCompare, which a long list feels on every draw
export const textOrder = new Intl.Collator();
const nameOrder = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
const baseOrder = new Intl.Collator(undefined, { sensitivity: 'base' });
/** Lists whose one photo is an icon or logo rather than a picture of the thing: no 🖼️ More photos. */
const NO_MORE_PICS = ['pcat', 'bank', 'muscle'];
/** A list longer than PAGE_FROM draws PAGE_ROWS at a time. */
export const PAGE_FROM = 500, PAGE_ROWS = 200;

function sortRows(by: string, a: any, b: any, nameOf: (r: any) => any, amt: (r: any) => number) {
  const name = (r: any) => String(nameOf(r) ?? '');
  switch (by) {
    case 'amt-high': return amt(b) - amt(a);
    case 'amt-low': return amt(a) - amt(b);
    case 'az': return nameOrder.compare(name(a), name(b));
    case 'za': return nameOrder.compare(name(b), name(a));
    case 'created-new': return createdAt(b) - createdAt(a);
    case 'created-old': return createdAt(a) - createdAt(b);
    case 'edited-new': return editedAt(b) - editedAt(a);
    case 'edited-old': return editedAt(a) - editedAt(b);
    default: return 0;
  }
}

/* ---------- Filters ---------- */

// field types that get their own dropdown in the filter bar
/**
 * A table's columns in a chosen order: its fields in sequence, and which extra columns follow each field.
 * Listed items take their place, '*' takes everything not listed, and anything not listed goes last when there's no '*'.
 */
export function orderColumns<F extends { n: string }, X extends { l: string }>(fields: F[], extras: X[], order: string[]) {
  const f = new Map(fields.map((x) => [x.n, x])), x = new Map(extras.map((e) => [e.l, e]));
  const listed = new Set(order);
  const rest = [...fields.filter((a) => !listed.has(a.n)), ...extras.filter((e) => !listed.has(e.l))];
  const seq: (F | X)[] = order.flatMap((o) => (o === '*' ? rest : [f.get(o) ?? x.get(o)].filter(Boolean) as (F | X)[]));
  if (!listed.has('*')) seq.push(...rest);
  const cols: F[] = [], after = new Map<string, X[]>();
  seq.forEach((c) => {
    if ('n' in c) { cols.push(c); return; }
    const last = cols[cols.length - 1]?.n ?? '';
    after.set(last, [...(after.get(last) || []), c]);
  });
  return { cols, after };
}

const PICK_TYPES = ['select', 'ref', 'combo', 'multi', 'tags', 'chips', 'checkbox'];
const SEARCH_SKIP = ['file', 'password', 'checkbox'];
// the row's name field (e.g. an expense name searched from budgets) is left to the search box: names are mostly unique
const pickFields = (fields: Field[]) => {
  const title = fields.find((f) => !f.t || f.t === 'text' || f.t === 'combo');
  // plain text fields too when they ask for a filter (e.g. a login's username)
  return fields.filter((f) => f !== title && (PICK_TYPES.includes(f.t || 'text') || f.ranges || (f.filter && f.t !== 'password')));
};
// the main date of a row (expenses, income, events…), not birthdays and other optional dates
const mainDate = (fields: Field[]) => fields.find((f) => f.t === 'date' && !f.blank);

/** Values a row has for a field; "Diet › Grocery" also counts as "Diet" so picking a main category matches its subs. */
/** A total's heading: the field's name without its explanation or a repeated "Total". */
export const totalLabel = (l: string) => { const t = l.replace(/\s*\(.*\)\s*$/, '').replace(/^total\s+/i, ''); return t[0].toUpperCase() + t.slice(1); };
/** Whether answers hide a question: its hideWhen holds, or it has showWhen conditions and none of them does. */
export function isHiddenBy(f: Pick<Field, 'hideWhen' | 'showWhen'>, holds: (c: [string, string[]]) => boolean) {
  if (f.hideWhen && holds(f.hideWhen)) return true;
  if (!f.showWhen) return false;
  const conds: [string, string[]][] = Array.isArray(f.showWhen[0]) ? (f.showWhen as [string, string[]][]) : [f.showWhen as [string, string[]]];
  return !conds.some(holds);
}
export const UNASSIGNED = 'Unassigned';
const isBlank = (v: any) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
/** Whether a question applies to a row at all: one that only follows certain answers (a weekly item's days) isn't "unassigned" on the others. */
export function fieldApplies(f: Field, r: any) {
  if (f.onlyIf && !f.onlyIf(r)) return false;
  const holds = ([dep, vals]: [string, string[]]) => {
    const got = ([] as any[]).concat(r[dep] ?? []).map(String).filter((x) => x && x !== 'false');
    return vals.includes('*') || vals.includes('on') ? got.length > 0 : got.some((x) => vals.includes(x));
  };
  if (f.hideWhen && holds(f.hideWhen)) return false;
  if (f.showWhen) {
    const conds: [string, string[]][] = Array.isArray(f.showWhen[0]) ? (f.showWhen as [string, string[]][]) : [f.showWhen as [string, string[]]];
    if (!conds.some(holds)) return false;
  }
  return true;
}
/** A blank that's worth saying so: fields you fill in, not tick boxes, files or worked-out values. */
export const isUnassigned = (f: Field, r: any) => !['checkbox', 'file', 'password', 'checklist'].includes(f.t || '') && !f.derive && !f.mask && !f.quiet && fieldApplies(f, r) && isBlank(fieldVal(f, r));

export const valuesOf = (f: Field, r: any, list?: (key: string) => any[]): string[] => {
  const v = fieldVal(f, r, list);
  if (f.t === 'checkbox') return [v ? 'Yes' : 'No'];
  if (isUnassigned(f, r)) return [UNASSIGNED];
  if (v === undefined || v === null || v === '') return [];
  // a number filtered by ranges (e.g. length) counts as the range it falls in
  if (f.ranges) { const r = f.ranges.find(([, lo, hi]) => +v >= lo && +v < hi); return r ? [r[0]] : []; }
  // 'links': each picked item ("ven:12"), without an amount kept after an @
  if (f.t === 'links') return ([] as any[]).concat(v).map((x) => String(x).split('@')[0]);
  if (Array.isArray(v)) return v.map(String);
  const s = String(v);
  return s.includes(' › ') ? [s, s.split(' › ')[0]] : [s];
};

/** A 'ref' value's label: an extra choice's, or the picked row's (blank when it's gone). */
const refLabel = (f: Field, list: (k: string) => any[], v: any): string => {
  const e = refExtras(f, list).find(([x]) => x === String(v));
  if (e) return String(e[1]);
  const x = list(f.ref!).find((y: any) => String(y.id) === String(v));
  return x ? (f.rl ? String(f.rl(x)) : String(x.id)) : '';
};
/** A field's value as plain text / number for a spreadsheet: picked rows by their name, ticks as Yes / No, lists joined. */
const exportCell = (f: Field, r: any, list: (k: string) => any[]): string | number => {
  const v = fieldVal(f, r);
  if (f.t === 'checkbox') return f.yn ? f.yn[v ? 0 : 1] : v ? 'Yes' : 'No';
  if (v === undefined || v === null || v === '') return '';
  if (f.t === 'ref') return ([] as any[]).concat(v).map((x) => refLabel(f, list, x)).filter(Boolean).join(', ');
  if (f.t === 'number') return +v || 0;
  // a checklist (e.g. sub-activities): one per line, ticked ✓ / missed ✕, a sub-item indented
  if (f.t === 'checklist') { const items = checkItems(v), buds = items.some((x) => budIdsOf(x).length) ? linkables(list) : []; return items.map((x) => `${x.s ? '   ↳ ' : ''}${x.d ? '✓' : x.x ? '✕' : '☐'} ${fromBudget(x, buds).t}${+x.m! > 0 ? ` (${fmtMinsShort(+x.m!)})` : ''}`).join('\n'); }
  if (Array.isArray(v)) return v.map(safeText).join(', ');
  return String(v);
};

/** Whether a row's values pass one dropdown: "is" the picked value, or with `not`, anything else. */
export const passesPick = (vals: string[], picked: string, not: boolean, any?: string) => (not ? !vals.includes(picked) : vals.includes(picked) || (!!any && vals.includes(any)));
const NOT = '__not_';
// a category with sub-categories (`split`) filters by each in turn: its sub-category's filter is kept under this key
const SUBK = '__sub';
const filterCount = (flt: Record<string, string>) => Object.entries(flt).filter(([k, v]) => v && !k.startsWith(NOT)).length;

// the filters' Name box: how it matches is kept with the "is not"s, so it isn't counted as a filter of its own
const NAME_HOW = NOT + '__name';
export const NAME_MATCH: [string, string][] = [['', 'contains'], ['start', 'starts with'], ['end', 'ends with'], ['!', 'does not contain'], ['!start', 'does not start with'], ['!end', 'does not end with']];
export function nameMatches(value: string, text: string, how = '') {
  const v = value.toLowerCase(), x = text.trim().toLowerCase(), way = how.replace('!', '');
  const hit = way === 'start' ? v.startsWith(x) : way === 'end' ? v.endsWith(x) : v.includes(x);
  return how.startsWith('!') ? !hit : hit;
}

export function applyFilters(fields: Field[], rows: any[], flt: Record<string, string>, list: (k: string) => any[], done: boolean, nameF?: Field) {
  const q = (flt.__q || '').trim().toLowerCase();
  const nameText = nameF ? (flt.__name || '').trim() : '';
  const d = mainDate(fields);
  return rows.filter((r) => {
    for (const f of pickFields(fields)) {
      if (f.t === 'phone' && flt[f.n]) {
        const query = flt[f.n].replace(/\D/g, '');
        const number = String(fieldVal(f, r) || '');
        const full = number ? `${r[f.cc || 'cc'] || ''}${number}`.replace(/\D/g, '') : '';
        const matches = !!query && full.includes(query);
        if (matches === !!flt[NOT + f.n]) return false;
      } else if (flt[f.n] && !passesPick(valuesOf(f, r, list), flt[f.n], !!flt[NOT + f.n], f.any)) return false;
      if (f.split && flt[f.n + SUBK] && !passesPick(valuesOf(f, r, list), flt[f.n + SUBK], !!flt[NOT + f.n + SUBK])) return false;
    }
    // 🆕 added on / ✏️ edited on (from – to), on lists that offer them
    for (const [key, at] of [['__c', stampDay(createdIso(r))], ['__e', stampDay(r.edited || createdIso(r))]] as const) {
      const from = flt[key + 'f'], to = flt[key + 't'];
      if (!from && !to) continue;
      const inside = !!at && (!from || at >= from) && (!to || at <= to);
      if (inside === !!flt[NOT + key]) return false;
    }
    if (d && (flt.__from || flt.__to)) {
      const at = String(r[d.n] || '');
      const inside = (!flt.__from || at >= flt.__from) && (!flt.__to || at <= flt.__to);
      if (inside === !!flt[NOT + '__date']) return false;
    }
    if (done && flt.__done) if (((flt.__done === 'done') === !!r.done) === !!flt[NOT + '__done']) return false;
    if (nameText && !nameMatches(String(fieldVal(nameF!, r) ?? ''), nameText, flt[NAME_HOW])) return false;
    if (q) {
      const hay = fields
        .filter((f) => !SEARCH_SKIP.includes(f.t || 'text') && !f.mask)
        .map((f) => {
          if (f.t === 'ref') return ([] as any[]).concat(r[f.n] ?? []).map((v) => refLabel(f, list, v)).join(' ');
          if (f.t === 'checklist') return checkItems(r[f.n]).map((x) => x.t).join(' ');
          if (f.t === 'links') return linkedItems(f, r[f.n], list).map((x) => x.name).join(' ');
          return [].concat(fieldVal(f, r) ?? '').join(' ');
        })
        .join(' ')
        .toLowerCase();
      if (hay.includes(q) === !!flt[NOT + '__q']) return false;
    }
    return true;
  });
}

/** Search box, one dropdown per field with choices, a date range and open/done, built from the list's own fields. */
/** The day (this device's) of a created / edited stamp, YYYY-MM-DD. */
const stampDay = (iso: any) => { if (!iso) return ''; const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export function FilterBar({ fields, rows, flt, setFlt, shown, done, total, nameF, stamps }: { fields: Field[]; rows: any[]; flt: Record<string, string>; setFlt: (f: Record<string, string>) => void; shown: number; done: boolean; total?: ReactNode; nameF?: Field; stamps?: boolean }) {
  const { list } = useStore();
  const set = (key: string, v: string) => setFlt({ ...flt, [key]: v });
  const d = mainDate(fields);
  const active = filterCount(flt) > 0;
  const pick = (n: string, v: string) => setFlt({ ...flt, [n]: v });
  // every filter can be turned around: it's there from the start, and does nothing until the filter has a value
  const isNot = (key: string, l: string, yes = 'is', no = 'is not') => (
    <select value={flt[NOT + key] || ''} onChange={(e) => set(NOT + key, e.target.value)} aria-label={`${l}: ${yes} or ${no}`} title={l} className={flt[NOT + key] ? 'set fnot' : 'fnot'}>
      <option value="">{yes}</option>
      <option value="1">{no}</option>
    </select>
  );
  const picks = pickFields(fields)
    .map((f) => {
      // a checkbox always offers both choices, even while every row is ticked (or none is)
      const vals = f.t === 'checkbox' ? ['Yes', 'No']
        : f.ranges ? f.ranges.map(([l]) => l)
        // a dropdown that's always shown also lists a select's own choices, in their order
        : [...new Set([...(f.filter && (f.t === 'select' || f.t === 'multi' || f.t === 'combo') && f.o ? (f.o as string[]) : []), ...rows.flatMap((r) => valuesOf(f, r, list))])];
      const label = (v: string) => {
        if (f.t === 'checkbox') return f.yn ? f.yn[v === 'Yes' ? 0 : 1] : v;
        if (f.vic) { const i = f.vic(list, v); return i ? `${i} ${v}` : v; }
        if (f.t === 'links') return linkedItems(f, v, list)[0]?.name || v;
        if (f.t !== 'ref') return v;
        const extra = refExtras(f, list).find(([e]) => e === v);
        if (extra) return extra[1];
        const x = list(f.ref!).find((y: any) => String(y.id) === v);
        return x ? (f.rl ? f.rl(x) : v) : v;
      };
      let opts = vals.map((v) => [v, label(v)]);
      // a category with sub-categories: its own dropdown lists the main ones, and a second one their subs
      let subs: string[][] | null = null;
      if (f.split) {
        const main = flt[f.n] && !flt[NOT + f.n] ? flt[f.n] : '';
        subs = opts.filter(([v]) => v.includes(' › ') && (!main || v.startsWith(main + ' › '))).map(([v, l]) => [v, main ? (f.vic?.(list, v) ? `${f.vic(list, v)} ` : '') + v.split(' › ').slice(1).join(' › ') : l]);
        opts = opts.filter(([v]) => !v.includes(' › ') || v === flt[f.n]);
      }
      if (f.t !== 'checkbox' && !f.ranges && !(f.filter && (f.t === 'select' || (f.t === 'multi' && f.o)))) opts.sort((a, b) => a[1].localeCompare(b[1]));
      // "Unassigned" always comes last
      opts.sort((a, b) => Number(a[0] === UNASSIGNED) - Number(b[0] === UNASSIGNED));
      subs?.sort((a, b) => a[1].localeCompare(b[1]));
      return { f, opts, subs };
    })
    // a dropdown only helps when rows differ on that field (keep it if it's in use)
    .filter(({ f, opts, subs }) => (f.t === 'phone' && f.filter) || opts.length > 1 || flt[f.n] || f.t === 'checkbox' || (f.filter && opts.length > 0) || (subs?.length ?? 0) > 1 || !!flt[f.n + SUBK]);
  return (
    <div className="ffilters" role="search">
      {nameF ? (
        <div className="fone fsearch fname"><small>{nameF.ic ? nameF.ic + ' ' : ''}{nameF.l}</small><span className={'fpick' + (flt.__name ? ' on' : '')}>
          <select value={flt[NAME_HOW] || ''} onChange={(e) => set(NAME_HOW, e.target.value)} aria-label={`${nameF.l}: how to match`} className={'fnot' + (flt[NAME_HOW] ? ' set' : '')}>
            {NAME_MATCH.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <input type="search" value={flt.__name || ''} onChange={(e) => set('__name', e.target.value)} aria-label={`Filter by ${nameF.l}`} />
        </span></div>
      ) : null}
      {picks.map(({ f, opts, subs }) => (
        <Fragment key={f.n}>
        <div className="fone"><small>{f.ic ? f.ic + ' ' : ''}{f.l}</small><span className={'fpick' + (flt[f.n] ? ' on' : '') + (flt[f.n] && flt[NOT + f.n] ? ' not' : '')}>
          {isNot(f.n, f.l, f.t === 'phone' ? 'contains' : 'is', f.t === 'phone' ? 'does not contain' : 'is not')}
          {f.t === 'phone' ? <input type="search" inputMode="tel" value={flt[f.n] || ''} onChange={(e) => pick(f.n, e.target.value)} aria-label={`Filter by ${f.l}`} placeholder="Search number…" /> : f.n === 'merch' ? <SearchPick
            opts={opts.map(([v, l]) => ({ v, l }))}
            value={flt[f.n] || ''} onPick={(v) => pick(f.n, v)}
            none="All" label={`Filter by ${f.l}`} className={flt[f.n] ? 'set' : undefined}
          /> : (
          <select value={flt[f.n] || ''} onChange={(e) => (f.split ? setFlt({ ...flt, [f.n]: e.target.value, [f.n + SUBK]: '' }) : pick(f.n, e.target.value))} aria-label={`Filter by ${f.l}`} className={flt[f.n] ? 'set' : ''}>
            <option value="">All</option>
            {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          )}
        </span></div>
        {subs && (subs.length || flt[f.n + SUBK]) ? (
          <div className="fone"><small>🗂️ {f.split}</small><span className={'fpick' + (flt[f.n + SUBK] ? ' on' : '') + (flt[f.n + SUBK] && flt[NOT + f.n + SUBK] ? ' not' : '')}>
            {isNot(f.n + SUBK, f.split!)}
            <select value={flt[f.n + SUBK] || ''} onChange={(e) => pick(f.n + SUBK, e.target.value)} aria-label={`Filter by ${f.split}`} className={flt[f.n + SUBK] ? 'set' : ''}>
              <option value="">All</option>
              {subs.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </span></div>
        ) : null}
        </Fragment>
      ))}
      {done ? (
        <div className="fone"><small>☑️ Status</small><span className={'fpick' + (flt.__done ? ' on' : '') + (flt.__done && flt[NOT + '__done'] ? ' not' : '')}>
        {isNot('__done', 'Status')}
        <select value={flt.__done || ''} onChange={(e) => set('__done', e.target.value)} aria-label="Filter by done" className={flt.__done ? 'set' : ''}>
          <option value="">All</option>
          <option value="open">Open</option>
          <option value="done">Done</option>
        </select>
        </span></div>
      ) : null}
      {d ? (
        <div className="fone fwide"><small>{d.ic ? d.ic + ' ' : ''}{d.l}</small><span className={'fpick fdate' + (flt.__from || flt.__to ? ' on' : '') + ((flt.__from || flt.__to) && flt[NOT + '__date'] ? ' not' : '')}>
          {isNot('__date', d.l, 'in', 'not in')}
          <input type="date" value={flt.__from || ''} onChange={(e) => set('__from', e.target.value)} aria-label={`${d.l} from`} title={`${d.l} from`} />
          <span className="mu">to</span>
          <input type="date" value={flt.__to || ''} onChange={(e) => set('__to', e.target.value)} aria-label={`${d.l} to`} title={`${d.l} to`} />
        </span></div>
      ) : null}
      {stamps ? ([['__c', '🆕 Added on'], ['__e', '✏️ Edited on']] as const).map(([key, l]) => (
        <div key={key} className="fone fwide"><small>{l}</small><span className={'fpick fdate' + (flt[key + 'f'] || flt[key + 't'] ? ' on' : '') + ((flt[key + 'f'] || flt[key + 't']) && flt[NOT + key] ? ' not' : '')}>
          {isNot(key, l, 'in', 'not in')}
          <input type="date" value={flt[key + 'f'] || ''} onChange={(e) => set(key + 'f', e.target.value)} aria-label={`${l} from`} title={`${l} from`} />
          <span className="mu">to</span>
          <input type="date" value={flt[key + 't'] || ''} onChange={(e) => set(key + 't', e.target.value)} aria-label={`${l} to`} title={`${l} to`} />
        </span></div>
      )) : null}
      <div className="ffoot">
        <span className="mu fcount">{active ? `Showing ${shown} of ${rows.length}` : `${rows.length} ${t('items')}`}{total ? <> · {total}</> : null}</span>
        <button type="button" className="fclear" onClick={() => setFlt({})} disabled={!active} title="Clear search and all filters">✕ {t('Clear filters')}</button>
      </div>
    </div>
  );
}

/** A list's own view (a tree, a matrix, cards by group…), shown as one more choice next to Table, Gallery and List. */
export type OwnView = { label: string; ic: string; first?: boolean; only?: boolean; render: (rows: any[], act: { edit: (r: any) => void; remove: (r: any) => void; add: (defaults?: Record<string, string>) => void; picked: (r: any) => boolean; toggle: (r: any) => void }) => ReactNode };

/** A status's colour class, e.g. "s-in-progress" (Not started grey, In progress yellow, Completed green: see globals.css). */
export const statusCls = (v: any) => 's-' + String(v || 'Not started').toLowerCase().replace(/\s+/g, '-');

export function KanbanView({ rows, statuses, name, status = (r) => r.status || 'Not started', setStatus, renderCard, act, noStatus = 'Not set', addDefaults }: {
  rows: any[];
  statuses: string[];
  name: (r: any) => string;
  status?: (r: any) => string;
  setStatus: (r: any, status: string) => void;
  renderCard?: (r: any) => ReactNode;
  act: { edit: (r: any) => void; remove: (r: any) => void; add: (defaults?: Record<string, string>) => void };
  noStatus?: string;
  addDefaults?: Record<string, string>;
}) {
  const columns = [...statuses, ...(rows.some((r) => !statuses.includes(status(r))) ? [noStatus] : [])];
  const [dragId, setDragId] = useState<number | string | null>(null);
  const [overColumn, setOverColumn] = useState<string | null>(null);
  return (
    <div className="kanban">
      {columns.map((column) => (
        <section
          className={'kanban-col' + (overColumn === column ? ' kanban-dragover' : '')}
          key={column}
          onDragOver={(e) => { if (dragId !== null) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setOverColumn(column); } }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOverColumn(null); }}
          onDrop={(e) => {
            e.preventDefault();
            const id = dragId ?? e.dataTransfer.getData('text/plain');
            const row = rows.find((r) => String(r.id) === String(id));
            if (row) setStatus(row, column === noStatus ? '' : column);
            setDragId(null);
            setOverColumn(null);
          }}
        >
          <div className={'kanban-head ' + statusCls(column)}>
            <h3>{column}</h3>
            <span>{rows.filter((r) => (column === noStatus ? !statuses.includes(status(r)) : status(r) === column)).length}</span>
          </div>
          <button type="button" className="kanban-add" onClick={() => act.add({ ...addDefaults, status: column === noStatus ? '' : column })}>＋ Add</button>
          <div className="kanban-cards">
            {rows.filter((r) => column === noStatus ? !statuses.includes(status(r)) : status(r) === column).map((r) => (
              <article
                className={'card kanban-card' + (String(dragId) === String(r.id) ? ' dragging' : '')}
                key={r.id}
                draggable
                onDragStart={(e) => {
                  setDragId(r.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(r.id));
                }}
                onDragEnd={() => { setDragId(null); setOverColumn(null); }}
              >
                {renderCard ? renderCard(r) : <b>{name(r)}</b>}
                <div className="kanban-actions">
                  <select aria-label={`Status for ${name(r)}`} value={status(r)} onChange={(e) => setStatus(r, e.target.value)}>
                    {!statuses.includes(status(r)) ? <option value={status(r)}>{status(r)}</option> : null}
                    {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <button type="button" className="x" title="Edit" onClick={() => act.edit(r)}>✏️</button>
                  <button type="button" className="x" title="Delete" onClick={() => act.remove(r)}>✕</button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function Crud({
  k,
  empty = 'Nothing here yet.',
  defaults,
  beforeToggle,
  onAdded,
  onChange,
  editable,
  prepEdit,
  confirmDelete,
  card,
  hideSorts,
  addLabel,
  noAdd,
  duplicable,
  dupReset,
  dupSameName,
  photoInTitle,
  freeze,
  controller,
  sortFields,
  hideCols,
  dayBreak,
  formHide,
  onEdited,
  onDeleted,
  onOpen,
  note,
  onFormReset,
  filter,
  extra,
  fieldTotals,
  lineDone,
  line,
  ownView,
  doneTick,
  titleSuffix,
  notesUnderName = false,
  titlePrefix,
  stampFilters,
  picOf,
  editInName,
  exportable,
  nowLine,
  timeMarks,
  timeOrder,
  reorderable,
  subRows,
  parentField,
  inheritFromParent,
  childLabel,
  childIcon,
  tableHide,
  tableHideExtras,
  tableOrder,
  totalTiles,
  bulk,
  rowAct,
  fieldPatch,
  asOf,
  additionalRows = [],
}: {
  k: string;
  /** Linked rows included in filters, sorting and exports; edited at their source. */
  additionalRows?: any[];
  empty?: string;
  defaults?: Record<string, string | string[]>; // lists for chips fields, e.g. a contact's languages
  /** called with the row and its new done state, may return extra fields to store */
  beforeToggle?: (row: any, done: boolean) => any;
  onAdded?: (row: any) => void;
  /** called when any field in the add form changes */
  onChange?: (form: HTMLFormElement, name: string) => void;
  /** rows get an edit button; saving an edit stamps the row with `edited` */
  editable?: boolean;
  /** adjust a row before it is loaded into the edit form */
  prepEdit?: (row: any) => any;
  /** ask "Are you sure?" before deleting; the text names the kind of item, e.g. "expense" */
  confirmDelete?: string;
  /** show rows as cards (built by this function) instead of a table */
  card?: (row: any) => ReactNode;
  hideSorts?: string[]; // sort options this list leaves out, e.g. ['za']
  addLabel?: string; // text of the add button and pop-up title, instead of "Add <noun>"
  noAdd?: boolean; // no ＋ Add button (e.g. a list of finished items under the main one)
  duplicable?: boolean; // a ⧉ button that copies a row and opens the copy for editing
  dupReset?: Record<string, any>; // what a copy starts afresh with rather than taking from the original (its history, its links)
  dupSameName?: boolean; // a copy keeps the name as it is, without " (copy)" (e.g. an expense bought again)
  photoInTitle?: boolean; // table: the photo as a thumbnail left of the name, not its own column
  freeze?: boolean; // table: the tick box and name columns stay put while scrolling sideways (like frozen columns in a spreadsheet)
  formHide?: string[]; // fields this view doesn't ask in its form (kept, with their default or current value)
  hideCols?: string[]; // fields this view leaves off its table and cards (e.g. weekly days on a daily tab)
  dayBreak?: string; // a line between rows whose value of this field (e.g. the date) differs: each day apart
  sortFields?: string[]; // extra "By <field>" sort options, e.g. ['pay', 'type']
  /** hands the page this list's edit / delete actions, so its own views (e.g. the habit tracker) can use them */
  controller?: (api: { edit: (row: any) => void; remove: (row: any) => void; add: (defaults?: Record<string, string>) => void; duplicate: (row: any) => void }) => void; // duplicate: the ⧉ Duplicate? pop-up for that row
  /** called after an edit is saved, with the row before and after */
  onEdited?: (before: any, after: any) => void;
  onDeleted?: (row: any) => void;
  onOpen?: (row: any) => void; // clicking a card (not its buttons) opens the row, e.g. a contact's ledger
  /** shown just above the form fields */
  note?: ReactNode;
  /** called whenever the form goes back to a blank "add" form (after add, save or cancel) */
  onFormReset?: () => void;
  /** only list rows that pass this test */
  filter?: (row: any) => boolean;
  /** totals shown beneath selected field headers in the table view */
  fieldTotals?: Record<string, (rows: any[]) => ReactNode>;
  /** computed columns shown after the fields (table and gallery), e.g. a linked budget */
  /** adds a one-line-per-row "List" view; rows where `get` is true are struck through (e.g. a Completed task) */
  /** an Export menu: Excel, CSV and Google Sheets, with this sheet name */
  exportable?: string;
  /** a time field (e.g. 'from'): a "Now" line between the rows before and after the current time, while sorted by time */
  nowLine?: string;
  /** Time ordering anchored at the start of a schedule day, across midnight. */
  timeOrder?: { field: string; start: string };
  /** more lines like Now, between the rows at their times (e.g. 🌅 Sunrise, 🌇 Sunset): `field` is the rows' time field */
  timeMarks?: { field: string; marks: { key: string; at: string; label: string; cls?: string }[] };
  /** rows can be dragged into your own order (saved as `ord`), used while sorted by Default order */
  reorderable?: boolean;
  subRows?: (row: any) => ReactNode; // shown under a row: indented in the list and table views, inside its card in Cards (a gallery's own card shows its own)
  /** a field holding the id of another row of this list: rows show indented under that parent (sub-tasks, sub-habits) */
  parentField?: string;
  /** fields copied from the parent when the row's sub-item button is used */
  inheritFromParent?: string[];
  /** what a child is called on the add button, e.g. "sub-task" */
  childLabel?: string;
  childIcon?: string; // the add-a-child button shows this instead of ↳＋ (e.g. 🎨 for a budget variation), and the Duplicate pop-up offers it too
  /** more actions for the ticked rows, shown in the selection bar (e.g. contacts' bulk edit); `clear` unticks them */
  bulk?: (rows: any[], clear: () => void) => ReactNode;
  /** one more button beside a row's ✏️ and ✕ */
  rowAct?: (r: any) => ReactNode;
  fieldPatch?: Record<string, Partial<Field>>;
  /** shows rows as they were on a past day (e.g. a schedule's ⏪ Yesterday): `view` gives a row's look that day, and ticks changed in the list go to `save`, not the row; edit and duplicate use the row as it is now */
  asOf?: { view: (r: any) => any; save: (r: any, changes: Record<string, any>) => void };
  /** columns left out of the table view only (still in the form, filters, list and gallery) */
  tableHide?: string[];
  tableHideExtras?: string[];
  totalTiles?: (rows: any[]) => [string, ReactNode][]; // the totals above cards and lists, instead of one per field
  tableOrder?: string[]; // the table's columns in order: field names and extra columns' labels; '*' is where any others go
  lineDone?: { get: (row: any) => boolean }; // rows struck through in the List view (default: ticked rows of lists with a done box)
  line?: (row: any) => ReactNode; // the List view's line for a row, in place of its name and details (its checklist and notes still follow)
  /** a 4th view of the list's own (e.g. Quotes' quote cards), next to Table / Gallery / List; `first` opens it by default */
  /** a "completed" tick of the list's own (e.g. a task's status), in place of the List view's select box and as the table's first column */
  /** table: the ✏️ edit button sits beside the name (shown on hover) instead of in the last column */
  editInName?: boolean;
  /** shown right after a row's name (List, Table, Gallery), e.g. a word's Sanskrit and Hindi */
  titleSuffix?: (row: any) => ReactNode;
  /** Show notes beneath the name in table, list and gallery views. */
  notesUnderName?: boolean;
  /** shown right before a row's name (List, Table, Gallery), e.g. a bag's emoji */
  titlePrefix?: (row: any) => ReactNode;
  /** the filters also offer 🆕 Added on and ✏️ Edited on, each a from – to date range */
  stampFilters?: boolean;
  picOf?: (row: any) => any; // for a list without a photo of its own: a picture to show by each row's name (e.g. an expense's budget item's photo)
  doneTick?: { get: (row: any) => boolean; set: (row: any, done: boolean) => void; missed?: (row: any) => boolean; setMissed?: (row: any, missed: boolean) => void };
  ownView?: OwnView | OwnView[];
  extra?: { l: string; ic?: string; cell: (row: any) => ReactNode; total?: (rows: any[]) => ReactNode; after?: string }[]; // after: show right after this field instead of at the end // total: shown under the table heading, over the rows on screen
}) {
  const { S, add, del, patch, list, readOnly } = useStore();
  const linkedIds = new Set(additionalRows.map((r: any) => r.id));
  const isLinked = (r: any) => linkedIds.has(r.id);
  if (readOnly) { editable = false; noAdd = true; duplicable = false; bulk = undefined; reorderable = false; doneTick = undefined; rowAct = undefined; }
  const [err, setErr] = useState<ReactNode>('');
  const [edit, setEdit] = useState<any>(null);
  const collectionBase = C[k];
  // fieldPatch: this page's own take on a field (e.g. Weaknesses: the Word box called Weakness, room for a paragraph)
  const c = collectionBase ? { ...collectionBase, f: collectionBase.f.filter((f) => !f.profileWhen || f.profileWhen(S.prof)).map((f) => (fieldPatch?.[f.n] ? { ...f, ...fieldPatch[f.n] } : f)) } : collectionBase;
  const [pendingDel, setPendingDel] = useState<any>(null);
  // ⧉ asks first, like delete
  const [pendingDup, setPendingDup] = useState<any>(null);
  const [formN, setFormN] = useState(0);
  // new entries are added in a pop-up opened by the "+ Add" button, like edits
  const [adding, setAdding] = useState(false);
  // opening (or leaving without saving) the add / edit pop-up changes nothing in the list, so the rows already drawn
  // are reused instead of drawn again: a long list (budget, words…) made ＋ Add slow to open
  const formOnly = useRef(false);
  const listSnap = useRef<ReactNode>(null);
  useLayoutEffect(() => { formOnly.current = false; });
  const openAdd = (defs?: Record<string, any> | null) => { formOnly.current = true; setErr(''); setAddDefs(defs || null); setAdding(true); };
  const closeEdit = () => { setEdit(null); setAdding(false); setAddDefs(null); setErr(''); setAskExit(false); onFormReset?.(); };
  // extra starting values for the add form, e.g. the parent when adding a sub-task
  const [addDefs, setAddDefs] = useState<Record<string, any> | null>(null);
  // leaving the add / edit pop-up without saving (Cancel, Escape, clicking outside) always asks first
  const [askExit, setAskExit] = useState(false);
  const requestClose = () => { formOnly.current = true; setAskExit(true); };
  const noun = confirmDelete || NOUNS[k] || 'entry';
  useEffect(() => {
    if (!pendingDel && !pendingDup && !edit && !adding) return;
    // Escape acts on the top-most pop-up: the exit question, then the delete / duplicate confirmation, then the edit pop-up
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      formOnly.current = true;
      if (askExit) setAskExit(false);
      else if (pendingDel) setPendingDel(null);
      else if (pendingDup) setPendingDup(null);
      else requestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  // reloading or closing the tab also asks, and the phone's Back button asks instead of leaving
  const formOpen = !!(edit || adding);
  useEffect(() => {
    if (!formOpen) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    if (!history.state?.lmForm) history.pushState({ ...history.state, lmForm: 1 }, '');
    const back = () => {
      if (Date.now() < ignorePopUntil) return;
      history.pushState({ ...history.state, lmForm: 1 }, '');
      setAskExit(true);
    };
    window.addEventListener('popstate', back);
    return () => {
      window.removeEventListener('beforeunload', warn);
      window.removeEventListener('popstate', back);
      // drop the history entry added for Back (its popstate isn't a Back press)
      if (history.state?.lmForm) { ignorePopUntil = Date.now() + 500; history.back(); }
    };
  }, [formOpen]);
  const remove = (r: any) => {
    if (isLinked(r)) return;
    if (edit?.id === r.id) setEdit(null);
    // a deleted row's children move up to its own parent (or the top level)
    if (parentField) list(k).filter((x: any) => String(x[parentField] ?? '') === String(r.id)).forEach((x: any) => patch(k, x.id, { [parentField]: r[parentField] || '' }));
    c.f.forEach((f) => f.t === 'file' && r[f.n] && !r[f.n].url && attDB.remove(r[f.n].id).catch(() => {}));
    ([].concat(r.pics || []) as any[]).forEach((a) => { if (!a.url) attDB.remove(a.id).catch(() => {}); });
    del(k, r.id);
    onDeleted?.(r);
  };
  // the field that names a row in titles and confirmations; never a masked one (card / ID numbers must stay hidden)
  const nameF = (c.name && c.f.find((f) => f.n === c.name)) || c.f.find((f) => (!f.t || f.t === 'text' || f.t === 'combo') && !f.mask && f.n !== 'notes') || c.f.find((f) => f.t === 'select');
  const nameOf = (r: any) => safeText(nameF ? r[nameF.n] : undefined);
  // saved without a photo: a picture is looked up by its name (Wikipedia, then Openverse) and linked in, in the background
  const autoPic = (r: any) => {
    const pf = c.f.find((f) => f.t === 'file' && f.img);
    const name = String(nameOf(r) || '').trim();
    if (!AUTO_PIC.includes(k) || !pf || r[pf.n] || !name) return;
    // the category's last part (e.g. "Personal care › Grooming" → Grooming) narrows a photo search
    // …or, for a word, the first few words of its meaning ("Funding" + "money provided for a purpose")
    const hint = String(r.cat || r.vcat || r.ptype || r.btype || '').split('›').pop()!.trim()
      || String(r.meaning || '').split('\n')[0].replace(/[^\p{L}\p{N} ]+/gu, ' ').split(/\s+/).filter((w) => w.length > 2).slice(0, 4).join(' ');
    import('@/lib/autoimage').then(({ findImage }) => findImage(name, hint, k === 'word')).then((url) => {
      if (url) patch(k, r.id, { [pf.n]: { id: `${k}-${r.id}-${pf.n}`, name: `${name} (auto)`, type: 'link', url, auto: true } });
    }).catch(() => {});
  };
  const quoted = (r: any) => (nameOf(r) ? `“${nameOf(r)}”` : `this ${noun}`);
  // extra columns that go right after a field (`after`), or at the end (undefined); one whose field is hidden goes at the end
  // fields in the order they're shown: those marked `last` (e.g. a budget's "Make it a habit also?") go after the rest
  const showF = [...c.f.filter((f) => !f.last), ...c.f.filter((f) => f.last).sort((a, b) => (typeof a.last === 'number' ? a.last : 99) - (typeof b.last === 'number' ? b.last : 99))];
  const shownCols = new Set(c.f.filter((f) => !f.noShow && !f.noCol && !hideCols?.includes(f.n)).map((f) => f.n));
  const extrasAfter = (n: string | undefined) => (extra || []).filter((x) => (n === undefined ? !x.after || !shownCols.has(x.after) : x.after === n));
  const extraTh = (x: NonNullable<typeof extra>[number]) => <th key={x.l}>{x.l}{x.total ? <div className="thtot">{x.total(rows)}</div> : null}</th>;
  /** A copy of a row (with its own copies of any stored photos / files), opened straight away for editing. */
  const duplicate = async (r: any) => {
    const id = Date.now();
    const copy: any = { ...r, ...dupReset, id, created: new Date().toISOString() };
    delete copy.edited;
    if (!dupSameName && nameF && typeof r[nameF.n] === 'string' && r[nameF.n]) copy[nameF.n] = `${r[nameF.n]} (copy)`;
    for (const f of c.f) {
      const a = r[f.n];
      if (dupReset && f.n in dupReset) continue; // started afresh (e.g. an expense's receipt)
      if (f.t !== 'file' || !a || a.url) continue;
      const stored = await attDB.get(a.id).catch(() => null);
      if (!stored) { copy[f.n] = null; continue; }
      const nid = `${k}-${id}-${f.n}`;
      await attDB.put({ ...stored, id: nid });
      copy[f.n] = { ...a, id: nid };
    }
    if (r.pics?.length) {
      copy.pics = (await Promise.all(r.pics.map(async (a: any, i: number) => {
        if (a.url) return a;
        const stored = await attDB.get(a.id).catch(() => null);
        if (!stored) return null;
        const nid = `${k}-${id}-pic-${Date.now()}-${i}`;
        await attDB.put({ ...stored, id: nid });
        return { ...a, id: nid };
      }))).filter(Boolean);
    }
    add(k, copy);
    onAdded?.(copy);
    startEdit(copy);
    // the copy is a new row, so the list is drawn again (not reused) as its edit pop-up opens
    formOnly.current = false;
  };
  const startEdit = (r: any) => {
    if (isLinked(r)) return;
    r = nowRow(r);
    setErr('');
    formOnly.current = true;
    setEdit(prepEdit ? prepEdit(r) : r);
  };
  // delete asks first, through the list's own confirmation
  controller?.({ edit: startEdit, remove: (r: any) => setPendingDel(r), add: (defs?: Record<string, string>) => openAdd(defs), duplicate: (r: any) => setPendingDup(nowRow(r)) });
  // 🗂️ All · 👤 Personal · 💼 Work (the switch at the top) leaves out the other side's rows
  const scope = useScope();
  const bothSides = [...list(k), ...additionalRows].filter(filter || (() => true));
  const base = bothSides.filter((r: any) => inScope(c, r, scope)).map((r: any) => (asOf ? asOf.view(r) : r));
  // how many rows the switch is hiding (e.g. 3 words in 💼 Work, 61,000 more in 👤 Personal), so a short list isn't a mystery
  const otherSide = scope === 'all' || scopeLocked() ? 0 : bothSides.length - base.length;
  const nowRow = (r: any) => (asOf ? list(k).find((x: any) => x.id === r.id) || r : r);
  // table or gallery, remembered per list in this browser; lists with their own cards start as a gallery
  const viewKey = `lifemgr-view-${k}`;
  // `only`: this list is always shown its own way, whatever view was last picked
  // own views are 'own', 'own1', 'own2'… in the order given
  // 🗂️ Group by (every list): its rows as a card per value of any field that groups (a dropdown, chips, tags, a link, a tick box)
  const groupable = c.f.filter(groupsBy);
  const owns: OwnView[] = [...([] as OwnView[]).concat(ownView || []), ...(groupable.length ? [{ label: 'Group by', ic: '🗂️', render: (rows: any[], act: any) => <GroupByView k={k} fields={groupable} rows={rows} onOpen={act.edit} nameOf={(r) => nameOf(r) || '—'} photoF={c.f.find((f) => f.t === 'file' && f.img)} readOnly={!editable} /> } as OwnView] : [])];
  const ownKey = (i: number) => (i ? `own${i}` : 'own');
  const firstOwn = owns.findIndex((o) => o.first || o.only);
  const [savedView, setViewState] = useState<string>(firstOwn >= 0 ? ownKey(firstOwn) : LIST_FIRST.includes(k) ? 'list' : card || GALLERY_FIRST.includes(k) ? 'gallery' : 'table');
  useEffect(() => {
    try { const v = localStorage.getItem(viewKey); if (v === 'table' || v === 'gallery' || v === 'list' || owns.some((_, i) => ownKey(i) === v)) setViewState(v); } catch {}
  }, [viewKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const onlyOwn = owns.findIndex((o) => o.only);
  const view = onlyOwn >= 0 ? ownKey(onlyOwn) : savedView;
  const shownOwn = owns.find((_, i) => ownKey(i) === view);
  const setView = (v: string) => {
    setViewState(v);
    try { localStorage.setItem(viewKey, v); } catch {}
  };
  // lists with an amount (expenses, income, budgets…) can sort by it, and total it over the rows on screen, filters included
  const moneyF = c.f.find((f) => f.mul) || c.f.find((f) => f.m && f.t === 'number');
  // total = qty × price per piece (a blank qty counts as 1); with a price entered the total is worked out and locked,
  // without one it is typed in as before
  const autoCalc = (form: HTMLFormElement, name?: string) => {
    const el = form.elements as any;
    c.f.filter((f) => f.mul && (!name || f.mul.includes(name) || !!f.mulAvg?.includes(name))).forEach((f) => {
      const [q, p0, p1] = f.mul!.map((n) => (n ? el[n]?.value ?? '' : ''));
      const t = el[f.n];
      if (!t) return;
      // no price: the average of `mulAvg`'s two (e.g. a budget's minimum and ideal), or whichever is set
      const avg = f.mulAvg ? f.mulAvg.map((n) => +(el[n]?.value ?? '') || 0).filter(Boolean) : [];
      const pAvg = avg.length ? String(Math.round((avg.reduce((a, b) => a + b, 0) / avg.length) * 100) / 100) : '';
      const pn = p0 !== '' ? f.mul![1] : f.mul![2] && p1 ? f.mul![2] : f.mulAvg && pAvg ? f.mulAvg.join('+') : f.mul![2], p = p0 !== '' ? p0 : p1 || pAvg;
      const locked = p !== '';
      if (locked) t.value = String(Math.round((q === '' ? 1 : +q) * +p * 100) / 100);
      else if (f.hide) t.value = '';
      t.readOnly = locked;
      t.classList.toggle('calc', locked);
      t.title = locked ? `Worked out from Qty × ${pn?.includes('+') ? `the average of ${pn.split('+').map((n) => c.f.find((x) => x.n === n)?.l).join(' and ')}` : c.f.find((x) => x.n === pn)?.l}. Clear the price to type the total yourself.` : '';
    });
  };
  // a linked row ('ref' with `pull`): picking it copies its times etc. in (`fill`), and shows its `lock` fields as fixed
  const applyPull = (form: HTMLFormElement, name?: string) => {
    const el = form.elements as any;
    c.f.filter((f) => f.pull).forEach((f) => {
      const src = list(f.ref!).find((r: any) => String(r.id) === el[f.n]?.value);
      // a searchable picker keeps its value in a hidden box, which is told about the change like typing would
      if (src && name === f.n) f.pull!.fill.forEach((n) => { const x = el[n]; if (!x || src[n] == null) return; if (x instanceof HTMLInputElement) setFieldValue(x, String(src[n])); else x.value = src[n]; });
      f.pull!.lock.forEach((n) => {
        const wrap = form.querySelector(`[data-f="${n}"]`) as HTMLElement | null;
        if (!wrap) return;
        wrap.classList.toggle('pulled', !!src);
        // hide: while linked, the locked fields aren't shown at all (e.g. a budget variation shows only its photo and colour); a
        // hidden box mustn't stop the form for being empty
        if (f.pull!.hide) {
          wrap.classList.toggle('pull-hidden', !!src);
          wrap.querySelectorAll('[required], [data-req]').forEach((x) => { const i = x as HTMLInputElement; if (src) { if (i.required) { i.dataset.req = '1'; i.required = false; } } else if (i.dataset.req) { i.required = true; delete i.dataset.req; } });
        }
        wrap.title = src ? `Comes from “${f.rl ? f.rl(src) : src.id}” — change it there, or unlink to set it here` : '';
        if (src && el[n] instanceof HTMLSelectElement) el[n].value = src[n] ?? '';
        // a locked text box shows the linked row's value and can't be typed in
        if (el[n] instanceof HTMLInputElement && el[n].type !== 'file') {
          if (src) el[n].value = src[n] ?? '';
          el[n].readOnly = !!src;
        }
      });
    });
  };
  // fields that only apply for some values of another field (e.g. "Starts on" isn't needed for a daily repeat)
  const applyHideWhen = (form: HTMLFormElement) => {
    c.f.filter((f) => f.labelWhen).forEach((f) => {
      const [dep, vals, text] = f.labelWhen!;
      const on = vals.includes(String((form.elements as any).namedItem(dep)?.value ?? ''));
      const span = form.querySelector(`[data-f="${f.n}"] .field-label`);
      span?.childNodes.forEach((n) => { if (n.nodeType === 3 && (n.nodeValue === f.l || n.nodeValue === text)) n.nodeValue = on ? text : f.l; });
    });
    c.f.filter((f) => f.hideWhen || f.showWhen || f.notIfOther).forEach((f) => {
      const wrap = form.querySelector(`[data-f="${f.n}"]`) as HTMLElement | null;
      const matches = ([dep, vals]: [string, string[]]) => {
        const el = (form.elements as any).namedItem(dep) as any;
        // a tick box counts as 'on' when ticked and '' when not; a group of tick boxes (e.g. platforms) as the ticked ones
        const group = el && typeof el.length === 'number' && !(el instanceof HTMLSelectElement) ? Array.from(el as ArrayLike<HTMLInputElement>) : null;
        const picked = group ? group.filter((x) => x.type === 'hidden' || x.checked).map((x) => x.value) : el?.type === 'checkbox' && el.value !== 'on' ? (el.checked ? [el.value] : []) : null;
        const v = el?.type === 'checkbox' && !picked ? (el.checked ? 'on' : '') : el?.value ?? '';
        return picked ? (vals.includes('*') ? picked.length > 0 : picked.some((x) => vals.includes(x))) : vals.includes('*') ? Boolean(v) : vals.includes(v);
      };
      const answer = (n: string) => String((form.elements as any).namedItem(n)?.value ?? '').trim().toLowerCase();
      const other = !!f.notIfOther && !!answer(f.notIfOther[0]) && answer(f.notIfOther[0]) !== answer(f.notIfOther[1]) && !(form.elements as any).namedItem(f.n)?.checked;
      const hide = other || isHiddenBy(f, matches);
      if (!wrap) return;
      wrap.hidden = hide;
      if (hide) wrap.querySelectorAll('input, select, textarea').forEach((x: any) => { if (x.type !== 'checkbox' && x.value) { x.value = ''; if (x.type === 'hidden') x.dispatchEvent(new Event('input')); } });
    });
  };
  const sorts = [
    ...SORTS.filter(([v]) => (moneyF || !v.startsWith('amt-')) && !hideSorts?.includes(v)),
    // "By <field>" sorts this list asks for, e.g. payment method or type (A → Z, blanks last)
    ...(sortFields || []).map((n) => { const f = c.f.find((x) => x.n === n); return [`f:${n}`, `By ${(f?.l || n).toLowerCase()}`] as [string, string]; }),
  ];
  // sort order, remembered per list like the view
  const sortKey = `lifemgr-sort-${k}`;
  const [sortBy, setSortState] = useState('default');
  useEffect(() => {
    try { const v = localStorage.getItem(sortKey); if (v && sorts.some(([s]) => s === v)) setSortState(v); } catch {}
  }, [sortKey]);
  const setSort = (v: string) => {
    setSortState(v);
    try { localStorage.setItem(sortKey, v); } catch {}
  };
  const titleF = nameF || c.f[0];
  const photoF = c.f.find((f) => f.t === 'file' && f.img);
  const hasPics = !!photoF && !NO_MORE_PICS.includes(k);
  // the table's columns: in the form's order with extras beside their field, or the order this view asks for
  const tblBase = showF.filter((f) => !f.noShow && !f.noCol && !hideCols?.includes(f.n) && !tableHide?.includes(f.n) && !(notesUnderName && f.n === 'notes') && !(photoInTitle && f === photoF));
  const tblOrdered = tableOrder ? orderColumns(tblBase, (extra || []).filter((column) => !tableHideExtras?.includes(column.l)), tableOrder) : null;
  const tblF = tblOrdered ? tblOrdered.cols : tblBase;
  const tblAfter = (n: string | undefined) => (tblOrdered ? (n === undefined ? [] : tblOrdered.after.get(n) || []) : extrasAfter(n).filter((column) => !tableHideExtras?.includes(column.l)));
  /** A yes-no switch or inline status changed from the list counts as an edit, so the list's onEdited hook (e.g. syncing linked rows) runs. */
  const flip = (r: any, f: Field, v: any) => {
    if (isLinked(r)) return;
    if (asOf) return asOf.save(r, { [f.n]: v });
    const after = { ...r, [f.n]: v, edited: new Date().toISOString() };
    patch(k, r.id, after);
    onEdited?.(r, after);
  };
  const nameNote = (r: any) => notesUnderName && String(r.notes || '').trim() ? <RichText text={r.notes} className="expense-name-note" /> : null;
  /** Gallery card for lists without their own: photo, title, then every filled-in field. */
  const autoCard = (r: any) => {
    // the name is already the cover: it isn't written again underneath
    const nameIsCover = !!photoF?.coverText && !photoF.bare && !r[photoF.n];
    const suffix = titleSuffix?.(r);
    return (
    <>
      {!photoF && picOf?.(r) ? <AttImg att={picOf(r)} alt={String(nameOf(r) ?? '')} className="cph fit" /> : null}
      {photoF ? (r[photoF.n] ? <AttImg att={r[photoF.n]} alt={String(nameOf(r) ?? '')} className="cph" /> : photoF.bare ? null : photoF.coverText ? <div className={'cph cph-text' + (String(nameOf(r) ?? '').length > 40 ? ' long' : String(nameOf(r) ?? '').length > 18 ? ' mid' : '')} title={String(nameOf(r) ?? '')}><span>{nameOf(r)}</span></div> : photoF.avatar ? <Avatar r={r} className="cph" /> : <div className="cph">{photoF.fallbackIc?.(list, r) || photoF.ic || '🖼️'}</div>) : null}
      {nameIsCover && !c.done && !suffix ? null : <h4 style={{ paddingRight: 56 }}>
        {c.done ? (
          <input
            type="checkbox"
            style={{ width: 'auto', marginRight: 6, verticalAlign: 'middle' }}
            checked={!!r.done}
            aria-label="Done"
            onChange={(e) => patch(k, r.id, { done: e.target.checked, ...(beforeToggle?.(r, e.target.checked) || {}) })}
          />
        ) : null}
        {nameIsCover ? null : <>{titlePrefix?.(r) ?? (titleF?.ic ? titleF.ic + ' ' : '')}{titleF?.mask ? <Cell f={titleF} r={r} /> : nameOf(r) || '—'}</>}{suffix}
      </h4>}
      {nameNote(r)}
      <dl className="kv">
        {showF
          .filter((f) => f !== titleF && f !== photoF && f.n !== 'notes' && !f.noShow && !f.mini && !hideCols?.includes(f.n) && (!f.onlyIf || f.onlyIf(r)) && (f.yn || f.inline || fieldVal(f, r) !== undefined) && fieldVal(f, r) !== null && fieldVal(f, r) !== '' && !(Array.isArray(fieldVal(f, r)) && !fieldVal(f, r).length))
          .map((f) => (
            <Fragment key={f.n}>
              <div><dt>{f.ic} {f.l}</dt><dd><Cell f={f} r={r} onSet={isLinked(r) ? undefined : (v) => flip(r, f, v)} /></dd></div>
              {extrasAfter(f.n).map((x) => { const v = x.cell(r); return v ? <div key={x.l}><dt>{x.ic} {x.l}</dt><dd>{v}</dd></div> : null; })}
            </Fragment>
          ))}
        {extrasAfter(undefined).map((x) => { const v = x.cell(r); return v ? <div key={x.l}><dt>{x.ic} {x.l}</dt><dd>{v}</dd></div> : null; })}
      </dl>
      {c.f.some((f) => f.mini) ? <div className="minis">{c.f.filter((f) => f.mini).map((f) => <Cell key={f.n} f={f} r={r} onSet={isLinked(r) ? undefined : (v) => flip(r, f, v)} />)}</div> : null}
      {!notesUnderName && r.notes ? <p style={{ margin: 0, fontSize: 13 }}><RichText text={r.notes} /></p> : null}
    </>
    );
  };
  const [flt, setFlt] = useState<Record<string, string>>({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  // another page asked to add to this list: open the add form with its values
  useEffect(() => {
    const take = () => { if (pendingAdd?.k !== k) return; openAdd(pendingAdd.defaults); pendingAdd = null; };
    take();
    window.addEventListener('lm-add', take);
    return () => window.removeEventListener('lm-add', take);
  }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  // the sidebar search opened an item of this list: show it by searching for its name
  useEffect(() => {
    const take = () => { if (pendingFind?.k !== k) return; setFiltersOpen(true); setFlt({ __q: pendingFind.text }); pendingFind = null; };
    take();
    window.addEventListener('lm-find', take);
    return () => window.removeEventListener('lm-find', take);
  }, [k]);
  const cmpRows = (a: any, b: any) => {
    if (timeOrder && (sortBy === 'default' || sortBy === `f:${timeOrder.field}`)) {
      const x = scheduleDayMinute(a[timeOrder.field], timeOrder.start), y = scheduleDayMinute(b[timeOrder.field], timeOrder.start);
      return (x === y ? 0 : x < y ? -1 : 1) || b.id - a.id;
    }
    if (sortBy.startsWith('f:')) {
      const n = sortBy.slice(2), f = c.f.find((z) => z.n === n);
      // a picked row (e.g. a contact) sorts by its name, not its id
      const val = (r: any) => {
        if (f?.ranked) { const i = (f.o || []).indexOf(r[n]); return i < 0 ? '' : String(i).padStart(3, '0'); }
        if (f?.t !== 'ref' || !r[n]) return String(r[n] ?? '');
        const e = refExtras(f, list).find(([v]) => v === String(r[n]));
        if (e) return e[1];
        const x = list(f.ref!).find((y: any) => String(y.id) === String(r[n]));
        return x ? (f.rl ? f.rl(x) : String(x.id)) : '';
      };
      const x = val(a), y = val(b);
      return (!x ? 1 : 0) - (!y ? 1 : 0) || baseOrder.compare(x, y) || b.id - a.id;
    }
    if (sortBy !== 'default') return sortRows(sortBy, a, b, nameOf, (r) => (moneyF ? +r[moneyF.n] || 0 : 0)) || b.id - a.id;
    // your dragged order first (rows never dragged go after, in the usual order)
    if (reorderable && (a.ord != null || b.ord != null)) { const d = (a.ord ?? 1e9) - (b.ord ?? 1e9); if (d) return d; }
    let x: any = a[c.sort || ''] ?? '', y: any = b[c.sort || ''] ?? '';
    if (c.sort === 'day') { x = weekDays().indexOf(x); y = weekDays().indexOf(y); }
    if (!c.sort) return b.id - a.id;
    const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : textOrder.compare(String(x), String(y));
    return (c.asc ? cmp : -cmp) || b.id - a.id;
  };
  const sortedRows = applyFilters(c.f, base, flt, list, !!c.done, nameF).sort(cmpRows);
  // parent → children tree (each level in the current sort order); a child whose parent is filtered out shows at the top level
  const depth = new Map<any, number>();
  const rows = (() => {
    if (!parentField) return sortedRows;
    const shown = new Set(sortedRows.map((r: any) => String(r.id)));
    const kids = new Map<string, any[]>();
    const tops: any[] = [];
    sortedRows.forEach((r: any) => {
      const pid = String(r[parentField] ?? '');
      if (pid && pid !== String(r.id) && shown.has(pid)) kids.set(pid, [...(kids.get(pid) || []), r]); else tops.push(r);
    });
    const out: any[] = [], seen = new Set<string>();
    const walk = (r: any, d: number) => {
      if (seen.has(String(r.id))) return; // guards against a loop of parents
      seen.add(String(r.id)); depth.set(r.id, d); out.push(r);
      (kids.get(String(r.id)) || []).forEach((c2) => walk(c2, d + 1));
    };
    tops.forEach((r) => walk(r, 0));
    sortedRows.forEach((r: any) => { if (!seen.has(String(r.id))) walk(r, 0); });
    return out;
  })();
  // filters, ticks and export still work on every row; only the drawing is in pages
  const [drawn, setDrawn] = useState(PAGE_ROWS);
  const paged = rows.length > PAGE_FROM ? rows.slice(0, drawn) : rows;
  const ind = (r: any) => depth.get(r.id) || 0;
  // with childIcon (e.g. a budget's 🎨 Variation): the button says so plainly, and a child of a child goes under the first one
  const addChild = (r: any) => {
    setErr('');
    const inherited = Object.fromEntries((inheritFromParent || []).map((name) => [name, r[name]]).filter(([, value]) => value !== undefined && value !== null && value !== ''));
    openAdd({ ...inherited, [parentField!]: String(childIcon && r[parentField!] ? r[parentField!] : r.id) });
  };
  const subBtn = (r: any) => (parentField && !readOnly ? <button className={'x' + (childIcon ? ' subbtn-ic' : '')} title={`Add a ${childLabel || 'sub-item'} ${childIcon ? 'of' : 'under'} this`} onClick={() => addChild(r)}>{childIcon || '↳＋'}{childLabel ? <span className="subbtn-l"> {childLabel[0].toUpperCase() + childLabel.slice(1)}</span> : null}</button> : null);
  const hasFilters = base.length > 1 || (base.length > 0 && c.f.some((f) => f.filter));
  const activeFilterCount = filterCount({ ...flt, __q: '' });
  // drag to reorder (Default order only): the whole list is renumbered so rows hidden by filters keep their place
  const canDrag = !!reorderable && sortBy === 'default';
  const [dragId, setDragIdState] = useState<number | null>(null);
  // also kept in a ref: the drop can arrive before React has re-rendered with the drag start
  const dragRef = useRef<number | null>(null);
  const setDragId = (v: number | null) => { dragRef.current = v; setDragIdState(v); };
  const [overId, setOverId] = useState<number | null>(null);
  const dropOn = (target: any) => {
    const id = dragRef.current;
    if (id == null || id === target.id) return;
    const ordered = base.slice().sort(cmpRows);
    const from = ordered.findIndex((r: any) => r.id === id);
    const [moved] = ordered.splice(from, 1);
    ordered.splice(ordered.findIndex((r: any) => r.id === target.id), 0, moved);
    ordered.forEach((r: any, i: number) => { if (r.ord !== i) patch(k, r.id, { ord: i }); });
  };
  const dragProps = (r: any) => (canDrag ? {
    draggable: true,
    onDragStart: (e: React.DragEvent) => { setDragId(r.id); e.dataTransfer.effectAllowed = 'move'; },
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); if (overId !== r.id) setOverId(r.id); },
    onDragLeave: () => setOverId((o) => (o === r.id ? null : o)),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); dropOn(r); setDragId(null); setOverId(null); },
    onDragEnd: () => { setDragId(null); setOverId(null); },
  } : {});
  const dragCls = (r: any) => (canDrag ? ' dragrow' : '') + (dragId === r.id ? ' dragging' : '') + (overId === r.id && dragId !== r.id ? ' dragover' : '');
  const handle = canDrag ? <span className="draghd" title="Drag to reorder" aria-hidden="true">⠿</span> : null;
  const hasOrder = !!reorderable && base.some((r: any) => r.ord != null);

  // the "Now" line: refreshed every minute, placed before the first row starting after now (default time order only)
  const [nowMin, setNowMin] = useState(() => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); });
  useEffect(() => {
    if (!nowLine) return;
    const i = setInterval(() => { const d = new Date(); setNowMin(d.getHours() * 60 + d.getMinutes()); }, 30000);
    return () => clearInterval(i);
  }, [nowLine]);
  const minsOfTime = (v: any) => { const m = String(v || '').match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : -1; };
  const nowLabel = `${t('Now')} · ${fmtTime(`${String(Math.floor(nowMin / 60)).padStart(2, '0')}:${String(nowMin % 60).padStart(2, '0')}`)}`;
  // the lines between the rows (default time order only): Now, and any `timeMarks`, each before the first row starting after it
  const marks = sortBy !== 'default' ? [] : [
    ...(nowLine ? [{ key: 'now', field: nowLine, min: nowMin, label: nowLabel, cls: '' }] : []),
    ...(timeMarks ? timeMarks.marks.map((m) => ({ key: m.key, field: timeMarks.field, min: minsOfTime(m.at), label: m.label, cls: m.cls || '' })) : []),
  ].filter((m) => m.min >= 0).map((m) => {
    const anchored = timeOrder?.field === m.field;
    const min = anchored && m.min < scheduleDayMinute(timeOrder.start, timeOrder.start) ? m.min + 1440 : m.min;
    const i = rows.findIndex((r: any) => anchored ? scheduleDayMinute(r[m.field], timeOrder.start) > min : minsOfTime(r[m.field]) > min);
    return { ...m, min, at: i < 0 ? rows.length : i };
  });
  // a new day (or whatever dayBreak names) starts here: a line above it
  const brk = (i: number) => !!dayBreak && i > 0 && String(paged[i]?.[dayBreak] ?? '') !== String(paged[i - 1]?.[dayBreak] ?? '');
  const withNow = (els: ReactNode[], mark: (m: { key: string; label: string; cls: string }) => ReactNode) => {
    const out = [...els];
    // from the last place back, so the earlier places don't move; at one place, the earlier time first
    [...marks].sort((a, b) => b.at - a.at || b.min - a.min).forEach((m) => { if (m.at <= out.length) out.splice(Math.min(m.at, out.length), 0, mark(m)); });
    return out;
  };
  // ticked rows for bulk delete (only those still shown count)
  const pick = useSelection(rows.filter((r: any) => !isLinked(r)).map((r: any) => r.id));
  // ⬇️ Export (the page header): the ticked rows, or every row shown (filters and sort apply): fields in form order, then
  // created / edited. Masked fields (ID, account and card numbers) never leave the screen in a spreadsheet.
  const sheetOf = (): Sheet => {
    const fs = c.f.filter((f) => !f.derive && !f.mask && !f.noShow && !['file', 'password'].includes(f.t || ''));
    const out = pick.some ? rows.filter((r: any) => pick.has(r.id)) : rows;
    return {
      name: exportable || '',
      head: [...fs.map((f) => f.l), 'Created', 'Edited'],
      rows: out.map((r: any) => [...fs.map((f) => exportCell(f, r, list)), createdIso(r) ? fmtStamp(createdIso(r)) : '', r.edited ? fmtStamp(r.edited) : '']),
    };
  };
  const sheetRef = useRef(sheetOf);
  sheetRef.current = sheetOf;
  useEffect(() => registerSheet(() => sheetRef.current()), []);
  const removeMany = () => { rows.filter((r: any) => pick.has(r.id)).forEach(remove); pick.clear(); };

  /** `edit` is the row being edited in the pop-up, or null for the add form */
  // one save at a time: while a save waits (reading photos, a slow list) more clicks on Add / Save, or Enter, do nothing,
  // so a lagging form never adds the same row twice
  const saving = useRef(false);
  const submit = async (e: FormEvent<HTMLFormElement>, edit: any) => {
    e.preventDefault();
    if (saving.current) return;
    saving.current = true;
    const btn = e.currentTarget.querySelector<HTMLButtonElement>('.modal-act button:not([type="button"])');
    if (btn) btn.disabled = true;
    try { await saveForm(e, edit); } finally {
      saving.current = false;
      if (btn) btn.disabled = false;
    }
  };
  const saveForm = async (e: FormEvent<HTMLFormElement>, edit: any) => {
    const form = e.currentTarget;
    const fd = new FormData(form);
    const row: any = { id: edit ? edit.id : Date.now() };
    setErr('');
    // e.g. categories: no two rows may have the same name
    { const missing = c.f.find((f) => f.needWhen?.(fd) && !String(fd.get(f.n) ?? '').trim()); if (missing) return setErr(`${missing.l} is needed.`); }
    { const zero = c.f.find((f) => f.positive && !(Number(fromCommas(String(fd.get(f.n) ?? ''))) > 0)); if (zero) return setErr(`${zero.l} must be more than 0.`); }
    const uf = c.unique ? c.f.find((f) => f.n === c.unique) : undefined;
    if (uf) {
      const v = String(fd.get(uf.n) ?? '').trim();
      const scope = c.uniqueIn ? String(fd.get(c.uniqueIn) ?? '') : '';
      if (v && list(k).some((r: any) => r.id !== edit?.id && nameKey(r[uf.n]) === nameKey(v) && (!c.uniqueIn || String(r[c.uniqueIn] ?? '') === scope))) return setErr(`“${v}” already exists — use a different ${uf.l.toLowerCase()}.`);
    }
    // 📞 a phone number is saved once: not on two rows (in either of their phone fields), nor twice on one
    {
      const pfs = c.f.filter((f) => f.t === 'phone'), typed = pfs.map((f) => [f, String(fd.get(f.n) ?? '').trim()] as const).filter(([, v]) => phoneKey(v).length >= 6);
      for (const [i, [f, v]] of typed.entries()) {
        if (typed.slice(0, i).some(([, w]) => phoneKey(w) === phoneKey(v))) return setErr(`📞 ${v} is typed twice. Leave the ${f.l.toLowerCase()} blank, or use another number.`);
        const other = list(k).find((r: any) => r.id !== edit?.id && pfs.some((g) => phoneKey(r[g.n]) === phoneKey(v)));
        if (other) {
          const message = `📞 ${v} is already saved for ${nameOf(other) || 'another one'}. A phone number can be saved only once.`;
          if (k !== 'con') return setErr(message);
          const businessNames = ([] as any[]).concat(other.biz || []).map((id) => String(id).startsWith('wk:')
            ? list('wk').find((job: any) => `wk:${job.id}` === String(id))?.company
            : list('biz').find((business: any) => String(business.id) === String(id))?.name).filter(Boolean);
          const side = other.side === 'Both' ? 'Personal and Work' : other.side === 'Professional' || (!other.side && businessNames.length) ? 'Work' : 'Personal';
          const matched = pfs.find((field) => phoneKey(other[field.n]) === phoneKey(v));
          return setErr(<>{message}<br /><span>Saved in: {[side, ...businessNames, other.arch ? 'Archived' : 'Active'].join(' · ')}{matched?.n === 'phone2' ? ' · Secondary phone' : ''}</span><br />
            <button type="button" className="lk" onClick={() => { setAdding(false); startEdit(other); }}>Open existing contact</button>
          </>);
        }
      }
    }
    for (const f of c.f) {
      if (f.t !== 'file') continue;
      const r = await readFileField(f, fd, edit?.[f.n], `${k}-${row.id}-${f.n}`);
      if ('err' in r) return setErr(r.err);
      row[f.n] = r.v;
    }
    if (hasPics) {
      const r = await readMorePics(fd, edit?.pics, `${k}-${row.id}`);
      if ('err' in r) return setErr(r.err);
      row.pics = r.v;
    }
    c.f.forEach((f) => {
      if (f.t === 'file' || f.derive) return;
      // sub-categories of a category are unique too
      if (f.t === 'chips' && uf) row[f.n] = uniqByName(fd.getAll(f.n).map((v) => ({ name: String(v).trim() }))).map((x) => x.name);
      // (a chips field hidden by showWhen leaves a blank value)
      else if (f.t === 'multi' || f.t === 'chips' || f.t === 'links' || (f.t === 'ref' && f.many)) row[f.n] = fd.getAll(f.n).map(String).filter(Boolean);
      else if (f.t === 'tags') row[f.n] = [...new Set(fd.getAll(f.n).flatMap((v) => String(v).split(',')).map((x) => x.trim().replace(/^#/, '')).filter(Boolean))];
      else if (f.t === 'checkbox') row[f.n] = !!fd.get(f.n);
      else if (f.t === 'number') row[f.n] = +(fd.get(f.n) as string) || 0;
      else if (f.t === 'checklist') { try { row[f.n] = JSON.parse(String(fd.get(f.n) || '[]')); } catch { row[f.n] = []; } }
      else {
        let v = String(fd.get(f.n) ?? '');
        if (f.up) v = v.toUpperCase();
        if (f.link && v.trim()) v = toHandle(f, v);
        if (f.web && v.trim() && !/^https?:\/\//i.test(v.trim())) v = 'https://' + v.trim();
        row[f.n] = v;
      }
      if (f.t === 'phone') row[f.cc || 'cc'] = String(fd.get(f.cc || 'cc') || '+91');
    });
    // a field hidden by showWhen / hideWhen is saved empty: an input that keeps its own value (e.g. chips) would otherwise
    // save what was picked before it was hidden (a professional contact keeping its old personal relation)
    c.f.forEach((f) => {
      if (!(f.showWhen || f.hideWhen) || f.t === 'file' || f.derive) return;
      if ((form.querySelector(`[data-f="${f.n}"]`) as HTMLElement | null)?.hidden) row[f.n] = ['multi', 'chips', 'tags', 'links'].includes(f.t || '') || f.many ? [] : f.t === 'checkbox' ? false : f.t === 'number' ? 0 : '';
    });
    // locked fields of a linked row come from it, photos as this row's own copy
    for (const f of c.f.filter((f) => f.pull && row[f.n])) {
      const src = list(f.ref!).find((r: any) => String(r.id) === String(row[f.n]));
      if (!src) continue;
      for (const n of f.pull!.lock) {
        const lf = c.f.find((x) => x.n === n);
        if (lf?.t === 'file') row[n] = await copyAtt(src[n], `${k}-${row.id}-${n}`, edit?.[n]);
        else row[n] = src[n] ?? '';
      }
    }
    if (edit) {
      const after = { ...edit, ...row, edited: new Date().toISOString() };
      patch(k, edit.id, after);
      onEdited?.(edit, after);
      autoPic(after);
      closeEdit();
      return;
    }
    row.created = new Date().toISOString();
    add(k, row);
    onAdded?.(row);
    autoPic(row);
    // ↳ sub-items typed while adding it
    if (parentField) { let subs: string[] = []; try { subs = JSON.parse(String(fd.get('__subs') || '[]')); } catch {} subs.forEach((name, i) => { const kid = newSubItem(c.f, parentField, nameF?.n || 'name', inheritFromParent, row, name, row.id + 1 + i); add(k, kid); onAdded?.(kid); }); }
    form.reset();
    setFormN(formN + 1);
    setAdding(false);
    onFormReset?.();
  };

  // a field with `sec` starts a section of the form (e.g. 🌐 Social media), headed above it
  // a new row's optional questions wait under "More details" (not ones another answer brings up, or those asked first)
  const isMore = (f: Field) => !!(f.opt || f.n === 'notes') && !f.showWhen && !f.hideWhen && !f.hide && !f.derive && f.t !== 'checklist' && !ASK_FIRST[k]?.includes(f.n);
  const formSections = scope === 'work' ? c.workSections || c.sections : c.sections;
  const moreCount = c.f.filter(isMore).length;
  const withSec = (f: Field, el: ReactNode) => {
    const body = f.sec && el ? <Fragment key={'sec-' + f.n}><div className="fsec">{f.sec}</div>{el}</Fragment> : el;
    return el && isMore(f) ? <div key={'more-' + f.n} className="fm">{body}</div> : body;
  };
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  // ↳ a task's sub-tasks (a goal's sub-goals…): them, and a box to add one
  const subBox = (ed: any) => (parentField && !readOnly ? <SubItemsBox key={'subs-' + (ed ? ed.id : 'new' + formN)} k={k} fields={c.f} parent={ed || null} parentField={parentField} label={childLabel || 'sub-item'} nameField={nameF?.n || 'name'} inherit={inheritFromParent} onAdded={onAdded} onOpen={startEdit} /> : null);
  const form = (ed: any) => {
    // adding in 💼 Work: it starts as work (the page's own starting values still win)
    const defs = ed ? { ...Object.fromEntries(c.f.map((f) => [f.n, ed[f.n] ?? ''])), cc: ed.cc, cc2: ed.cc2 } : { ...(scope === 'work' ? workDefaults(c) : {}), ...defaults, ...addDefs };
    return (
      <form key={ed ? 'edit' + ed.id : 'new' + formN + JSON.stringify(defaults || {})} className={ed || moreCount < 3 ? 'fm-open' : undefined} ref={(el) => { if (el && !el.dataset.calc) { el.dataset.calc = '1'; el.addEventListener('chips:changed', (e) => { const n = (e as CustomEvent<string>).detail; autoCalc(el, n); applyHideWhen(el); applyPull(el, n); changeRef.current?.(el, n); }); autoCalc(el); applyHideWhen(el); applyPull(el); } }} onSubmit={(e) => submit(e, ed)} onChange={(e) => { autoCalc(e.currentTarget, (e.target as unknown as HTMLInputElement).name); applyHideWhen(e.currentTarget); applyPull(e.currentTarget, (e.target as unknown as HTMLInputElement).name); onChange?.(e.currentTarget, (e.target as unknown as HTMLInputElement).name); }}>
        {(() => {
          const one = (f: Field) => (() => {
          // set once: React would reset a hidden input's defaultValue on every re-render, undoing values set by onChange
          // worked out from other fields, never typed in
          if (f.derive) return null;
          if (f.hide || formHide?.includes(f.n) || (f.addHide && !ed)) {
            // a field skipped when adding still gets its usual starting value: today for dates, the first choice of a dropdown
            const v = defs?.[f.n] ?? (f.hide ? '' : f.t === 'date' && !f.blank ? today() : f.t === 'select' && !f.none && f.o ? f.o[0] : '');
            return <input key={f.n} type="hidden" name={f.n} ref={(el) => { if (el && !el.dataset.set) { el.value = String(v); el.dataset.set = '1'; } }} />;
          }
          // a checkbox sits in front of its label, in a box as tall as the other fields
          if (f.t === 'checkbox')
            return <label key={f.n} data-f={f.n} className={f.mini ? 'fcheck mini' : 'fcheck'}><Input f={f} defaults={defs} k={k} current={ed?.[f.n]} /><span>{f.ic ? f.ic + ' ' : ''}{f.l} {fieldMark(f)}</span></label>;
          const body = (
            <>
              <span className="field-label">{f.ic ? f.ic + ' ' : ''}{f.l} {fieldMark(f)}</span>
              <Input f={f} defaults={defs} k={k} current={ed?.[f.n]} />
            </>
          );
          return f.t === 'multi' ? (
            <div className="mf" key={f.n} data-f={f.n}>{body}</div>
          ) : (
            // a checklist holds several boxes, so it isn't a <label> (a click on its blank space would tick the first one)
            f.t === 'checklist' ? <div key={f.n} data-f={f.n} className="mf fchk">{body}</div>
            : <label key={f.n} data-f={f.n} className={f.t === 'phone' ? 'fphone' : f.wide || f.para ? 'fnotes fwide' : f.n === 'notes' || f.maps ? 'fnotes' : f.t === 'file' ? 'ffile' : f.full ? 'ffull' : undefined}>{body}</label>
          );
        })();
          const pics = hasPics ? (ed ? <MorePics key="__pics" current={ed.pics} /> : <MorePics key="__pics" />) : null;
          const subs = formSections ? subBox(ed) : null;
          // 🗂️ in titled boxes (the list's `sections`), every field in place; fields not listed join the last box
          if (formSections) {
            const byName = new Map(c.f.map((f) => [f.n, f]));
            const listed = new Set(formSections.flatMap(([, ns]) => ns));
            const rest = c.f.filter((f) => !listed.has(f.n)).map((f) => f.n);
            return formSections.map(([title, ns], si) => (
              <fieldset key={title} className="fsect">
                <legend>{title}</legend>
                {[...ns, ...(si === formSections!.length - 1 ? rest : [])].map((n) => n === '__pics' ? pics
                  : n.startsWith('§ ') ? <div key={n} className="fsect-sub">{n.slice(2)}</div>
                  : byName.has(n) ? <Fragment key={n}>{one(byName.get(n)!)}</Fragment> : null)}
                {/* ↳ sub-tasks (sub-goals…) in the Main box */}
                {si === 0 ? subs : null}
              </fieldset>
            ));
          }
          return <>
            {[...c.f.filter((f) => f.askFirst), ...c.f.filter((f) => !f.askFirst)].map((f) => withSec(f, one(f)))}
            {hasPics ? (ed ? pics : <div className="fm">{pics}</div>) : null}
          </>;
        })()}
        {/* ↳ a list with sub-items without boxes (sections): its sub-items box after the fields */}
        {formSections ? null : subBox(ed)}
        {moreCount >= 3 && !ed && !formSections ? <button type="button" className="fclear fm-tog" onClick={(e) => e.currentTarget.form?.classList.toggle('fm-open')}><span className="fm-a">＋ More details ({moreCount})</span><span className="fm-b">− Fewer details</span></button> : null}
        <div className="modal-act" style={{ flexBasis: '100%' }}>
          {ed ? <button type="button" className="btn" style={{ background: 'var(--rd)', color: '#fff', marginRight: 'auto' }} onClick={() => setPendingDel(ed)}>Delete</button> : null}
          <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={requestClose}>{t('Cancel')}</button>
          <button className="btn">{t(ed ? 'Save changes' : 'Add')}</button>
        </div>
      </form>
    );
  };

  return (
    <ListKeyCtx.Provider value={k}>
      <div className="lbar">
        {noAdd ? null : <button type="button" className="btn addbtn" title="Shortcut: N" onClick={() => openAdd()}>＋ {appLang() === 'en' ? addLabel || `Add ${noun}` : t('Add')}</button>}
        {hasFilters ? <input type="search" className="lsearch" title="Shortcut: S" placeholder={`🔎 ${t('Search…')}`} value={flt.__q || ''} onChange={(e) => setFlt({ ...flt, __q: e.target.value })} aria-label="Search" /> : null}
        <div style={{ flex: 1 }} />
        {base.length ? (
          <div className="lctl">
          {hasFilters ? <button type="button" className={'fclear' + (activeFilterCount ? ' set' : '')} aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}>🔎 Filter{activeFilterCount ? ` (${activeFilterCount})` : ''}</button> : null}
          {hasOrder ? <button type="button" className="fclear" title="Forget the dragged order and go back to the usual order" onClick={() => base.forEach((r: any) => r.ord != null && patch(k, r.id, { ord: null }))}>↺ Reset order</button> : null}
          {base.length > 1 ? (
            <select className={'sortsel' + (sortBy !== 'default' ? ' set' : '')} value={sortBy} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">
              {sorts.map(([v, l]) => <option key={v} value={v}>↕ {t(l)}</option>)}
            </select>
          ) : null}
          {onlyOwn >= 0 ? null : <div className="vtog" role="group" aria-label="View">
            <button type="button" className={view === 'table' ? 'on' : ''} aria-pressed={view === 'table'} onClick={() => setView('table')}>☰ {t('Table')}</button>
            <button type="button" className={view === 'gallery' ? 'on' : ''} aria-pressed={view === 'gallery'} onClick={() => setView('gallery')}>▦ {t('Gallery')}</button>
            <button type="button" className={view === 'list' ? 'on' : ''} aria-pressed={view === 'list'} onClick={() => setView('list')}>¶ {t('List')}</button>
            {owns.map((o, i) => <button key={ownKey(i)} type="button" className={view === ownKey(i) ? 'on' : ''} aria-pressed={view === ownKey(i)} onClick={() => setView(ownKey(i))}>{o.ic} {o.label}</button>)}
          </div>}
          </div>
        ) : null}
      </div>
      {hasFilters && filtersOpen ? <FilterBar fields={hideCols ? c.f.filter((f) => !hideCols.includes(f.n)) : c.f} rows={base} flt={flt} setFlt={setFlt} nameF={nameF} stamps={stampFilters} shown={rows.length} done={!!c.done} total={moneyF ? <b className="ftotal">Total {moneyF.l.toLowerCase()}: {money(rows.reduce((a: number, r: any) => a + (+r[moneyF.n] || 0), 0))}</b> : null} /> : null}
      {otherSide ? (
        <p className="mu scopenote">
          Showing {scope === 'work' ? '💼 Work' : '👤 Personal'} only · {otherSide.toLocaleString('en-IN')} more in {scope === 'work' ? '👤 Personal' : '💼 Work'}{' '}
          <button type="button" className="fclear" onClick={() => setScope('all')}>🗂️ Show all</button>
        </p>
      ) : null}
      <SelBar n={pick.ids.length} total={rows.length} noun={noun} onAll={pick.all} onClear={pick.clear} onDelete={removeMany} extra={bulk && pick.some ? bulk(rows.filter((r: any) => pick.has(r.id)), pick.clear) : null} />
      {/* gallery and list have no column headings, so their totals go in a line above */}
      {fieldTotals && view !== 'table' && rows.length ? (
        <div className="fbar">
          {totalTiles ? totalTiles(rows).map(([l, v]) => <div key={l} className="ftile"><small>{l}</small><b>{v}</b></div>) : c.f.filter((f) => fieldTotals[f.n]).map((f) => <div key={f.n} className="ftile"><small>{f === titleF ? 'Showing' : totalLabel(f.l)}</small><b>{fieldTotals[f.n](rows)}</b></div>)}
        </div>
      ) : null}
      {formOnly.current && listSnap.current ? listSnap.current : (listSnap.current = <>
      {shownOwn && rows.length ? (
        shownOwn.render(rows, { edit: startEdit, remove: (r) => setPendingDel(r), add: (d) => openAdd(d), picked: (r) => pick.has(r.id), toggle: (r) => pick.toggle(r.id) })
      ) : view === 'list' && rows.length ? (
        // one line per row: the name (struck through when done), then the other filled-in fields in small type
        <div className="card lines">
          {withNow(paged.map((r: any, ri: number) => {
            const done = lineDone ? lineDone.get(r) : !!(c.done && r.done);
            return (
              <Fragment key={r.id}><div className={'line' + (brk(ri) ? ' brk' : '') + (done ? ' done' : '') + (onOpen ? ' open' : '') + (pick.has(r.id) ? ' picked' : '') + dragCls(r) + (ind(r) ? ' child' : '')} style={ind(r) ? { paddingLeft: 16 + ind(r) * 30 } : undefined} {...dragProps(r)}
                onClick={onOpen ? (e) => { if (!(e.target as HTMLElement).closest('button, a, input, select, label, textarea')) onOpen(r); } : undefined}>
                {handle}
                {doneTick?.missed ? <ThreeTick t={doneTick} r={r} name={nameOf(r)} /> : doneTick
                  ? <input type="checkbox" className="selck done-ck" aria-label={`Completed: ${nameOf(r) || ''}`} title="Mark completed" checked={doneTick.get(r)} onChange={(e) => doneTick.set(r, e.target.checked)} />
                  : <input type="checkbox" className="selck" aria-label="Select" disabled={isLinked(r)} checked={pick.has(r.id)} onChange={() => pick.toggle(r.id)} />}
                {!photoF && picOf?.(r) ? <AttImg att={picOf(r)} alt="" className="line-pic" /> : null}
                {photoF ? (r[photoF.n] ? <AttImg att={r[photoF.n]} alt="" className="line-pic" /> : photoF.bare || photoF.coverText ? null : photoF.avatar ? <Avatar r={r} className="line-pic" /> : <span className="line-pic" aria-hidden="true">{photoF.fallbackIc?.(list, r) || photoF.ic}</span>) : null}
                <div className="line-body">
                  {line ? <><span className="line-t">{line(r)}</span>{c.f.filter((f) => f.t === 'checklist' && !hideCols?.includes(f.n) && checkItems(r[f.n]).length).map((f) => <span key={f.n} className="line-m line-chk" title={f.l}><Cell f={f} r={r} onSet={isLinked(r) ? undefined : (v) => flip(r, f, v)} /></span>)}</> : <><span className="line-t">{ind(r) ? <span className="subarrow" aria-hidden="true">↳ </span> : null}{titlePrefix?.(r)}{titleF?.mask ? <Cell f={titleF} r={r} /> : nameOf(r) || '—'}{titleSuffix?.(r)}{nameNote(r)}{parentField && rows.some((x: any) => String(x[parentField] ?? '') === String(r.id)) ? <span className="mu subcount"> · {rows.filter((x: any) => String(x[parentField] ?? '') === String(r.id)).length} sub</span> : null}</span>
                  {showF
                    .filter((f) => f !== titleF && f.t !== 'file' && f.n !== 'notes' && !f.noShow && !hideCols?.includes(f.n) && !(f.t === 'checkbox' && !fieldVal(f, r)) && fieldVal(f, r) !== undefined && fieldVal(f, r) !== null && fieldVal(f, r) !== '' && !(Array.isArray(fieldVal(f, r)) && !fieldVal(f, r).length))
                    .map((f) => (
                      <span key={f.n} className={'line-m' + (f.para ? ' line-para' : '')} title={f.l}>{f.t === 'checkbox' ? `${f.ic} ${f.l.replace(/\?$/, '')}` : <>{f.ic} <Cell f={f} r={r} onSet={isLinked(r) ? undefined : (v) => flip(r, f, v)} /></>}</span>
                    ))}</>}
                  {!notesUnderName && r.notes ? <RichText className="line-n" text={r.notes} /> : null}
                  <PicStrip pics={r.pics} alt={String(nameOf(r) ?? '')} />
                </div>
                <span className="ract">
                  {subBtn(r)}{duplicable && !isLinked(r) ? <button className="x" title="Duplicate" onClick={() => setPendingDup(nowRow(r))}>⧉</button> : null}{editable && !isLinked(r) ? <button className="x" title="Edit" onClick={() => startEdit(r)}>✏️</button> : null}
                  {rowAct?.(r)}{readOnly || isLinked(r) ? null : <button className="x" title="Delete" onClick={() => setPendingDel(r)}>✕</button>}
                </span>
              </div>{subRows?.(r) ? <div className="subrows" style={{ paddingLeft: 46 + ind(r) * 30 }}>{subRows(r)}</div> : null}</Fragment>
            );
          }), (m) => <div key={m.key} className={'nowline' + (m.cls ? ' ' + m.cls : '')} role="separator"><span>{m.label}</span></div>)}
        </div>
      ) : view === 'gallery' && rows.length ? (
        <div className={'cgrid' + (pick.some ? ' selmode' : '')} data-k={k}>
          {paged.map((r: any) => (
            <div
              key={r.id}
              className={'card ccard' + (r.done ? ' done' : '') + (onOpen ? ' open' : '') + (pick.has(r.id) ? ' picked' : '') + dragCls(r) + (ind(r) ? ' child' : '')}
              {...dragProps(r)}
              style={edit?.id === r.id ? { borderColor: 'var(--ac)' } : undefined}
              onClick={onOpen ? (e) => { if (!(e.target as HTMLElement).closest('button, a, input, select, label, textarea')) onOpen(r); } : undefined}
            >
              <input type="checkbox" className="selck csel" aria-label="Select" disabled={isLinked(r)} checked={pick.has(r.id)} onChange={() => pick.toggle(r.id)} />
              {ind(r) && parentField ? <small className="subof">↳ under {nameOf(list(k).find((x: any) => String(x.id) === String(r[parentField])) || {}) || '—'}</small> : null}
              {(card || autoCard)(r)}
              <PicStrip pics={r.pics} alt={String(nameOf(r) ?? '')} />
              {subRows?.(r) ? <div className="subrows">{subRows(r)}</div> : null}
              <Stamps r={r} />
              <div className="cact">
                {subBtn(r)}{duplicable && !isLinked(r) ? <button className="x" title="Duplicate" onClick={() => setPendingDup(nowRow(r))}>⧉</button> : null}{editable && !isLinked(r) ? <button className="x" title="Edit" onClick={() => startEdit(r)}>✏️</button> : null}
                {rowAct?.(r)}{readOnly || isLinked(r) ? null : <button className="x" title="Delete" onClick={() => setPendingDel(r)}>✕</button>}
              </div>
            </div>
          ))}
        </div>
      ) : (
      <div className="card tw">
        {rows.length ? (
          <table className={freeze && !c.done ? 'freeze' : undefined}>
            <thead>
              <tr>
                <th className="selcol"><SelAll on={pick.allOn} some={pick.some} onChange={(v) => (v ? pick.all() : pick.clear())} /></th>
                {c.done || doneTick ? <th title={doneTick ? 'Completed' : undefined}>{doneTick ? '✓' : null}</th> : null}
                {tblF.map((f, fi) => (
                  <Fragment key={f.n}>
                    <th className={fi === 0 ? 'tname' : undefined}>{f.l}{fieldTotals?.[f.n] ? <div className="thtot">Total: {fieldTotals[f.n](rows)}</div> : null}</th>
                    {tblAfter(f.n).map(extraTh)}
                  </Fragment>
                ))}
                {tblAfter(undefined).map(extraTh)}
                <th>Added / edited</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {withNow(paged.map((r: any, ri: number) => (
                <Fragment key={r.id}><tr className={(brk(ri) ? 'brk ' : '') + (r.done ? 'done' : '') + (pick.has(r.id) ? ' picked' : '') + dragCls(r)} style={edit?.id === r.id ? { background: 'var(--acs)' } : undefined} {...dragProps(r)}>
                  <td className="selcol">{handle}<input type="checkbox" className="selck" aria-label="Select" disabled={isLinked(r)} checked={pick.has(r.id)} onChange={() => pick.toggle(r.id)} /></td>
                  {doneTick?.missed ? <td><ThreeTick t={doneTick} r={r} name={nameOf(r)} /></td> : doneTick ? <td><input type="checkbox" className="done-ck" style={{ width: 'auto' }} aria-label={`Completed: ${nameOf(r) || ''}`} title="Mark completed" checked={doneTick.get(r)} onChange={(e) => doneTick.set(r, e.target.checked)} /></td> : null}
                  {!doneTick && c.done ? (
                    <td>
                      <input
                        type="checkbox"
                        style={{ width: 'auto' }}
                        checked={!!r.done}
                        onChange={(e) => patch(k, r.id, { done: e.target.checked, ...(beforeToggle?.(r, e.target.checked) || {}) })}
                      />
                    </td>
                  ) : null}
                  {tblF.map((f, fi) => (
                    // the name column has room to wrap (and the sub-item arrow beside it); long text wraps; short values stay on one line
                    <td key={f.n} className={fi === 0 ? 'tname' : f.para ? 'twrap tnotes tpara' : f.n === 'notes' ? 'twrap tnotes' : f.wide || f.t === 'tags' || f.t === 'chips' || f.t === 'multi' || f.t === 'links' ? 'twrap' : undefined} style={fi === 0 && ind(r) ? { paddingLeft: 10 + ind(r) * 24 } : undefined}>
                      <span className={fi === 0 ? 'tname-in' : undefined}>
                        {fi === 0 && ind(r) ? <span className="subarrow" aria-hidden="true">↳</span> : null}
                        {photoInTitle && f === titleF && photoF ? (
                          // the photo sits to the left of the name instead of in its own column
                          <span className="withpic">{r[photoF.n] ? <AttImg att={r[photoF.n]} alt="" className="logo tpic" /> : photoF.bare || photoF.coverText ? null : photoF.avatar ? <Avatar r={r} className="logo-ic tpic" /> : <span className="logo-ic tpic">{photoF.fallbackIc?.(list, r) || photoF.ic}</span>}<Cell f={f} r={r} /></span>
                        ) : f === titleF && !photoF && picOf?.(r) ? (
                          <span className="withpic"><AttImg att={picOf(r)} alt="" className="logo tpic" /><Cell f={f} r={r} /></span>
                        ) : isUnassigned(f, r) ? <span className="unasg">{UNASSIGNED}</span> : <>{f === titleF ? titlePrefix?.(r) : null}<Cell f={f} r={r} onSet={isLinked(r) ? undefined : (v) => flip(r, f, v)} /></>}
                        {f === titleF ? titleSuffix?.(r) : null}
                        {f === titleF ? <PicStrip pics={r.pics} alt={String(nameOf(r) ?? '')} /> : null}
                        {fi === 0 && editable && !isLinked(r) && editInName ? <button type="button" className="x name-edit" title="Edit" aria-label={`Edit ${nameOf(r) || ''}`} onClick={() => startEdit(r)}>✏️</button> : null}
                      </span>
                      {f === titleF ? nameNote(r) : null}
                    </td>
                  )).flatMap((td) => {
                    // extra columns placed right after a field (e.g. Duration after End time)
                    const n = String(td.key);
                    return [td, ...tblAfter(n).map((x) => <td key={'x-' + x.l}>{x.cell(r) ?? '—'}</td>)];
                  })}
                  {tblAfter(undefined).map((x) => <td key={x.l}>{x.cell(r) ?? '—'}</td>)}
                  <td className="mu tstamp">{createdIso(r) ? fmtStamp(createdIso(r)) : '—'}{r.edited ? <><br /><span title="Last edited">✏️ {fmtStamp(r.edited)}</span></> : null}</td>
                  <td className="ract" style={{ whiteSpace: 'nowrap' }}>
                    {subBtn(r)}{duplicable && !isLinked(r) ? <button className="x" title="Duplicate" onClick={() => setPendingDup(nowRow(r))}>⧉</button> : null}{editable && !isLinked(r) && !editInName ? <button className="x" title="Edit" onClick={() => startEdit(r)}>✏️</button> : null}
                    {rowAct?.(r)}{readOnly || isLinked(r) ? null : <button className="x" title="Delete" onClick={() => setPendingDel(r)}>✕</button>}
                  </td>
                </tr>{subRows?.(r) ? <tr className="subrows"><td colSpan={99} style={{ paddingLeft: 46 + ind(r) * 30 }}>{subRows(r)}</td></tr> : null}</Fragment>
              )), (m) => <tr key={m.key} className={'nowrow' + (m.cls ? ' ' + m.cls : '')}><td colSpan={99}><span>{m.label}</span></td></tr>)}
            </tbody>
          </table>
        ) : (
          <Empty>{base.length ? 'No matches for these filters.' : empty}</Empty>
        )}
      </div>
      )}
      {!shownOwn && paged.length < rows.length ? (
        <p className="mu" style={{ textAlign: 'center' }}>Showing {paged.length.toLocaleString('en-IN')} of {rows.length.toLocaleString('en-IN')}. <button type="button" className="fclear" onClick={() => setDrawn((n) => n + PAGE_ROWS)}>Show more</button></p>
      ) : null}
      </>)}
      {edit ? (
        <div className="modal-bg" onClick={requestClose}>
          <div className="modal wide" role="dialog" aria-modal="true" aria-labelledby="edit-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="edit-title">✏️ Edit {quoted(edit)}</h3>
            {err ? <p style={{ color: 'var(--rd)' }}>{err}</p> : null}
            {note}
            {form(edit)}
          </div>
        </div>
      ) : null}
      {adding ? (
        <div className="modal-bg" onClick={requestClose}>
          <div className="modal wide" role="dialog" aria-modal="true" aria-labelledby="add-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="add-title">＋ {appLang() === 'en' ? addLabel || `Add ${noun}` : t('Add')}</h3>
            {err ? <p style={{ color: 'var(--rd)' }}>{err}</p> : null}
            {note}
            {form(null)}
          </div>
        </div>
      ) : null}
      {(edit || adding) && askExit ? (
        <div className="modal-bg top" onClick={() => setAskExit(false)}>
          <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="exit-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="exit-title">Exit without saving?</h3>
            <p>Are you sure you want to exit? Any changes you made won’t be saved.</p>
            <div className="modal-act">
              <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} autoFocus onClick={() => { formOnly.current = true; setAskExit(false); }}>Keep editing</button>
              <button className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={() => { formOnly.current = true; closeEdit(); }}>Exit</button>
            </div>
          </div>
        </div>
      ) : null}
      {pendingDup ? (
        <div className="modal-bg" onClick={() => setPendingDup(null)}>
          <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="dup-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="dup-title">Duplicate {noun}?</h3>
            <p>Are you sure you want to duplicate {quoted(pendingDup)}? A copy is added and opened for editing.</p>
            <div className="modal-act">
              <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} autoFocus onClick={() => setPendingDup(null)}>{t('Cancel')}</button>
              {/* or, for a list with variations (a budget item in another colour): one that keeps everything but its own few fields */}
              {parentField && childIcon ? <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--ac)' }} onClick={() => { const r = pendingDup; setPendingDup(null); addChild(r); }}>{childIcon} Make a {childLabel || 'variation'}</button> : null}
              <button className="btn" onClick={() => { const r = pendingDup; setPendingDup(null); duplicate(r); }}>⧉ Duplicate</button>
            </div>
          </div>
        </div>
      ) : null}
      {pendingDel ? (
        <div className="modal-bg" onClick={() => setPendingDel(null)}>
          <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="del-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="del-title">Delete {noun}?</h3>
            <p>Are you sure you want to delete {quoted(pendingDel)}? This can’t be undone.</p>
            <div className="modal-act">
              <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} autoFocus onClick={() => setPendingDel(null)}>{t('Cancel')}</button>
              <button className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={() => { remove(pendingDel); setPendingDel(null); }}>Delete</button>
            </div>
          </div>
        </div>
      ) : null}
    </ListKeyCtx.Provider>
  );
}

export const Hint = ({ children }: { children: ReactNode }) => <p className="mu hint" style={{ marginTop: 0 }}>{children}</p>;
