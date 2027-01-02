'use client';
import { cleanHtml } from '@/lib/cleanHtml';
import { DEFAULT_PHOTO } from '@/lib/photoFallback';
import { createPortal } from 'react-dom';
import { scheduleTimerMatches, stopTimer, RUN_KEY } from '@/lib/timerCore';
import { scheduleDayMinute } from '@/lib/shiftSchedule';
import { createContext, FormEvent, Fragment, InputHTMLAttributes, ReactNode, lazy, startTransition, Suspense, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ACTIVITY_USING, ASK_FIRST, C, isPinned, pinPatch, COUNTRY_CODES, delegName, Field, jobLabel, inScope, LEARNING_RESOURCES, monthlyLabel, placeTitle, PRODCAT_KEY, type RefCreateTarget, timeOfDay, UNITS, workDefaults, workOptionLogo } from '@/lib/config';
import { shortUrl, splitLinks } from '@/lib/links';
import { goalToTodo, todoToGoal } from '@/lib/convertTask';
import { MEAL_SLOTS } from '@/lib/meals';
import { blocksOf, boldParts, indentLines, inList, isFormatted, ListNode, nextMarker, toggleList } from '@/lib/richtext';
import { colourCss } from '@/lib/colours';
import { fullInMemory, keepSmallCopy, loadFull, smallCopy } from '@/lib/photocache';
import { scopeLocked, setScope, useScope } from '@/lib/scope';
import { useLocalPreference } from '@/lib/useLocalPreference';
import { fromCommas, DAYS, fmtDate, fmtDateTime, fmtTime, maskLast4, money, moneyFine, today, weekDays, daysAgo } from '@/lib/util';
import { budgetBaseUnitPrice } from '@/lib/baseUnitPrice';
import { OTHER_EXPENSE_BANK } from '@/lib/bankflow';
import { expenseGstRate, gstAmounts, productCategoryGstRates } from '@/lib/expenseGst';
import { budgetPayType, emiCount } from '@/lib/budgetEmi';
import { budgetAreaChanges } from '@/lib/budgetAreaSync';
import { budgetRoleFields, linkedBudgetRole, roleBudgetFields } from '@/lib/roleBudget';
import { placeManyIn, usePointerSort } from './PointerSort';
import { resetTableSizes } from './TableResize';
import { useGroupedRowDrag } from './GroupedRowDrag';
import { isWordDocument } from '@/lib/docWord';
import { WORD_BUDGET_LABEL, wordBudgetAttachmentIds } from '@/lib/wordBudget';
import { attDB, shrinkImage, useStore } from '@/lib/store';
import { isMapsLink, parseMapsLink } from '@/lib/geo';
import { nameKey, PROD_CATS_KEY, prodCatNames, prodIcon, prodLabel, uniqByName } from '@/lib/categories';
import { Cropper } from './Cropper';
import { appLang, t } from '@/lib/i18n';
import { registerSheet, Sheet } from '@/lib/export';
import { ActivityDetailView, Card, CopyBtn, Empty, LinkOut, MaskCell, Popup, SelAll, SelBar, UploadOverlay, useSelection, YNToggle } from './ui';
import { GroupByView, groupsBy } from './crud/GroupedCards';
import { activities, activityNamed, activityRepeat, activityRepeatTargets, ACTIVITY_SCHEDULE_KEYS, actLists, budgetActivityDetails, norm as actKey, REMOVED_ACTIVITY_KEYS, SCHED_KEYS, subActivitySources, type Activity } from '@/lib/activityList';
import { matchingSoftware, softwareNameKey, softwareVendorName } from '@/lib/software';
import { ActivityColorDot, scheduleSentencePlaces, ScheduleSentence } from './ScheduleSentence';
import { FilterBar, type OwnView, UNASSIGNED, applyFilters, exportCell, filterCount, isHiddenBy, isUnassigned, orderColumns, valIn, refLabel, sortRows, totalLabel } from './crud/listTools';

export * from './crud/GroupedCards';
export * from './crud/listTools';

const MAX_PDF = 5 * 1024 * 1024;
export const fmtStamp = (iso: string) => fmtDateTime(iso);

/** 🎲 A strong password: 16 characters with upper and lower case letters, digits and symbols (none that look alike). */
export function genPassword(n = 16) {
  const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnopqrstuvwxyz', '23456789', '!@#$%^&*-_=+?'];
  const all = sets.join('');
  const pick = (from: string) => from[crypto.getRandomValues(new Uint32Array(1))[0] % from.length];
  const chars = [...sets.map(pick), ...Array.from({ length: Math.max(0, n - sets.length) }, () => pick(all))];
  for (let i = chars.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join('');
}

/** A password box with 👁️ show / hide; `generate`: also 🎲 a strong one, previewed first (🎲 another, ✓ use it, or cancel). */
export function PasswordInput({ generate, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { generate?: boolean }) {
  const [visible, setVisible] = useState(false);
  const [note, setNote] = useState('');
  // the generated one, shown before it's used (it replaces what's there only when you say so)
  const [cand, setCand] = useState('');
  const [had, setHad] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  const open = () => { setHad(!!box.current?.value); setCand(genPassword()); };
  const use = async () => {
    const el = box.current;
    if (!el || !cand) return;
    setFieldValue(el, cand);
    setVisible(true);
    try { await navigator.clipboard.writeText(cand); setNote('✓ Using the new password (copied)'); } catch { setNote('✓ Using the new password'); }
    setCand('');
    setTimeout(() => setNote(''), 2500);
  };
  return (
    <span className="password-input">
      <input ref={box} {...props} type={visible ? 'text' : 'password'} />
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
      {generate ? <button type="button" className="password-toggle password-gen" aria-label="Generate a strong password" title="Generate a strong password" onClick={open}>🎲</button> : null}
      {note ? <small className="mu password-note" role="status">{note}</small> : null}
      {cand ? (
        <span className="password-cand" role="group" aria-label="Generated password">
          <span className="mu" style={{ fontSize: 12 }}>{had ? 'Replace the current password with:' : 'New password:'}</span>
          <code className="password-cand-v">{cand}</code>
          <span className="password-cand-act">
            <button type="button" className="fclear" onClick={() => setCand(genPassword())}>🎲 Another</button>
            <button type="button" className="btn" onClick={use}>{had ? '✓ Replace with this' : '✓ Use it'}</button>
            <button type="button" className="fclear" onClick={() => setCand('')}>Cancel</button>
          </span>
        </span>
      ) : null}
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
let pendingFind: { k: string; text: string; id?: any; intent?: 'edit' } | null = null;
// another page asked to add to a list, e.g. Clothing › "Add clothing budget": its add form opens with these values
let pendingAdd: { k: string; defaults: Record<string, string> } | null = null;
export function addInList(k: string, defaults: Record<string, string>) {
  pendingAdd = { k, defaults };
  setTimeout(() => window.dispatchEvent(new Event('lm-add')), 50);
}

/** Whether the sidebar search is about to show an item of list `k` (a page can then open on All instead of a filter tab). */
export const takeFindInList = (k: string) => { if (pendingFind?.k !== k) return null; const target = pendingFind; pendingFind = null; return target; };
export const findingIn = (k: string) => pendingFind?.k === k;
export function findInList(k: string, text: string, id?: any, intent?: 'edit') {
  pendingFind = { k, text, id, intent };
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
export async function readFileField(f: Field, fd: FormData, old: any, id: string, retained?: Set<string>): Promise<{ v: any } | { err: string }> {
  const file = fd.get(f.n) as File | null;
  const url = String(fd.get(`${f.n}__url`) || '').trim();
  const dropOld = () => old && !old.url && !retained?.has(String(old.id)) && attDB.remove(old.id).catch(() => {});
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
    const attachmentId = retained?.has(id) ? `${id}-${crypto.randomUUID()}` : id;
    const meta = { id: attachmentId, name: file.name, type: isPdf || file.type === 'image/png' ? file.type : 'image/jpeg' };
    await attDB.put({ ...meta, data });
    return { v: meta };
  } catch {
    return { err: 'Could not read that attachment.' };
  }
}

/**
 * More photos on a row, after its main one: those kept, plus new uploads and links. Each upload gets its own id, so
 * adding or removing one leaves the others alone.
 */
export async function readMorePics(fd: FormData, old: any[] | undefined, idBase: string, retained?: Set<string>): Promise<{ v: any[] } | { err: string }> {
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
  (old || []).forEach((a) => { if (!a.url && !still.has(a.id) && !retained?.has(String(a.id))) attDB.remove(a.id).catch(() => {}); });
  return { v: out };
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
function MultiCheck({ f, initial, list }: { f: Field; initial: string[]; list?: (k: string) => any[] }) {
  // weekday pickers list the days from the week's first day (Settings)
  const opts = f.o === DAYS ? weekDays() : (list && f.opts ? f.opts(list) : (f.o as string[]));
  const [sel, setSel] = useState<string[]>(initial.filter((o) => opts.includes(o)));
  const all = sel.length === opts.length, some = sel.length > 0 && !all;
  // values set from elsewhere in the form (setChipValues, e.g. Time of day from the start time)
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    const on = (e: Event) => setSel([...new Set((e as CustomEvent<string[]>).detail)].filter((o) => opts.includes(o)));
    el?.addEventListener('chips:set', on);
    return () => el?.removeEventListener('chips:set', on);
  }, [opts]);
  // under headings (e.g. feelings: 🌞 Pleasant, 🌿 Calm…), as chips to tick
  if (f.groups) return (
    <div className="ms ms-groups" ref={box} data-chips={f.n}>
      {f.groups.map(([g, xs]) => (
        <div key={g} className="ms-group"><b>{g}</b>
          <div>{xs.map((o) => <label key={o} className={'ms-chip' + (sel.includes(o) ? ' on' : '')}><input type="checkbox" name={f.n} value={o} checked={sel.includes(o)} onChange={(e) => setSel(e.target.checked ? [...sel, o] : sel.filter((x) => x !== o))} /> {o}</label>)}</div>
        </div>
      ))}
    </div>
  );
  return (
    <div className="ms" ref={box} data-chips={f.n}>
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

/**
 * 👁️ ⬇️ 📤 A row's file, as icon buttons (shown on hover with the row's other actions): preview it, download it, or share
 * it (the phone's / browser's share sheet with the file itself; a link is shared as its address). Without sharing, it downloads.
 */
export function AttQuickActs({ att, name, labeled = false }: { att: any; name?: string; labeled?: boolean }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSrc('');
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); URL.revokeObjectURL(src); };
  }, [src]);
  if (!att) return null;
  const label = name || att.name || 'document';
  const isPdf = att.type === 'application/pdf';
  const share = async () => {
    try {
      if (att.url) { if (navigator.share) await navigator.share({ title: label, url: att.url }); else await navigator.clipboard?.writeText(att.url); return; }
      const a = await attDB.get(att.id);
      if (!a) return;
      const blob = await (await fetch(a.data)).blob();
      const file = new File([blob], att.name || (isPdf ? 'document.pdf' : 'photo.jpg'), { type: blob.type || att.type || '' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: label });
      else await downloadAtt(att);
    } catch (err: any) { if (err?.name !== 'AbortError') console.warn('share failed', err); }
  };
  return (
    <>
      <button type="button" className={labeled ? "fclear" : "x"} title={`Preview ${label}`} aria-label={`Preview ${label}`} onClick={async (e) => { e.stopPropagation(); if (att.url) openAtt(att); else setSrc(await attBlobUrl(att)); }}>👁️{labeled ? " Preview" : null}</button>
      {att.url ? null : <button type="button" className={labeled ? "fclear" : "x"} title={`Download ${label}`} aria-label={`Download ${label}`} onClick={(e) => { e.stopPropagation(); void downloadAtt(att); }}>⬇️{labeled ? " Download" : null}</button>}
      <button type="button" className="x" title={`Share ${label}`} aria-label={`Share ${label}`} onClick={(e) => { e.stopPropagation(); void share(); }}>📤</button>
      {src ? (
        <div className="modal-bg top" onClick={(e) => { e.stopPropagation(); setSrc(''); }}>
          <div className="modal wide att-prev" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
            <div className="att-prev-hd">
              <h3>{label}</h3>
              <button type="button" className="lk" onClick={() => downloadAtt(att)}>⬇️ Download</button>
              <button type="button" className="lk" onClick={() => void share()}>📤 Share</button>
              <button type="button" className="lk" aria-label="Close" onClick={() => setSrc('')}>✕</button>
            </div>
            {isPdf ? <iframe src={src} title={label} /> : <img src={src} alt={label} />}
          </div>
        </div>
      ) : null}
    </>
  );
}

const isRequired = (f: Field) => ['text', 'number', 'password'].includes(f.t || 'text') && f.n !== 'notes' && f.n !== 'det' && !f.opt;
// a field needed only when it shows (e.g. 🏢 which business, for Work) is marked required
const fieldMark = (f: Field) => f.needWhen ? (f.showWhen ? <span className="field-mark required" title="Required">*</span> : null) : (f.opt || f.n === 'notes' || f.n === 'det')
  ? <span className="field-mark optional">(optional)</span>
  : <span className="field-mark required" title="Required">*</span>;

type Sug = { v: string; hint?: string; img?: any; rank?: number; after?: string; docId?: string; sourceId?: string; source?: string };
/** 🎨 a round swatch of a colour's name, beside the text (nothing for a name that isn't a colour). */
export const Swatch = ({ c }: { c: any }) => { const bg = colourCss(c); return bg ? <span className="swatch" style={{ background: bg }} aria-hidden="true" /> : null; };

/** Suggestions for a 'combo' / 'chips' field from its `from` sources, with an optional hint and logo per value. */
function useSuggestions(f: Field, k: string): Sug[] {
  const { list } = useStore();
  const out = new Map<string, Sug>();
  // a combo with fixed options (e.g. countries) suggests those, plus anything already typed in this list
  (f.o || []).forEach((v: string) => out.set(v.toLowerCase(), { v, hint: f.oHint }));
  (f.opts ? f.opts(list) : []).forEach((v: string) => out.set(v.toLowerCase(), { v, hint: f.oHint }));
  // 🔖 every Tags box suggests your custom tags (Lists › Custom tags) first
  if (f.t === 'tags') list('ctag').forEach((r: any) => { const v = String(r.name || '').trim().replace(/^#+/, ''); if (v) out.set(v.toLowerCase(), { v, hint: `${r.icon ? r.icon + ' ' : '🔖 '}Custom tag`, rank: -1 }); });
  (f.from || [[k, f.n]]).forEach(([c, n, label, after], i) =>
    list(c).forEach((r: any) =>
      [].concat(r[n] || []).forEach((v: string) => {
        if (f.suggestionLink && r.arch) return;
        const name = nameKey(v);
        const docId = k === 'exp' && f.n === 'desc' && c === 'cdoc' ? String(r.id) : undefined;
        const sourceId = f.suggestionLink && r.id != null ? `${c}:${r.id}` : undefined;
        const key = sourceId ?? (docId === undefined ? name : `cdoc:${docId}`);
        const photoField = f.suggestionPhotos?.[c];
        if (name && !out.has(key)) out.set(key, { v, docId, sourceId, source: c, img: photoField ? r[photoField] : undefined, hint: f.sl ? f.sl(r, c) : label, rank: i, after: after?.(r, list) || undefined });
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
export function useDropdown(items: Sug[], q: string, onPick: (v: string, as?: string, suggestion?: Sug) => void, create?: (v: string) => boolean, noun = '', swatch = false, createAs?: [string, string][], keepOpen = false, pickOnEmpty = false) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const needle = q.trim().toLowerCase();
  // a contact can be found by its phone number too (digits only, so spaces and +91 don't matter)
  const digits = needle.replace(/\D/g, '');
  const matches = items.filter((s) => !needle || s.v.toLowerCase().includes(needle) || (digits.length >= 3 && !!s.after && s.after.replace(/\D/g, '').includes(digits))).slice(0, 300);
  // `create`: typing something that isn't one of the choices offers "＋ Create" for it (last, or first when nothing matches)
  const offer = !!create && !!needle && !items.some((s) => s.v.toLowerCase() === needle) && create(q.trim());
  // `createAs`: one "＋ Add “…” as …" per kind (a contact, a vendor…)
  const shown: (Sug & { isNew?: boolean; as?: [string, string] })[] = offer ? [...matches, ...(createAs?.length ? createAs.map((a) => ({ v: q.trim(), isNew: true, as: a })) : [{ v: q.trim(), isNew: true }])] : matches;
  const pick = (s: typeof shown[number]) => { onPick(s.v, s.as?.[0], s); setOpen(keepOpen); setHi(0); };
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
    if (e.key === 'Enter' && open && shown[hi] && (needle || keepOpen || pickOnEmpty)) { e.preventDefault(); pick(shown[hi]); return true; }
    if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); return true; }
    return false;
  };
  const menu =
    open && shown.length ? (
      <ul className="sug-list" role="listbox">
        {shown.map((s, i) => (
          <li
            key={(s.sourceId ?? (s.docId === undefined ? s.v : `cdoc:${s.docId}`)) + (s.as ? `|${s.as[0]}` : '')}
            role="option"
            aria-selected={i === hi}
            className={i === hi ? 'on' : ''}
            onMouseEnter={() => setHi(i)}
            // mousedown, not click: keeps focus in the input so onBlur doesn't close the list first
            onMouseDown={(e) => { e.preventDefault(); pick(s); }}
          >
            {s.isNew ? <span className="sug-new">{s.as ? <>＋ Add “{s.v}” as {s.as[1]}</> : <>＋ Create {noun ? `${noun} ` : ''}“{s.v}”</>}</span> : <>
            {s.img ? <AttImg att={s.img} alt="" className="logo" /> : null}
            {swatch ? <Swatch c={s.v} /> : null}
            <span>{s.v}{s.after ? <span className="mu"> {s.after}</span> : null}</span>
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

/** Use the site's hostname for the favicon lookup, without sending the rest of the website URL. */
function suggestVendorLogo(form: HTMLFormElement) {
  const website = form.elements.namedItem('web');
  const logo = form.elements.namedItem('logo__url');
  const upload = form.elements.namedItem('logo');
  if (!(website instanceof HTMLInputElement) || !(logo instanceof HTMLInputElement)) return;
  // Once the suggestion has been edited or cleared, leave the user's choice alone.
  if (logo.value !== (logo.dataset.websiteFavicon || '') || (upload instanceof HTMLInputElement && upload.files?.length)) return;
  let favicon = '';
  const entered = website.value.trim();
  if (isUrl(entered)) {
    try {
      const { hostname } = new URL(entered);
      if (hostname.includes('.')) favicon = `https://icons.duckduckgo.com/ip3/${encodeURIComponent(hostname)}.ico`;
    } catch { /* A partially entered website has no favicon yet. */ }
  }
  if (favicon === logo.value) return;
  logo.dataset.websiteFavicon = favicon;
  setFieldValue(logo, favicon);
}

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

/**
 * Address box: suggestions while typing from Google Places (the Google Maps API key in Settings, or the app's built-in one),
 * with "Open in Google Maps" and a Google map preview of whatever's typed.
 */
export function AddressInput({ f, initial }: { f: Field; initial: string }) {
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
    // wait for a pause in typing (fewer paid Google calls)
    timer.current = setTimeout(async () => {
      setBusy(true);
      let list: string[] = [], from = '';
      if (!key) from = 'No suggestions: add a Google Maps API key in Settings › 🗺️ Google Maps';
      else {
        try { list = await googlePlaces(q.trim(), key); from = 'Google'; }
        catch (e: any) { from = `Google said: ${e.message}`; }
      }
      setHits([...new Set(list)]); setSrc(from);
      setOpen(true); setHi(-1);
      setBusy(false);
    }, 400);
  };
  const pick = (a: string) => { if (ref.current) setFieldValue(ref.current, a); setV(a); setOpen(false); setHits([]); };
  return (
    <span className="addr">
      <span style={{ position: 'relative', display: 'block' }}>
        <input
          aria-label={f.l}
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
export function Combo({ f: field, k, initial, initialLink = '' }: { f: Field; k: string; initial: string; initialLink?: string }) {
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
  const [linkedSource, setLinkedSource] = useState(initialLink);
  const sourceBox = useRef<HTMLInputElement>(null);
  const previousSource = useRef(linkedSource);
  useEffect(() => {
    if (previousSource.current === linkedSource) return;
    previousSource.current = linkedSource;
    sourceBox.current?.dispatchEvent(new CustomEvent('chips:changed', { bubbles: true, detail: field.suggestionLink }));
  }, [linkedSource, field.suggestionLink]);
  // `create` (e.g. 'merchant'): a name that isn't one of the suggestions is offered as "＋ Create merchant “…”"
  const { list: lst, add: addRow } = useStore();
  const scope = useScope();
  // ＋ Add “…” as a contact / a vendor: added there now, so it's found by name when the row is saved
  const expenseName = k === 'exp' && f.n === 'desc';
  const pickAs = (v: string, as?: string, suggestion?: Sug) => {
    const input = ref.current!;
    setFieldValue(input, v);
    if (f.suggestionLink) setLinkedSource(suggestion?.sourceId || '');
    if (expenseName) input.dataset.documentChoice = suggestion?.docId ?? '';
    // 🍳 Food logger "Made by whom": picking an Organization/Contact auto-sets Homemade vs Outside
    if (k === 'meal' && field.n === 'madeBy') {
      const src = suggestion?.source;
      const paired = input.form?.elements.namedItem('source') as HTMLSelectElement | null;
      const name = v.trim().toLowerCase();
      const isVen = src === 'ven' || (name && lst('ven').some((x: any) => String(x.name || '').trim().toLowerCase() === name));
      const isCon = src === 'con' || (name && lst('con').some((x: any) => String(x.name || '').trim().toLowerCase() === name));
      if (paired && isVen) { paired.value = 'Outside'; paired.dispatchEvent(new Event('change', { bubbles: true })); }
      else if (paired && isCon) { paired.value = 'Homemade'; paired.dispatchEvent(new Event('change', { bubbles: true })); }
    }
    const n = v.trim(), low = n.toLowerCase();
    if (!as || !n) return;
    const now = new Date().toISOString();
    if (as === 'con' && !lst('con').some((x: any) => String(x.name || '').trim().toLowerCase() === low))
      addRow('con', { id: Date.now(), created: now, name: n, cc: '+91', side: scope === 'work' ? 'Professional' : 'Personal', close: 'Not so close', langs: [] });
    if (as === 'ven' && !lst('ven').some((x: any) => String(x.name || '').trim().toLowerCase() === low))
      addRow('ven', { id: Date.now(), name: n, logo: null, web: '', phone: '', addr: '', notes: '', created: now });
    // 🏭 a new business nature: kept in Lists › Business natures
    if (as === 'bnat' && !lst('bnat').some((x: any) => String(x.name || '').trim().toLowerCase() === low))
      addRow('bnat', { id: Date.now(), name: n, created: now });
    // Food logger: creating a new maker implies the source kind
    if (k === 'meal' && field.n === 'madeBy' && (as === 'con' || as === 'ven')) {
      const paired = input.form?.elements.namedItem('source') as HTMLSelectElement | null;
      if (paired) paired.value = as === 'ven' ? 'Outside' : 'Homemade';
    }
  };
  const dd = useDropdown(items, q, pickAs, f.create || f.createAs ? () => true : undefined, f.create || '', false, f.createAs);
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
        onChange={(e) => { if (expenseName) delete e.currentTarget.dataset.documentChoice; if (f.suggestionLink) setLinkedSource(''); setQ(e.target.value); dd.setHi(0); }}
        onKeyDown={(e) => dd.onKey(e)}
      />
      {f.suggestionLink ? <input ref={sourceBox} type="hidden" name={f.suggestionLink} value={linkedSource} /> : null}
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

export function Chips({ f, k, initial, hash }: { f: Field; k: string; initial: string[]; hash?: boolean }) {
  const { list: lst, add: addRow } = useStore();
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
  const suggestions = useSuggestions(f, k);
  const items = suggestions.filter((s) => !vals.some((x) => x.toLowerCase() === s.v.toLowerCase()));
  // tells the form, which can't see these as it does a box being typed in
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } box.current?.dispatchEvent(new CustomEvent('chips:changed', { bubbles: true, detail: f.n })); }, [vals, f.n]);
  const addVal = (v: string, as?: string) => {
    v = v.trim();
    if (hash) v = v.replace(/^#+/, '').trim();
    const destination = as || (!f.noCreate && f.createAs?.length === 1 ? f.createAs[0][0] : undefined);
    const source = f.from?.find(([key]) => key === destination);
    const matching = items.find((x) => x.v.trim().toLowerCase() === v.toLowerCase());
    if (f.noCreate && !source && !matching) return;
    if (v && source) {
      const [key, field] = source;
      const existing = lst(key).find((row: any) => String(row[field] || '').trim().toLowerCase() === v.toLowerCase());
      if (existing) v = String(existing[field]);
      else addRow(key, { id: Date.now(), [field]: v, created: new Date().toISOString() });
    } else if (f.noCreate && matching) v = matching.v;
    if (v && !vals.some((x) => x.toLowerCase() === v.toLowerCase())) setVals([...vals, v]);
    setQ('');
  };
  // a name not used yet offers "＋ Create" unless this field only allows configured choices
  // 🔢 `qtyIn`: how many of each (×), kept in that hidden field as JSON, so the form's figures can count them
  const [qty, setQtyState] = useState<Record<string, string>>({});
  const qtyBox = () => (f.qtyIn ? (box.current?.closest('form')?.elements.namedItem(f.qtyIn) as HTMLInputElement | null) : null);
  useEffect(() => { if (!f.qtyIn) return; try { setQtyState(JSON.parse(qtyBox()?.value || '{}') || {}); } catch {} }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const setQty = (v: string, n: string) => {
    const next = { ...qty, [v]: n };
    if (!n || n === '1') delete next[v];
    setQtyState(next);
    const el = qtyBox();
    if (el) { el.value = Object.keys(next).length ? JSON.stringify(next) : ''; box.current?.dispatchEvent(new CustomEvent('chips:changed', { bubbles: true, detail: f.n })); }
  };
  useEffect(() => { if (!f.qtyIn) return; const gone = Object.keys(qty).filter((x) => !vals.includes(x)); if (gone.length) { const next = { ...qty }; gone.forEach((x) => delete next[x]); setQtyState(next); const el = qtyBox(); if (el) el.value = Object.keys(next).length ? JSON.stringify(next) : ''; } }, [vals]); // eslint-disable-line react-hooks/exhaustive-deps
  const canCreate = !f.noCreate || f.createAs?.length;
  const dd = useDropdown(items, q, addVal, canCreate ? (v) => !vals.some((x) => x.toLowerCase() === v.replace(hash ? /^#+/ : /^$/, '').toLowerCase()) : undefined, f.create || '', !!f.swatch, f.noCreate ? f.createAs : undefined, f.keepSuggestionsOpen);
  return (
    <div className="chips sug" ref={box} data-chips={f.n}>
      {vals.map((v) => {
        const suggestion = suggestions.find((item) => nameKey(item.v) === nameKey(v));
        return <span key={v} className={suggestion?.img ? 'tag withpic' : 'tag'}>
          {suggestion?.img ? <AttImg att={suggestion.img} alt="" className="logo" /> : null}
          {f.swatch ? <Swatch c={v} /> : null}{hash ? '#' : ''}{v}{suggestion?.after ? ` ${suggestion.after}` : ''}
          {f.qtyIn ? <label className="chip-qty" title="How many">×<input type="number" min="0.25" step="0.25" inputMode="decimal" value={qty[v] || '1'} aria-label={`How many ${v}`} onChange={(e) => setQty(v, e.target.value)} /></label> : null}
          <button type="button" aria-label={`Edit ${v}`} title={`Edit ${v}`} onClick={() => { setVals(vals.filter((x) => x !== v)); setQ(v); requestAnimationFrame(() => box.current?.querySelector<HTMLInputElement>('input:not([type="hidden"])')?.focus()); }}>✎</button>
          <button type="button" aria-label={`Remove ${v}`} title={`Remove ${v}`} onClick={() => setVals(vals.filter((x) => x !== v))}>×</button>
          <input type="hidden" name={f.n} value={v} />
        </span>;
      })}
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
export function AttImg({ att, alt, className, style, eager = false }: { att: any; alt: string; className?: string; style?: React.CSSProperties; eager?: boolean }) {
  const [src, setSrc] = useState(att.url || (att.id ? fullInMemory(String(att.id)) : ''));
  const [bad, setBad] = useState(false);
  // fetched once it's near the screen: first a small copy, then the full image
  const [near, setNear] = useState(eager);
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
      if (!data) { if (on && !shown && !had) setBad(true); return; } // the file is gone: the default picture
      keepSmallCopy(id, data);
      shown = true;
      if (on) setSrc(data);
    }).catch(() => {});
    return () => { on = false; };
  }, [att.id, att.url, near]);
  if (bad) return <img src={DEFAULT_PHOTO} alt={alt} className={(className ? className + ' ' : '') + 'photo-default'} style={style} title="Couldn’t load this photo" draggable={false} data-fallback="1" />;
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
  const { list } = useStore();
  const [coverFields, setCoverFields] = useState<Record<string, FormDataEntryValue>>({});
  useEffect(() => {
    const form = fileBox.current?.form;
    if (!form || !f.photoFallback) return;
    const read = () => setCoverFields(Object.fromEntries(new FormData(form)));
    read();
    form.addEventListener('input', read);
    form.addEventListener('change', read);
    form.addEventListener('chips:changed', read);
    return () => {
      form.removeEventListener('input', read);
      form.removeEventListener('change', read);
      form.removeEventListener('chips:changed', read);
    };
  }, [f.photoFallback]);
  const inherited = f.photoFallback?.(list, coverFields);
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
      {inherited && !prev && (!current || rm) ? (
        <span className="mu"><AttImg att={inherited} alt="Linked cover image" className="fprev" />Using the linked cover image</span>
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
function RefAdd({ f, initial, self }: { f: Field; initial: string; self?: string }) {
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
  const create = (typed?: string) => {
    const n = (typed ?? name).trim();
    if (!n) return;
    const have = list(f.ref!).filter((r: any) => !f.linkIf || f.linkIf(r)).find((r: any) => String(r[nameF] || '').trim().toLowerCase() === n.toLowerCase());
    const id = have ? have.id : Date.now();
    if (!have) add(f.ref!, { id, ...f.addNewWith, [nameF]: n, created: new Date().toISOString() });
    setNaming(false); setName('');
    pick(String(id));
  };
  // (a row picking from its own list isn't offered itself); a name typed that isn't there is created from the list
  const opts: PickOpt[] = refOpts(f, list).filter((o) => !self || o.v !== self);
  return (
    <>
      <span className="refadd-row">
        <SearchPick opts={opts} value={v} onPick={pick} none={f.none || '—'} label={f.l} onCreate={(n) => create(n)} createNoun={f.addNew} />
      </span>
      <input ref={box} type="hidden" name={f.n} value={v} />
      {naming ? (
        <span className="refadd">
          <input autoFocus value={name} placeholder={`New ${f.addNew}'s name`} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); create(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setNaming(false); } }} />
          <button type="button" className="fclear" onClick={() => create()}>Add</button>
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
  const [, refreshOpts] = useState(0);
  useEffect(() => {
    const form = ref.current?.form;
    if (!form || !f.formOpts) return;
    const refresh = () => refreshOpts((v) => v + 1);
    refresh();
    form.addEventListener('change', refresh);
    form.addEventListener('input', refresh);
    return () => { form.removeEventListener('change', refresh); form.removeEventListener('input', refresh); };
  }, [f.formOpts]);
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
  const values = ref.current?.form ? new FormData(ref.current.form) : null;
  const opts = f.formOpts && values ? f.formOpts(list, values) : alt && f.alt ? f.alt.opts(list, dep) : f.opts ? f.opts(list) : f.o!;
  const vic = alt && f.alt?.vic ? f.alt.vic : f.vic;
  // keep a saved value that isn't in the list (e.g. typed before this became a dropdown) so editing doesn't lose it
  const ic = (v: string) => { const i = vic?.(list, v); return i ? i + ' ' : ''; };
  const known = !cur || opts.some((o: any) => (typeof o === 'string' ? o === cur : o.g === cur || o.o.some((x: string) => `${o.g} › ${x}` === cur)));
  if (f.split) return <SplitSelect f={f} cur={cur} opts={opts} ic={ic} selRef={ref} key={alt ? `alt-${dep}` : 'main'} />;
  const flat = flatOptions(opts);
  const label = f.optionLabel ?? ((value: string) => value);
  if (!f.nativeSelect && flat.length > LONG_LIST) {
    const first = f.none ? '' : flat[0]?.v ?? '';
    const pickOpts = [...(known || !cur ? [] : [{ v: String(cur), l: String(cur) }]), ...flat.map((o) => ({ v: o.v, l: `${ic(o.v)}${label(o.l)}` }))];
    return <PickField key={alt ? `alt-${dep}` : 'main'} boxRef={ref} name={f.n} label={f.l} none={f.none || 'Select…'} opts={pickOpts} initial={String(cur ?? f.default ?? first)} />;
  }
  return (
    <select ref={ref} name={f.n} defaultValue={cur ?? f.default ?? (f.none ? '' : undefined)} key={alt ? `alt-${dep}` : 'main'} required={!!f.must} data-must={f.must ? '1' : undefined} data-respect={f.n === 'respect' ? '' : undefined}>
      {f.none ? <option value="">{f.none}</option> : null}
      {known ? null : <option value={cur}>{cur}</option>}
      {opts.map((o: any) =>
        typeof o === 'string' ? (
          <option key={o} value={o}>{ic(o)}{label(o)}</option>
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
export const splitPhoneNumber = (value: string, selectedCode = '+91') => {
  const text = value.trim();
  const digits = text.replace(/\D/g, '');
  const international = text.startsWith('+') || text.startsWith('00');
  const full = text.startsWith('00') ? digits.slice(2) : digits;
  const detected = international ? [...COUNTRY_CODES].sort(([a], [b]) => b.length - a.length).find(([code]) => full.startsWith(code.slice(1)))?.[0] : undefined;
  const code = detected || selectedCode;
  const input = text.startsWith('00') ? '+' + full : text;
  return { code, number: phoneDigits(input, code).slice(0, code === '+91' ? 10 : 15) };
};
function PhoneInput({ f, initial, code: start }: { f: Field; initial: string; code: string }) {
  const [code, setCode] = useState(() => splitPhoneNumber(initial, start).code);
  const [num, setNum] = useState(() => splitPhoneNumber(initial, start).number);
  const india = code === '+91';
  return (
    <div style={{ display: 'flex', gap: 4 }}>
      <select name={f.cc || 'cc'} value={code} onChange={(e) => { setCode(e.target.value); setNum((n) => n.slice(0, e.target.value === '+91' ? 10 : 15)); }} style={{ width: 'auto', flex: 'none' }}>
        {COUNTRY_CODES.map(([c, flag]) => (
          <option key={c} value={c}>{flag} {c}</option>
        ))}
      </select>
      <input name={f.n} type="tel" inputMode="numeric" autoComplete="tel-national" placeholder={india ? '10-digit number' : 'Number'}
        value={num} onChange={(e) => { const parsed = splitPhoneNumber(e.target.value, code); setCode(parsed.code); setNum(parsed.number); }}
        onPaste={(e) => {
          const text = e.clipboardData.getData('text').trim();
          if (!text || !/^[+\d\s().-]+$/.test(text) || !/\d/.test(text)) return;
          e.preventDefault();
          const input = e.currentTarget;
          const fullNumber = text.startsWith('+') || text.startsWith('00') || text.replace(/\D/g, '').length >= 10;
          const value = fullNumber ? text : num.slice(0, input.selectionStart ?? num.length) + text + num.slice(input.selectionEnd ?? num.length);
          const parsed = splitPhoneNumber(value, code);
          setCode(parsed.code); setNum(parsed.number);
        }}
        maxLength={india ? 10 : 15} pattern={india ? '\\d{10}' : '\\d{4,15}'} title={india ? 'An Indian mobile number: 10 digits, without +91' : 'Digits only, without the country code'}
        style={{ minWidth: 0, flex: 1 }} />
    </div>
  );
}

/** A 'ref' that takes several (`many`): a tick box per row (and extra choice), e.g. the businesses a vendor serves. */
export function RefMany({ f, initial }: { f: Field; initial: string[] }) {
  const { list } = useStore();
  const [selection, setSel] = useState<string[]>(initial);
  const sel = f.refIds?.(list, selection) ?? selection;
  // 👤 Me (your own contact) first, so it's always there to pick
  const own = (r: any) => f.ref === 'con' && !!r?.self;
  const rows = list(f.ref!);
  const refs = rows.filter((r: any) => !own(r)).map((r: any): [string, ReactNode] => {
    const id = String(r.id);
    const img = refPhoto(f, list, id, r);
    return [id, <span className="withpic">{img ? <AttImg att={img} alt="" className="logo" /> : null}{f.rl ? f.rl(r) : r.id}</span>];
  });
  const extras = refExtras(f, list).map(([id, label]): [string, ReactNode] => {
    const img = refPhoto(f, list, id);
    return [id, img ? <span className="withpic"><AttImg att={img} alt="" className="logo" />{label}</span> : label];
  });
  const choices: [string, ReactNode][] = [
    ...rows.filter(own).map((r: any): [string, ReactNode] => [String(r.id), `👤 ${r.name || 'Me'}`]),
    ...(f.refsFirst ? [...refs, ...extras] : [...extras, ...refs]),
  ];
  const validIds = f.refIds ? new Set(f.refIds(list, choices.map(([id]) => id))) : null;
  const opts = validIds ? choices.filter(([id]) => validIds.delete(id)) : choices;
  // nothing to pick yet: a search box that can ＋ create one (`addNew`), else a note
  if (!opts.length && !(f.search && (f.addNew || f.addNewOptions?.length))) return <span className="mu">{f.none || 'Nothing to pick yet'}</span>;
  if (f.search) return <RefManySearch f={f} opts={opts} sel={sel} setSel={setSel} />;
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

/** A searchable multi-choice field with selected choices shown as chips. */
function MultiSearch({ f, initial, choices }: { f: Field; initial: string[]; choices: string[] }) {
  const [sel, setSel] = useState<string[]>(initial);
  return <RefManySearch f={f} opts={choices.map((choice) => [choice, choice])} sel={sel} setSel={setSel} />;
}

function RefManySearch({ f, opts, sel, setSel }: { f: Field; opts: [string, ReactNode][]; sel: string[]; setSel: (v: string[]) => void }) {
  const { list, add, readOnly } = useStore();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const createTargets = readOnly ? [] : f.addNewOptions ?? (f.addNew && f.ref
    ? [{ ref: f.ref, noun: f.addNew, defaults: f.addNewWith }]
    : []);
  const nameField = (ref: string) => C[ref]?.f.find((field) => !field.t || field.t === 'text' || field.t === 'combo')?.n || 'name';
  const existing = (ref: string, name: string) => {
    const field = nameField(ref);
    return list(ref).find((row) => nameKey(row[field]) === nameKey(name));
  };
  const create = ({ ref, defaults }: RefCreateTarget) => {
    const name = q.trim();
    if (!name || readOnly) return;
    const have = existing(ref, name);
    let id = have?.id ?? Date.now();
    if (!have) {
      const ids = new Set(list(ref).map((row) => String(row.id)));
      while (ids.has(String(id))) id++;
      add(ref, { ...defaults, id, [nameField(ref)]: name, created: new Date().toISOString() });
    }
    const value = ref === f.ref ? String(id) : `${ref}:${id}`;
    if (!sel.includes(value)) pick(value);
    else { setQ(''); setHi(0); }
  };
  const text = (n: ReactNode): string => (typeof n === 'string' ? n : (n as any)?.props?.children ? ([] as any[]).concat((n as any).props.children).map(text).join('') : '');
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  // what's typed exactly first, then names starting with it, then the rest (in their order)
  const qq = q.trim().toLowerCase();
  const rank = (l: ReactNode) => { const t = text(l).toLowerCase().replace(/^[^\p{L}\p{N}]+/u, '').trim(); return !qq ? 0 : t === qq ? 0 : t.startsWith(qq) ? 1 : 2; };
  const found = opts.filter(([v, l]) => !sel.includes(v) && words.every((w) => text(l).toLowerCase().includes(w))).map((o, i) => [o, rank(o[1]), i] as const).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([o]) => o).slice(0, 30);
  const createOptions = q.trim() ? createTargets.filter((target) => !existing(target.ref, q)) : [];
  const optionCount = found.length + createOptions.length;
  const pick = (v: string) => { setSel([...sel, v]); setQ(''); setHi(0); };
  return (
    <div className="refms">
      {sel.map((v) => <input key={'h' + v} type="hidden" name={f.n} value={v} />)}
      {/* a required one (not `opt`) needs at least one picked: the browser stops the save and says so */}
      {f.opt ? null : <input tabIndex={-1} aria-hidden="true" className="refms-req" required value={sel.length ? 'ok' : ''} onChange={() => {}} ref={(input) => { input?.setCustomValidity(sel.length ? '' : `Select an option for ${f.l}.`); }} />}
      {sel.length ? <div className="refms-chips">{sel.map((v) => { const l = opts.find(([x]) => x === v)?.[1] ?? v; return <span key={v} className="tag refms-chip" data-season={f.n === 'season' ? v : undefined}>{l}<button type="button" className="x" aria-label={`Remove ${text(l)}`} onClick={() => setSel(sel.filter((x) => x !== v))}>✕</button></span>; })}</div> : null}
      <div className="sug-wrap" style={{ position: 'relative' }}>
        <input type="search" value={q} placeholder={f.ph || `🔎 Search ${f.l.toLowerCase()} to add`} aria-label={`Search ${f.l}`} autoComplete="off"
          onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setHi(Math.max(0, Math.min(hi + 1, optionCount - 1))); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(Math.max(hi - 1, 0)); }
            else if (e.key === 'Enter') { e.preventDefault(); if (found[hi]) pick(found[hi][0]); else if (createOptions[hi - found.length]) create(createOptions[hi - found.length]); }
            else if (e.key === 'Escape') setOpen(false);
            else if (e.key === 'Backspace' && !q && sel.length) setSel(sel.slice(0, -1));
          }} />
        {open && (optionCount > 0 || q) ? (
          <ul className="sug-list" role="listbox">
            {found.map(([v, l], i) => <li key={v} role="option" aria-selected={i === hi} data-season={f.n === 'season' ? v : undefined} className={i === hi ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); pick(v); }}>{l}</li>)}
            {createOptions.map((target, i) => (
              <li key={target.ref} role="option" aria-selected={hi === found.length + i}
                className={'sug-create' + (hi === found.length + i ? ' on' : '')}
                onMouseDown={(e) => { e.preventDefault(); create(target); }}>
                ＋ Create “{q.trim()}” as a new {target.noun}
              </li>
            ))}
            {!optionCount ? <li className="mu">No match</li> : null}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

function Input({ f, defaults, cc, k, current }: { f: Field; defaults?: Record<string, any>; cc?: string; k: string; current?: any }) {
  const t = f.t || 'text';
  const { list } = useStore();
  if (t === 'ref' && f.many) return <RefMany f={f} initial={([] as any[]).concat(defaults?.[f.n] ?? []).map(String).filter(Boolean)} />;
  // ＋ a pick that can add a new one always shows its ＋ Create button (searchable as well)
  if (t === 'ref' && f.addNew) return <RefAdd f={f} initial={String(defaults?.[f.n] ?? '')} self={f.ref === k && defaults?.id != null ? String(defaults.id) : undefined} />;
  if (t === 'ref' && (f.search || f.ref === 'biz' || f.ref === 'wk')) return <RefSearch f={f} initial={String(defaults?.[f.n] ?? '')} self={f.ref === k && defaults?.id != null ? String(defaults.id) : undefined} />;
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
  if (t === 'combo') return <Combo f={f} k={k} initial={String(defaults?.[f.n] ?? '')}
    initialLink={f.suggestionLink ? String(defaults?.[f.suggestionLink] ?? '') : undefined} />;
  if (t === 'chips') return <Chips f={f} k={k} initial={[].concat(defaults?.[f.n] || [])} />;
  if (t === 'links') return <LinksInput f={f} initial={[].concat(defaults?.[f.n] || [])} />;
  // tags pick from the ones already used in this list, or create a new one
  if (t === 'tags') return <Chips f={f} k={k} hash initial={[].concat(defaults?.[f.n] || [])} />;
  if (t === 'file') return <FilePick f={f} current={current} />;
  // 🔎 a long choice list (search): picked from a searchable dropdown, as chips
  if (t === 'multi' && f.search) return <MultiSearch f={f} choices={f.opts?.(list) ?? (f.o as string[] | undefined) ?? []} initial={([] as string[]).concat(defaults?.[f.n] || [])} />;
  if (t === 'multi') return <MultiCheck f={f} initial={([] as string[]).concat(defaults?.[f.n] || [])} list={list} />;
  if (t === 'checkbox') {
    return <input name={f.n} type="checkbox" defaultChecked={!!defaults?.[f.n]} />;
  }
  if (t === 'phone') return <PhoneInput f={f} initial={String(defaults?.[f.n] ?? '')} code={String(defaults?.[f.cc || 'cc'] || cc || '+91')} />;
  // 😊 big buttons in a row (the mood faces), one picked
  if (t === 'select' && f.pills) return (
    <div className="pills" role="radiogroup" aria-label={f.l}>
      {((f.o || []) as string[]).slice().reverse().map((o, i) => { const [ic, ...w] = o.split(' '); return (
        <label key={o} className="pill"><input type="radio" name={f.n} value={o} defaultChecked={defaults?.[f.n] === o} required={!f.opt && i === 0} /><span className="pill-ic">{ic}</span><small>{w.join(' ')}</small></label>
      ); })}
    </div>
  );
  // 🔎 a choice you can type to find (e.g. the Time Tracker's category)
  if (t === 'select' && f.search) return <SelectSearch f={f} initial={String(defaults?.[f.n] ?? '')} />;
  if (t === 'select') return <SelectBox f={f} cur={defaults?.[f.n]} />;
  const def = defaults?.[f.n] ?? (t === 'date' && !f.blank && f.n !== 'dob' ? today() : f.now ? new Date().toTimeString().slice(0, 5) : '');
  if (t === 'color') return <input name={f.n} type="color" defaultValue={String(def || '#5b8ff9')} required={isRequired(f)} title={f.ph} />;
  // editing a row saved as "not sure" opens with the box ticked
  if (f.unsure) return <UnsureInput f={f} t={t} def={String(def)} startUnsure={defaults && f.n in defaults ? defaults[f.n] === '' : !!f.unsureFirst} />;
  if (t === 'password') return <PasswordInput name={f.n} defaultValue={def} required={isRequired(f)} placeholder={f.ph} autoComplete="new-password" generate />;
  if (t === 'checklist') {
    const schedule = f.n === 'sub' && SCHED_KEYS.some((key) => key === k);
    return <ChecklistInput name={f.n} initial={defaults?.[f.n]} budLink={f.budLink} subCat={f.subCat} subWhy={f.subWhy} stepSchedule={f.stepSchedule} independent={schedule} scheduleLayout={schedule || (f.n === 'sub' && k === 'workScheduleActivity')} />;
  }
  if (f.n === 'notes' || f.para) return <NotesInput name={f.n} def={String(def)} ph={f.ph} />;
  const deadlineTime = ['byT', 'dueT'].includes(f.n);
  if (t === 'time' && f.opt && (deadlineTime || f.clearTime)) return (
    <span className="date-y">
      <input name={f.n} type="time" defaultValue={def} />
      <button type="button" className="fclear" aria-label={deadlineTime ? 'Clear deadline time' : `Clear ${f.l.toLowerCase()}`} onClick={(e) => {
        const field = e.currentTarget.previousElementSibling as HTMLInputElement;
        const end = deadlineTime ? field.form?.elements.namedItem('to') : null;
        if (field.value && end instanceof HTMLInputElement && end.value === field.value) setFieldValue(end, '');
        setFieldValue(field, '');
      }}>Clear</button>
    </span>
  );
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

/** Resolve saved links, keeping old plain names for fields that used to store them. */
export function linkedItems(f: Field, v: any, list: (k: string) => any[]) {
  return ([].concat(v || []) as string[]).flatMap((stored) => {
    // with `amounts`, how much is kept after an @ ("bud:12@200")
    let [key, amt = ''] = String(stored).split('@');
    const [k, id] = key.split(':');
    let src = (f.links || []).find(([c]) => c === k);
    let r = src && list(k).find((x: any) => String(x.id) === id);
    const legacySource = !src && f.legacyLinkNames ? f.links?.[0] : undefined;
    if (legacySource) {
      const name = String(stored);
      const [collection, labelField] = legacySource;
      const matches = list(collection).filter((row) => nameKey(linkedName(labelField, row)) === nameKey(name));
      if (matches.length !== 1) return [{ key: name, amt: '', row: null, unit: '', name, label: legacySource[2], img: null }];
      src = legacySource;
      r = matches[0];
      key = `${collection}:${r.id}`;
      amt = '';
    }
    return src && r ? [{ key, amt, row: r, unit: f.amounts?.(r) || '', name: linkedName(src[1], r) || '—', label: src[2], img: src[3] ? r[src[3]] : null }] : [];
  });
}

/** 📏 the Base unit cell of a `links` table (e.g. a dish's ingredients): shows Budget's baseUnit, two-way synced */
function IngrBaseUnitPick({ value, options, onPick, label }: { value: string; options: string[]; onPick: (u: string) => void; label: string }) {
  const [typing, setTyping] = useState(false);
  if (typing) return (
    <input className="links-unit-in" autoFocus defaultValue={value} placeholder="e.g. tbsp" aria-label={label}
      onBlur={(e) => { const u = e.currentTarget.value.trim(); if (u) onPick(u); setTyping(false); }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { e.stopPropagation(); setTyping(false); }
        else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); e.currentTarget.blur(); }
      }} />
  );
  return (
    <select className="links-unit-sel" aria-label={label} value={value} title="From Budget · synced (changing it updates Budget too)" onChange={(e) => {
      const u = e.target.value;
      if (u === '__other') setTyping(true);
      else onPick(u);
    }}>
      <option value="">—</option>
      {value && !options.includes(value) ? <option value={value}>{value}</option> : null}
      {options.map((u) => <option key={u} value={u}>{u}</option>)}
      <option value="__other">✏️ Other…</option>
    </select>
  );
}

export function LinksInput({ f, initial }: { f: Field; initial: string[] }) {
  const { list, add, patch } = useStore();
  const [vals, setVals] = useState<string[]>(() => [...new Set(
    f.legacyLinkNames ? linkedItems(f, initial, list).map((item) => item.key) : initial,
  )]);
  // values set from elsewhere (setChipValues, e.g. an exercise's equipment copied in when it's picked)
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    const on = (e: Event) => setVals([...new Set((e as CustomEvent<string[]>).detail)]);
    el?.addEventListener('chips:set', on);
    return () => el?.removeEventListener('chips:set', on);
  }, []);
  // tells the form when the links change (e.g. a dish's ingredients, so its macros are worked out again)
  const firstRun = useRef(true);
  useEffect(() => { if (firstRun.current) { firstRun.current = false; return; } requestAnimationFrame(() => box.current?.dispatchEvent(new CustomEvent('chips:changed', { bubbles: true, detail: f.n }))); }, [vals, f.n]);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const needle = q.trim().toLowerCase();
  const keyOf = (v: string) => f.legacyLinkNames ? v : v.split('@')[0];
  const setAmt = (key: string, amt: string) => setVals(vals.map((v) => (keyOf(v) === key ? (amt ? `${key}@${amt}` : key) : v)));
  const all = (f.links || []).flatMap(([k, n, label, pf]) => list(k).filter((r: any) => !f.linkIf || f.linkIf(r)).map((r: any) => ({ key: `${k}:${r.id}`, name: linkedName(n, r), unit: f.amounts?.(r) || '', label, img: pf ? r[pf] : null })))
    .filter((x) => x.name && !vals.some((v) => keyOf(v) === x.key));
  const shown = all.filter((x) => !needle || String(x.name ?? "").toLowerCase().includes(needle) || String(x.label ?? "").toLowerCase().includes(needle)).slice(0, 50);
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
  const searchBox = (
    <>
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
              {x.img ? <AttImg att={x.img} alt={x.name} className={f.n === 'ingr' ? 'dish-ingr-photo' : 'logo'} /> : null}<span style={{ flex: 1 }}>{x.name}{x.unit ? <small className="mu"> · {x.unit}</small> : null}</span><small className="mu">{x.label}</small>
            </button>
          )) : canNew ? null : <span className="mu" style={{ display: 'block', fontSize: 12, padding: '6px 10px' }}>{all.length ? 'Nothing matches' : `Nothing to link yet: add some in ${(f.links || []).map(([, , l]) => l.replace(/^\S+ /, '') + 's').join(', ')} first.`}</span>}
        </span>
      ) : null}
    </>
  );
  // `amounts` (e.g. a dish's 🧺 Ingredients): a table of Name | Value | Base unit (live-synced with Budget)
  if (f.amounts) {
    const items = linkedItems(f, vals, list);
    const unitOpts = [...new Set([...UNITS, ...list('bud').flatMap((b: any) => [b.baseUnit, b.buyUnit].map((u: any) => String(u ?? '').trim()).filter(Boolean))])];
    const setUnit = (row: any, u: string) => { if (row && typeof patch === 'function') patch('bud', row.id, { baseUnit: u, edited: new Date().toISOString() }); };
    return (
      <div className={'links-amt' + (f.n === 'ingr' ? ' dish-ingr' : '')} ref={box} data-chips={f.n}>
        {items.length ? (
          <div className="links-amt-tw">
            <table className="links-amt-table">
              <thead>
                <tr><th>Name</th><th>Value</th><th>Base unit</th><th>Base unit price</th><th className="links-amt-rmh" /></tr>
              </thead>
              <tbody>
                {items.map((x) => (
                  <tr key={x.key}>
                    <td className="links-amt-name">
                      <span className="links-amt-namein">{x.img ? <AttImg att={x.img} alt={x.name} className="dish-ingr-photo" /> : null}<span className="links-amt-nm">{x.name}</span></span>
                      <input type="hidden" name={f.n} value={x.amt ? `${x.key}@${x.amt}` : x.key} />
                    </td>
                    <td className="links-amt-val">
                      <input className="link-amt" type="number" min="0" step="any" inputMode="decimal" value={x.amt} placeholder="How much" aria-label={`How much ${x.name}${x.unit ? ` (${x.unit})` : ''}`} onChange={(e) => setAmt(x.key, e.target.value)} />
                    </td>
                    <td className="links-amt-unit">
                      <IngrBaseUnitPick value={x.unit} options={unitOpts} label={`Base unit of ${x.name}`} onPick={(u) => setUnit(x.row, u)} />
                    </td>
                    <td className="links-amt-baseprice">
                      {x.row ? (() => { const v = budgetBaseUnitPrice(x.row); if (v === null) return '—'; const amt = +x.amt; const total = amt > 0 ? amt * v : v; return <>{money(total)}{amt > 0 ? <small className="mu"> {amt} × {money(v)}</small> : <small className="mu"> per {x.row?.baseUnit || 'unit'}</small>}</>; })() : '—'}
                    </td>
                    <td className="links-amt-rm">
                      <button type="button" className="links-amt-del" aria-label={`Remove ${x.name}`} title={`Remove ${x.name}`} onClick={() => setVals(vals.filter((v) => keyOf(v) !== x.key))}>×</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        <div className="chips sug links-amt-add">
          {searchBox}
        </div>
        <small className="mu links-amt-note">Base unit comes from Budget and stays in sync — changing it here updates Budget too.</small>
      </div>
    );
  }
  return (
    <div className={'chips sug' + (f.n === 'ingr' ? ' dish-ingr' : '')} ref={box} data-chips={f.n}>
      {linkedItems(f, vals, list).map((x) => (
        <span key={x.key} className="tag withpic">
          {x.img ? <AttImg att={x.img} alt={x.name} className={f.n === 'ingr' ? 'dish-ingr-photo' : 'logo'} /> : null}{x.name}
          <button type="button" aria-label={`Remove ${x.name}`} onClick={() => setVals(vals.filter((v) => keyOf(v) !== x.key))}>×</button>
          <input type="hidden" name={f.n} value={x.key} />
        </span>
      ))}
      {searchBox}
    </div>
  );
}

/* ---------- Checklists: items with an optional level of sub-items, e.g. a schedule activity's Sub ---------- */

type CheckItem = { t: string; activityColor?: string; delegatable?: boolean; d?: boolean; x?: 1; s?: 1; p?: any; g?: string; m?: number; b?: string | string[]; own?: 1; c?: string; n?: string; notesHtml?: string; notesTemplate?: string; deleg?: string[]; why?: string; share?: string; biz?: string[]; plc?: string[]; room?: string; from?: string; to?: string; uses?: string[]; date?: string; time?: string; kind?: 'Goal' | 'Todo'; todaySection?: string; todayOrder?: number }; // n: its notes (Lists › Activity list) // c: its own category (blank: its activity's) // b: the budget item(s) it's linked to; todaySection / todayOrder: Vision and Goals › Today groups and order; text, done, missed, sub-item, photo, delegated to (a contact id or "ven:<id>"), minutes it takes
/** A stored checklist; notes saved as plain text before become one unticked item per line. */
export const checkItems = (v: any): CheckItem[] =>
  Array.isArray(v) ? v.filter((x) => x && typeof x.t === 'string')
  : typeof v === 'string' ? v.split('\n').map((t) => t.trim()).filter(Boolean).map((t) => ({ t }))
  : [];

type ArchivedSubActivity = { id: string; index: number; parent?: string; date: string; items: CheckItem[] };

export const scheduleSubArchive = (row: { archivedSubs?: ArchivedSubActivity[] } | undefined): ArchivedSubActivity[] =>
  Array.isArray(row?.archivedSubs) ? row.archivedSubs : [];

function subGroupEnd(items: CheckItem[], start: number) {
  let end = start + 1;
  while (items[end]?.s) end++;
  return end;
}

/** Copying linked steps keeps an activity's own archived steps out of its active checklist. */
export function scheduleStepsFor(row: any, source: unknown) {
  const archived = new Set(scheduleSubArchive(row).flatMap((entry) => entry.items.map((item) => actKey(item.t))));
  const items = checkItems(source);
  if (!archived.size) return items;
  let archivedParent = false;
  return items.filter((item) => {
    const isArchived = archived.has(actKey(item.t));
    if (!item.s) archivedParent = isArchived;
    return !archivedParent && !isArchived;
  });
}

export function useScheduleSubArchive(k: string) {
  const { setKey, readOnly } = useStore();
  const change = (id: number, update: (row: any) => object | undefined) => {
    if (readOnly || !ACTIVITY_SCHEDULE_KEYS.some((key) => key === k)) return;
    setKey(k, (rows: any[] = []) => {
      const at = rows.findIndex((row) => row.id === id);
      const changes = at >= 0 ? update(rows[at]) : undefined;
      if (!changes) return rows;
      return rows.map((row, i) => i === at ? { ...row, ...changes, edited: new Date().toISOString() } : row);
    });
  };
  const archive = (rowId: number, index: number, name: string) => {
    const id = crypto.randomUUID();
    const date = today();
    change(rowId, (row) => {
      const sub = checkItems(row.sub);
      const item = sub[index];
      if (item?.t !== name) return;
      const parent = item.s ? sub.slice(0, index).reverse().find((step) => !step.s)?.t : undefined;
      const items = sub.splice(index, item.s ? 1 : subGroupEnd(sub, index) - index);
      return { sub, archivedSubs: [...scheduleSubArchive(row), { id, index, parent, date, items }] };
    });
  };
  const restore = (rowId: number, id: string) => change(rowId, (row) => {
    const archived = scheduleSubArchive(row);
    const entry = archived.find((item) => item.id === id);
    if (!entry) return;
    const sub = checkItems(row.sub);
    const items = entry.date === today() || row.rec === 'Once' ? entry.items : untick(entry.items);
    const parent = entry.parent ? sub.findIndex((step) => !step.s && step.t === entry.parent) : -1;
    let at = Math.min(entry.index, sub.length);
    if (parent >= 0) {
      at = Math.max(parent + 1, Math.min(at, subGroupEnd(sub, parent)));
    } else {
      while (sub[at]?.s) at++;
    }
    const restored = items.map(({ s, ...item }) => s && (parent >= 0 || items.length > 1) ? { ...item, s } : item);
    sub.splice(at, 0, ...restored);
    return { sub, archivedSubs: archived.filter((item) => item.id !== id) };
  });
  return { archive, restore };
}

export function ScheduleDepthMarker({ nested }: { nested?: boolean }) {
  return <span className="schedule-depth-marker" aria-hidden="true">{nested ? '- -' : '-'}</span>;
}

export const checklistMinutes = (items: CheckItem[]) => items.reduce((total, item) => total + (Number(item.m) || 0), 0);

/**
 * ♻️ A sub-activity typed again: the sub-steps it has elsewhere (this checklist first, then the others given), so they
 * needn't be typed twice. Matched by name, ignoring case and spaces; ticks and ✕ marks aren't copied. Empty if none.
 */
export function knownSubSteps(text: string, here: any[], others: any[][], at = -1): CheckItem[] {
  const key = (t: any) => String(t || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const want = key(text);
  if (!want) return [];
  for (const [list, skip] of [[here, at], ...others.map((o) => [o, -1] as const)] as const) {
    const xs = checkItems(list);
    for (let i = 0; i < xs.length; i++) {
      if (i === skip || xs[i].s || key(xs[i].t) !== want) continue;
      const kids: CheckItem[] = [];
      for (let j = i + 1; j < xs.length && xs[j].s; j++) { const { d: _d, x: _x, ...y } = xs[j]; if (y.t.trim()) kids.push(y); }
      if (kids.length) return kids;
    }
  }
  return [];
}
/**
 * 🧩 The sub-steps an activity brings when a sub-activity is linked to it: a schedule activity's own Sub items (its
 * sub-activities become sub-steps), else the sub-steps that name has under another activity. Ticks aren't copied.
 */
export function activitySteps(name: string, rows: any[], here: any[] = [], at = -1): CheckItem[] {
  const want = actKey(name);
  const row = want ? rows.find((r: any) => r && !r.arch && actKey(r.title) === want && checkItems(r.sub).length) : null;
  if (row) return checkItems(row.sub).filter((x) => !x.s && x.t.trim()).map(({ d: _d, x: _x, s: _s, ...y }) => ({ ...y, s: 1 as const }));
  return knownSubSteps(name, here, rows.map((r: any) => r?.sub), at);
}
/** An item linked to a budget item (`b`) takes its name and photo from it, so they stay the same; if that's deleted, the name it had stays. */
/** The budget items a checklist item is linked to (older items hold one id). */
/**
 * 🔗 What a sub-activity can be linked to: budget items (kept by their id, as before) and, as "<list>:<id>", your music,
 * words, movies, documentaries, podcasts, videos, web series, books, courses, contacts, people you haven't met and dishes — each with its name and photo —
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
function withSubActivityDetails(item: CheckItem, activity?: Activity): CheckItem {
  if (!activity) return item;
  return {
    ...item,
    p: activity.photo || item.p,
    c: activity.cat || item.c,
    activityColor: activity.activityColor ?? item.activityColor,
    m: item.m ?? activity.mins ?? undefined,
    n: activity.notes || item.n,
    notesHtml: activity.notesHtml ?? item.notesHtml,
    notesTemplate: activity.notesTemplate ?? item.notesTemplate,
    why: activity.why || item.why,
    share: activity.share || item.share,
    biz: activity.biz ?? item.biz,
    plc: activity.plc ?? item.plc,
    deleg: activity.deleg ?? item.deleg,
    delegatable: activity.delegatable,
    uses: activity.using ?? item.uses,
  };
}
/** Tick or untick item i: a main item takes its sub-items with it; ticking a parent's last sub-item ticks the parent. */
const tick = (items: CheckItem[], i: number, d: boolean, independent = false) => {
  const n = items.map((x) => ({ ...x }));
  const set = (j: number) => { n[j].d = d; if (d) delete n[j].x; };
  set(i);
  if (independent) return n;
  if (!n[i].s) for (let j = i + 1; j < n.length && n[j].s; j++) set(j);
  else {
    let p = i; while (p > 0 && n[p].s) p--;
    if (!n[p].s) { let all = true; for (let j = p + 1; j < n.length && n[j].s; j++) all = all && !!n[j].d; n[p].d = all; }
  }
  return n;
};
export { tick as tickChecklistItem };
/** ✕ Mark item i missed (it wasn't done, so its tick goes), or clear that; a main item takes its sub-items with it. */
const missItem = (items: CheckItem[], i: number, on: boolean, independent = false) => {
  const n = items.map((x) => ({ ...x }));
  const set = (j: number) => { if (on) { n[j].x = 1; n[j].d = false; } else delete n[j].x; };
  set(i);
  if (!independent && !n[i].s) for (let j = i + 1; j < n.length && n[j].s; j++) set(j);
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
export function SearchPick({ opts, value, onPick, none, label, className, onCreate, createNoun, showSelectedLogo }: { opts: PickOpt[]; value: string; onPick: (v: string) => void; none: string; label: string; className?: string; onCreate?: (name: string) => void; createNoun?: string; showSelectedLogo?: boolean }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const cur = opts.find((o) => o.v === value);
  const selectedLogo = showSelectedLogo && !open ? cur?.img : undefined;
  const needle = q.trim().toLowerCase();
  // a row with no name yet (e.g. a contact saved blank) is listed as "Untitled" instead of breaking the search
  const shown = [{ v: '', l: none }, ...opts.map((o) => (typeof o.l === 'string' ? o : { ...o, l: String(o.l ?? '') || 'Untitled' }))]
    .filter((o) => !needle || o.l.toLowerCase().includes(needle) || String(o.hint || '').toLowerCase().includes(needle)).slice(0, 100);
  // ＋ what's typed isn't one of the choices: create it, right in the list (first, so Enter takes it when nothing matches)
  const canCreate = !!onCreate && !!needle && !opts.some((o) => String(o.l ?? '').trim().toLowerCase() === needle);
  if (canCreate) shown.splice(shown.length && shown.some((o) => o.v) ? shown.length : 0, 0, { v: '__create', l: `＋ Create “${q.trim()}”${createNoun ? ` as a new ${createNoun}` : ''}` });
  const pick = (v: string) => { if (v === '__create') { onCreate?.(q.trim()); setQ(''); setOpen(false); setHi(0); return; } onPick(v); setQ(''); setOpen(false); setHi(0); };
  return (
    <span className={'spick sug' + (className ? ' ' + className : '') + (selectedLogo ? ' has-selected-logo' : '')}>
      {selectedLogo ? <AttImg att={selectedLogo} alt="" className="logo spick-selected-logo" /> : null}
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
            <li key={o.v || '-'} role="option" aria-selected={o.v === value} className={(i === hi ? 'on' : '') + (o.v === '__create' ? ' sug-create' : '')} onMouseEnter={() => setHi(i)} onMouseDown={(e) => { e.preventDefault(); pick(o.v); }}>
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

function refPhoto(f: Field, list: (key: string) => any[], id: string, row?: any) {
  if (f.ref === 'biz' && row) return row.logo;
  return (f.rimg && row?.[f.rimg]) || (f.ref === 'biz' || f.ref === 'wk' ? workOptionLogo(list, id, f.ref) : undefined);
}

export function workPickOptions(list: (key: string) => any[], choices: [string, string][], kind: 'biz' | 'wk' = 'biz'): PickOpt[] {
  return choices.map(([v, l]) => ({ v, l, img: workOptionLogo(list, v, kind) }));
}

/** The choices of a 'ref' field: its extra ones (e.g. vendors as "ven:<id>"), then the referenced rows. */
export const refOpts = (f: Field, list: (k: string) => any[]): PickOpt[] => [
  ...refExtras(f, list).map(([v, l]) => ({ v, l, img: refPhoto(f, list, v) })),
  ...list(f.ref!).filter((r: any) => !f.linkIf || f.linkIf(r)).map((r: any) => ({ v: String(r.id), l: f.rl ? f.rl(r) : String(r.id), img: refPhoto(f, list, String(r.id), r) })),
];

/** A 'ref' field with `search`: the SearchPick, plus the hidden value the form saves. */
/** A long list's search box, behaving as a dropdown would in its form: it submits, tells the form when picked, and takes values set from elsewhere. */
export function PickField({ name, label, none, opts, initial, boxRef, clearable, showSelectedLogo }: { name: string; label: string; none: string; opts: PickOpt[]; initial: string; boxRef?: React.RefObject<any>; clearable?: boolean; showSelectedLogo?: boolean }) {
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
      <SearchPick opts={opts} value={v} onPick={pick} none={none} label={label} showSelectedLogo={showSelectedLogo} />
      {/* ✕ an optional pick can be emptied again */}
      {clearable && v ? <button type="button" className="fclear pick-clear" title={`Clear ${label.toLowerCase()}`} aria-label={`Clear ${label}`} onClick={() => pick('')}>✕ Clear</button> : null}
      <input ref={box as any} type="hidden" name={name} value={v} />
    </>
  );
}
function RefSearch({ f, initial, self }: { f: Field; initial: string; self?: string }) {
  const { list } = useStore();
  // a row picking from its own list (↳ Sub-locality of) isn't offered itself
  return <PickField name={f.n} label={f.l} none={f.none || '—'} opts={refOpts(f, list).filter((o) => !self || o.v !== self)} initial={initial} clearable={!!f.opt} showSelectedLogo={f.ref === 'biz' || f.ref === 'wk'} />;
}
/** A select field as a searchable dropdown: its choices (with their icons), sub-choices named with their main one. */
function SelectSearch({ f, initial }: { f: Field; initial: string }) {
  const { list } = useStore();
  const opts: PickOpt[] = flatOptions(f.opts ? f.opts(list) : f.o || []).map(({ v, l }) => { const i = f.vic?.(list, v); return { v, l: i ? `${i} ${l}` : l }; });
  if (initial && !opts.some((o) => o.v === initial)) opts.unshift({ v: initial, l: initial });
  return <PickField name={f.n} label={f.l} none={f.none || '—'} opts={opts} initial={initial} clearable={!!f.opt} />;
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

function ChecklistInput({ name, initial, budLink, subCat, subWhy, stepSchedule, independent, scheduleLayout }: { name: string; initial: any; budLink?: boolean; subCat?: boolean; subWhy?: boolean; stepSchedule?: boolean; independent?: boolean; scheduleLayout?: boolean }) {
  const { S, list } = useStore();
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
  const [filled, setFilled] = useState('');
  // 🧩 Activity list (schedules and habits): what a sub-activity or sub-sub-activity can be linked to
  const removed = S[REMOVED_ACTIVITY_KEYS] || [];
  const acts = subCat ? activities(actLists(list)).filter((activity) => !removed.includes(activity.key)) : [];
  const sources = subCat ? subActivitySources(list, items.map((item) => item.t), removed) : new Map<string, Activity>();
  const linkAct = (i: number, key: string) => {
    const found = acts.find((activity) => activity.key === key), x = items[i];
    if (!found || !x) return;
    const a = subActivitySources(list, [found.name], removed).get(key) ?? found;
    const y = withSubActivityDetails({ ...x, t: a.name, own: undefined }, a);
    const n = [...items]; n[i] = y;
    // a sub-activity (not a sub-sub one) brings that activity's steps, unless it has its own already
    const kids = !x.s && !items[i + 1]?.s ? activitySteps(a.name, [...list('schi'), ...list('sch')], items, i) : [];
    n.splice(i + 1, 0, ...kids.map((k) => ({ ...k })));
    setItems(n);
    setFilled(`🧩 Linked to “${a.name}”${kids.length ? `, with its ${kids.length} sub-step${kids.length === 1 ? '' : 's'}` : ''}. Edits in Lists › Activity list change it here too.`);
  };
  const fillKnown = (i: number) => {
    const x = items[i];
    if (!x || x.s || !x.t.trim() || items[i + 1]?.s) return;
    const kids = knownSubSteps(x.t, items, [...list('schi'), ...list('sch')].map((r: any) => r.sub), i);
    if (!kids.length) return;
    const n = [...items]; n.splice(i + 1, 0, ...kids.map((k) => ({ ...k }))); setItems(n);
    setFilled(`♻️ Added ${kids.length} sub-step${kids.length === 1 ? '' : 's'} of “${x.t.trim()}” from where you have it already — change them here if this one differs.`);
  };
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
    if (n[0]?.s) n[0] = { ...n[0], s: undefined }; // the first item can't be a sub-item
    setItems(n); setFocus(pos);
  };
  // an item linked to budget items saves under the name it shows (theirs, unless you named it)
  const saved = items.map((x): CheckItem => ({ ...x, ...(stepSchedule ? { kind: x.kind === 'Goal' ? 'Goal' : 'Todo' } : {}), t: (budIdsOf(x).length ? fromBudget(x, buds).t : x.t).trim() })).map(({ p, ...x }) => (budIdsOf(x).length === 1 ? x : { ...x, ...(p ? { p } : {}) })).filter((x) => x.t);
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
    <div className={scheduleLayout ? "chk-ed chk-schedule-editor" : "chk-ed"}>
      <input type="hidden" name={name} value={saved.length ? JSON.stringify(saved) : ''} />
      {filled ? <p className="mu chk-filled" role="status" style={{ fontSize: 12, margin: '0 0 6px' }}>{filled} <button type="button" className="fclear" onClick={() => setFilled("")} aria-label="Dismiss">✕</button></p> : null}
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
      {items.map((x, i) => {
        const source = sources.get(actKey(x.t));
        const shown = withSubActivityDetails(fromBudget(x, buds), source);
        return (
        <div
          key={i}
          className={'chk-row' + (x.s ? ' sub' : '') + (dragI === i ? ' dragging' : '') + (overI === i && dragI !== i ? ' dragover' : '')}
          onDragOver={(e) => { if (dragI === null) return; e.preventDefault(); if (overI !== i) setOverI(i); }}
          onDrop={(e) => { e.preventDefault(); dropOn(i); }}
        >
          <span className="draghd" draggable title="Drag to move" aria-hidden="true"
            onDragStart={(e) => { setDragI(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); }}
            onDragEnd={() => { setDragI(null); setOverI(null); }}>⠿</span>
          {scheduleLayout ? <ScheduleDepthMarker nested={!!x.s} /> : null}
          <input type="checkbox" checked={!!x.d} onChange={(e) => setItems(tick(items, i, e.target.checked, independent))} aria-label={`Done: ${x.t || 'item'}`} />
          <textarea
            className="chk-txt"
            rows={1}
            ref={(el) => { boxes.current[i] = el; }}
            value={fromBudget(x, buds).t}
            title={budIdsOf(x).length && !x.own ? 'Named after what it’s linked to: type to give it your own name (clear it to go back)' : undefined}
            // with budget items linked, typing gives it a name of its own; clearing it goes back to theirs
            onChange={(e) => { set(i, budIdsOf(x).length ? { t: e.target.value, own: e.target.value.trim() ? 1 : undefined } : { t: e.target.value }); fit(e.target); }}
            placeholder={x.s ? 'Sub-item' : i ? 'Item' : 'First item'}
            // ♻️ a schedule's sub-activity typed again brings its sub-steps with it
            onBlur={subCat ? () => fillKnown(i) : undefined}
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
          <input type="text" inputMode="decimal" className="chk-min" value={shown.m ?? ''} onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value)) set(i, { m: e.target.value === '' ? undefined : (e.target.value as any) }); }} placeholder="min" title="Duration (minutes)" aria-label={`Minutes for ${x.t || 'item'}`} />
          {source?.photo || budIdsOf(x).length === 1 ? (shown.p ? <AttImg att={shown.p} alt="" className="logo" /> : null) : <CheckPhoto p={x.p} onSet={(p) => set(i, { p })} />}
          {/* 💰 budget items it uses: one (e.g. Socks) gives it that item's name and photo; several (e.g. Toothbrush, Toothpaste) keep its own name */}
          {budIdsOf(x).length > 1 ? null : buds_(x, i)}
          {subCat && acts.length ? (
            <SearchPick className={'chk-deleg' + (acts.some((a) => a.key === actKey(x.t)) ? ' set' : '')} value=""
              opts={acts.filter((a) => a.key !== actKey(x.t)).map((a) => ({ v: a.key, l: a.name, img: a.photo, hint: a.uses.some((u) => u.main) ? '🧩 Activity' : '↳ Sub-activity' }))}
              none={acts.some((a) => a.key === actKey(x.t)) ? '🧩 Linked' : '🧩 Activity'} label={`Link ${x.t || (x.s ? 'sub-sub-activity' : 'sub-activity')} to an activity`}
              onPick={(k) => { if (k) linkAct(i, k); }} />
          ) : null}
          {subCat ? (
            <select className={'chk-cat' + (shown.c ? ' set' : '')} value={shown.c || ''} disabled={!!source?.cat} title="Category (blank: the activity's)" aria-label={`Category of ${x.t || 'item'}`} onChange={(e) => set(i, { c: e.target.value || undefined })}>
              <option value="">🧩 Activity's category</option>
              {[...new Set([...cats, ...(shown.c ? [shown.c] : [])])].map((cv) => <option key={cv} value={cv}>{prodIcon(list(PROD_CATS_KEY), cv) || '🧩'} {cv}</option>)}
            </select>
          ) : null}
          {/* 🤝 delegated to a contact or a vendor, like a task */}
          <DelegPick v={x.g} label={x.t} onSet={(g) => set(i, { g })} />
          <button type="button" className="x" title="Move up (Alt + ↑)" aria-label={`Move ${x.t || 'item'} up`} onClick={() => move(i, -1)}>↑</button>
          <button type="button" className="x" title="Move down (Alt + ↓)" aria-label={`Move ${x.t || 'item'} down`} onClick={() => move(i, 1)}>↓</button>
          <button type="button" className="x" disabled={!x.s && i === 0} title={x.s ? 'Make it a main item' : 'Make it a sub-item of the one above'} onClick={() => set(i, { s: x.s ? undefined : 1 })}>{x.s ? '⇤' : '⇥'}</button>
          <button type="button" className="x" aria-label="Remove item" onClick={() => (fromBudget(x, buds).t.trim() ? setAskDel(i) : remove(i))}>✕</button>
          </span>
          {subWhy ? (
            <div className="chk-schedule chk-why">
              <label>
                <span>💭 Why <span className="field-mark optional">(optional)</span></span>
                <input type="text" aria-label={`Why for ${x.t || 'sub-activity'}`} value={x.why || ''} onChange={(e) => set(i, { why: e.target.value || undefined })} placeholder="To… e.g. get ready for the day" />
              </label>
            </div>
          ) : null}
          {stepSchedule ? (
            <div className="chk-schedule">
              <label>
                <span>🏷️ Type <span className="field-mark required" title="Required">*</span></span>
                <select aria-label={`Type for ${x.t || 'sub goal or todo'}`} value={x.kind === 'Goal' ? 'Goal' : 'Todo'} required={!!x.t.trim()} onChange={(e) => set(i, { kind: e.target.value === 'Goal' ? 'Goal' : 'Todo' })}>
                  <option>Todo</option>
                  <option>Goal</option>
                </select>
              </label>
              <label>Date<input type="date" aria-label={`Schedule date for ${x.t || 'subtask'}`} value={x.date || ''} onChange={(e) => { const date = e.target.value; set(i, { date: date || undefined, time: date ? x.time : undefined }); }} /></label>
              <label>Time<input type="time" aria-label={`Schedule time for ${x.t || 'subtask'}`} value={x.time || ''} disabled={!x.date} onChange={(e) => set(i, { time: e.target.value || undefined })} /></label>
            </div>
          ) : null}
          {budIdsOf(x).length > 1 ? buds_(x, i, true) : null}
        </div>
        );
      })}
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
  const { list, add, patch } = useStore();
  const suggestionsId = useId();
  const [v, setV] = useState('');
  const [waiting, setWaiting] = useState<string[]>([]);
  // 🏭 Industry: pick an existing industry to put under this one (no duplicate)
  const pickExisting = k === 'bnat' && parentField === 'parent';
  const [moving, setMoving] = useState<{ id: string; name: string }[]>([]);
  // 🔖 each sub-item's status, changed right here (a list with a Status choice: Not started · In progress · Completed…)
  const statusF = fields.find((f) => f.n === 'status' && f.t === 'select' && Array.isArray(f.o));
  const setStatus = (x: any, st: string) => patch(k, x.id, { status: st, ...(k === 'todo' ? { done: st === 'Completed' } : {}), edited: new Date().toISOString() });
  const kids = parent ? list(k).filter((x: any) => String(x[parentField] ?? '') === String(parent.id) && !x.arch) : [];
  const allRows = pickExisting ? list(k).filter((row: any) => !row.arch && String(row[nameField] || '').trim()) : [];
  const underParent = (row: any) => {
    if (!parent) return false;
    let cur: any = row;
    for (let i = 0; i < 20 && cur && cur[parentField]; i++) {
      if (String(cur[parentField]) === String(parent.id)) return true;
      cur = list(k).find((x: any) => String(x.id) === String(cur[parentField]));
    }
    return false;
  };
  const pickable = pickExisting ? allRows.filter((row: any) => String(row.id) !== String(parent?.id ?? '')
    && !kids.some((c: any) => String(c.id) === String(row.id)) && !moving.some((m) => m.id === String(row.id))
    && !waiting.some((w) => w.toLowerCase() === String(row[nameField]).trim().toLowerCase()) && !underParent(row)) : [];
  const moveKid = (id: string) => {
    const row = allRows.find((x: any) => String(x.id) === id);
    if (!row) return;
    if (parent) { patch(k, row.id, { [parentField]: String(parent.id), edited: new Date().toISOString() }); return; }
    setMoving([...moving, { id, name: String(row[nameField]) }]);
  };
  const variationSuggestions = k === 'bud' && parentField === 'varOf'
    ? [...new Map(list(k).filter((row: any) => !row.arch
      && String(row.id) !== String(parent?.id ?? '')
      && !kids.some((child: any) => String(child.id) === String(row.id))
      && String(row[nameField] || '').trim())
      .map((row: any) => [String(row[nameField]).trim().toLowerCase(), String(row[nameField]).trim()] as const)).values()]
    : [];
  const addKid = () => {
    const name = v.trim();
    if (!name) return;
    if (!parent) { setWaiting([...waiting, name]); setV(''); return; }
    const kid = newSubItem(fields, parentField, nameField, inherit, parent, name);
    add(k, kid);
    onAdded?.(kid);
    setV('');
  };
  const n = kids.length + waiting.length + moving.length;
  const cap = label[0].toUpperCase() + label.slice(1);
  const plural = (cap.endsWith('y') ? cap.slice(0, -1) + 'ies' : cap + 's') + (n ? ` (${n})` : '');
  return (
    <div className="mf subitems" style={{ flexBasis: '100%', gridColumn: '1 / -1' }}>
      <span className="field-label">↳ {plural} <span className="mu">(optional)</span></span>
      {parent ? null : <><input type="hidden" name="__subs" value={waiting.length ? JSON.stringify(waiting) : ''} /><input type="hidden" name="__moves" value={moving.length ? JSON.stringify(moving.map((m) => m.id)) : ''} /></>}
      {n ? (
        <ul className="subitems-list">
          {kids.map((x: any) => (
            <li key={x.id} className={x.status === 'Completed' || x.done ? 'done' : ''}>
              <button type="button" className="ov-open" title={`Open this ${label}`} onClick={() => onOpen(x)}>{safeText(x[nameField]) || `Untitled ${label}`}</button>
              {statusF ? (
                <select className={'tag goal-status-chip s-' + String(x.status || statusF.o![0]).toLowerCase().replace(/\s+/g, '-')} value={x.status || (x.done ? 'Completed' : String(statusF.o![0]))} aria-label={`Status of ${safeText(x[nameField]) || label}`} onChange={(e) => setStatus(x, e.target.value)}>
                  {(statusF.o as string[]).map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : x.status ? <small className="mu">{x.status}</small> : null}
            </li>
          ))}
          {waiting.map((w, i) => (
            <li key={'w' + i}><span>{w}</span><button type="button" className="x" aria-label={`Remove ${w}`} onClick={() => setWaiting(waiting.filter((_, j) => j !== i))}>✕</button></li>
          ))}
          {moving.map((m, i) => (
            <li key={'m' + i}><span>{m.name}</span><button type="button" className="x" aria-label={`Remove ${m.name}`} onClick={() => setMoving(moving.filter((_, j) => j !== i))}>✕</button></li>
          ))}
        </ul>
      ) : null}
      <span className="subitems-add">
        {pickable.length ? (
          <select value="" aria-label={`Pick an existing ${label}`} onChange={(e) => { if (e.target.value) moveKid(e.target.value); }}>
            <option value="">{`Pick an existing ${label}…`}</option>
            {pickable.map((row: any) => <option key={row.id} value={String(row.id)}>{String(row[nameField])}</option>)}
          </select>
        ) : null}
        <input type="text" value={v} placeholder={`Add a ${label}, then Enter`} aria-label={`New ${label}`}
          list={variationSuggestions.length ? suggestionsId : undefined}
          onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addKid(); } }} />
        {variationSuggestions.length ? <datalist id={suggestionsId}>{variationSuggestions.map((name) => <option key={name} value={name} />)}</datalist> : null}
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
  return <>{splitLinks(String(text ?? '')).map((p, i) => (p.href ? <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className="lk" title={p.text} onClick={(e) => e.stopPropagation()}>{shortUrl(p.text)}</a> : <Fragment key={i}>{p.text}</Fragment>))}</>;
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
type ScheduleFoldDefault = 'collapse' | 'expand';
const ScheduleFoldContext = createContext<{
  is: (key: string) => boolean;
  set: (keys: string[], folded: boolean, includeChildren?: boolean) => void;
} | null>(null);

export function ScheduleFoldProvider({ preference, children }: { preference: unknown; children: ReactNode }) {
  const mode: ScheduleFoldDefault | undefined = preference === 'collapse' || preference === 'expand' ? preference : undefined;
  const [state, setState] = useState<{ mode?: ScheduleFoldDefault; overrides: Record<string, boolean> }>({ mode, overrides: {} });
  if (state.mode !== mode) setState({ mode, overrides: {} });
  const folding = mode ? {
    is: (key: string) => state.overrides[key] ?? (mode === 'collapse' && !key.includes(':')),
    set: (keys: string[], folded: boolean, includeChildren = false) => setState((current) => {
      const overrides = { ...current.overrides };
      if (includeChildren) {
        for (const key of Object.keys(overrides)) {
          if (keys.some((parent) => key.startsWith(parent + ':'))) delete overrides[key];
        }
      }
      for (const key of keys) overrides[key] = folded;
      return { ...current, overrides };
    }),
  } : null;
  return <ScheduleFoldContext.Provider value={folding}>{children}</ScheduleFoldContext.Provider>;
}

export const useScheduleFoldPreference = () => useContext(ScheduleFoldContext);

export function useScheduleFolded(key?: string | boolean, schedule = true) {
  const preference = useScheduleFoldPreference();
  const selected = schedule ? preference : null;
  const legacy = useFolded(selected ? undefined : key);
  const is = (value: string) => selected ? !!key && selected.is(value) : legacy.is(value);
  return {
    is,
    flip: (value: string) => selected ? selected.set([value], !is(value)) : legacy.flip(value),
    all: (keys: string[], folded: boolean) => selected ? selected.set(keys, folded, true) : foldAll(keys, folded),
  };
}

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

/** The list a checklist belongs to, for schedule summaries and timer links. */
export const ListCtx = createContext({ k: '', scheduleSummary: false });
/** 🔒 Ticks locked (a schedule's ideal list, not Yesterday / Today): sub-activities show but can't be ticked; their ▶ stays. */
const LockTicksCtx = createContext(false);

/** ▶ a sub-activity's timer: named "Activity › Sub-activity", linked to its schedule activity (so it counts towards it). */
function SubTimer({ r, x }: { r: any; x: { t: string; c?: string } }) {
  const { S, add, setKey } = useStore();
  const { k } = useContext(ListCtx);
  if (k !== 'sch' && k !== 'schi' && k !== 'scho' && k !== 'scha' && k !== 'schs' && k !== 'schos' && k !== 'schsn' && k !== 'scht') return null;
  const task = `${String(r.title || '').trim()} › ${String(x.t || '').trim()}`, link = `${k}:${r.id}`;
  const run = S.ttRun;
  const on = scheduleTimerMatches(run, k, r, x.t);
  return on ? <span className="ttplay on" title="Timing this now">⏺</span> : (
    <button type="button" className="ttplay chk-tt" title={`Start timer for “${x.t}”`} aria-label={`Start timer for ${x.t}`}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); import('./pages/timer').then(({ startTimerFor }) => startTimerFor(task, x.c || r.cat || 'Other', link, run, add, setKey)); }}>▶</button>
  );
}

const ActivityListEditPopup = lazy(() => import('./pages/activities').then((module) => ({ default: module.ActivityListEditPopup })));

function ScheduleSubActivityEditPopup({ name, onClose }: { name: string; onClose: () => void }) {
  return createPortal(
    <div className="schedule-sub-editor" onClick={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Escape') onClose();
      }}>
      <Suspense fallback={<Popup title="Edit activity" onClose={onClose}><p>Loading…</p></Popup>}>
        <ActivityListEditPopup name={name} onClose={onClose} />
      </Suspense>
    </div>, document.body);
}

export function ScheduleSubActivityEditButton({ name }: { name: string }) {
  const { readOnly } = useStore();
  const [editing, setEditing] = useState(false);
  return name.trim() && !readOnly ? <>
    <button type="button" className="x schedule-sub-edit" title="Edit in Activity List" aria-label={`Edit ${name} in Activity List`}
      onClick={(event) => { event.stopPropagation(); setEditing(true); }}
      onKeyDown={(event) => event.stopPropagation()}>✏️</button>
    {editing ? <ScheduleSubActivityEditPopup name={name} onClose={() => setEditing(false)} /> : null}
  </> : null;
}

export function ScheduleSubActivityPage({ item, parent, onClose, onArchive }: { item: CheckItem; parent?: string; onClose: () => void; onArchive?: () => void }) {
  const { S, list, readOnly } = useStore();
  const [editing, setEditing] = useState(false);
  const budget = budIdsOf(item).length ? linkables(list) : [];
  const key = actKey(item.t);
  const removed: string[] = S[REMOVED_ACTIVITY_KEYS] || [];
  const source = subActivitySources(list, [item.t], removed).get(key);
  const details = withSubActivityDetails(fromBudget(item, budget), source);
  const { t, p } = details;
  const place = placeTitle(list, details.plc);
  const assignee = delegName(list, details.g || details.deleg);
  const using = linkedItems(ACTIVITY_USING, details.uses, list).map((entry) => entry.name);
  const businesses = details.biz?.map((id) => {
    if (id === '*') return 'All businesses & jobs';
    if (id.startsWith('wk:')) {
      const job = list('wk').find((entry) => String(entry.id) === id.slice(3));
      return job ? jobLabel(job) : '';
    }
    return list('biz').find((entry) => String(entry.id) === id.replace(/^biz:/, ''))?.name;
  }).filter(Boolean).join(', ');
  const linkedBudget = budIdsOf(item).map((id) => budget.find((entry) => String(entry.id) === id)?.name).filter(Boolean);
  const activityNotes = !removed.includes(key) && (!details.n || details.notesHtml === undefined)
    ? activityNamed(actLists(list), key) : undefined;
  const budgetIds = budIdsOf(item);
  const budgetNotes = budgetIds.length === 1
    ? list('bud').find((entry) => String(entry.id) === budgetIds[0])?.notes
    : '';
  const descriptions = [...new Set([item.n, details.n || activityNotes?.notes || budgetNotes]
    .map((note) => String(note ?? '').trim()).filter(Boolean))];
  const rebirthNotes = cleanHtml(details.notesHtml ?? activityNotes?.notesHtml ?? '').trim();
  const facts: [string, ReactNode][] = [
    ['Duration', Number(details.m) > 0 ? fmtMinsShort(Number(details.m)) : null],
    ['Category', details.c ? prodLabel(list(PROD_CATS_KEY), details.c) : ''],
    ['Assigned to', assignee],
    ['Related to', details.share],
    ['Business or job', businesses],
    ['Delegatable', source ? (details.delegatable ? 'Yes' : 'No') : ''],
    ['When', [item.date ? fmtDate(item.date) : '', item.time ? fmtTime(item.time) : ''].filter(Boolean).join(' · ')],
    ['Place', place],
    ['Using', using.join(', ')],
    ['Budget items', linkedBudget.join(', ')],
    ['Purpose', details.why],
  ];
  return createPortal(
    <div onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      <ActivityDetailView title={t} meta={parent} onClose={() => { if (!editing) onClose(); }} facts={facts}
        cover={p ? <AttImg att={p} alt={t} className="prj-cover" /> : null}
        onEdit={readOnly ? undefined : () => setEditing(true)}>
        {onArchive && !readOnly ? <button type="button" className="fclear" onClick={onArchive}>🗄️ Archive sub-activity</button> : null}
        {descriptions.length ? <Card title="📝 Description / notes">
          {descriptions.map((description) => <div key={description}><RichText text={description} /></div>)}
        </Card> : null}
        {rebirthNotes ? <Card title="📄 Rebirth Notes">
          <div className="rt" dangerouslySetInnerHTML={{ __html: rebirthNotes }} />
        </Card> : null}
      </ActivityDetailView>
      {editing ? <ScheduleSubActivityEditPopup name={item.t} onClose={() => setEditing(false)} /> : null}
    </div>,
    document.body,
  );
}

export function resolveScheduleSubActivities(items: CheckItem[], list: (k: string) => any[], removed?: string[]) {
  const sources = subActivitySources(list, items.map((item) => item.t), removed);
  const links = items.some((item) => budIdsOf(item).length) ? linkables(list) : [];
  return items.map((item) => withSubActivityDetails(fromBudget(item, links), sources.get(actKey(item.t))));
}

export function ScheduleSubActivitySentence({ item, name, list }: { item: CheckItem; name: ReactNode; list: (k: string) => any[] }) {
  return <ScheduleSentence name={<><ActivityColorDot value={item.activityColor} />{name}</>} from={item.from} to={item.to} {...scheduleSentencePlaces(list, item.plc, item.room)}
    using={linkedItems(ACTIVITY_USING, item.uses, list).map((link) => link.name)}
    minutes={Math.max(0, Number(item.m) || 0)} why={item.why} assignedTo={delegName(list, item.deleg?.length ? item.deleg : item.g)} />;
}

/** `fold` (e.g. a schedule activity's id): the list, and each item's sub-items, can be collapsed (▸) and opened again (▾), remembered in this browser. */
export function ChecklistView({ v, onSet: setIt, reset, miss, fold, row, independent }: { v: any; onSet?: (items: CheckItem[]) => void; reset?: boolean; miss?: boolean; fold?: string; row?: any; independent?: boolean }) {
  const locked = useContext(LockTicksCtx);
  const { k, scheduleSummary } = useContext(ListCtx);
  const isSchedule = SCHED_KEYS.some((key) => key === k);
  const scheduleLines = isSchedule || k === 'workScheduleActivity';
  const independentTicks = independent || isSchedule;
  const onSet = locked ? undefined : setIt;
  const { S, list, readOnly } = useStore();
  const { archive, restore } = useScheduleSubArchive(k);
  const items = checkItems(v);
  const archived = scheduleLines ? scheduleSubArchive(row) : [];
  const archiveSection = archived.length ? (
    <details className="schedule-sub-archive" onClick={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}>
      <summary>🗄️ Archived sub-activities ({archived.reduce((count, entry) => count + entry.items.length, 0)})</summary>
      <ul>{archived.map((entry) => (
        <li key={entry.id}>
          {entry.items.map((item) => item.t).join(' · ')}
          {!readOnly ? <button type="button" className="fclear" aria-label={`Restore ${entry.items[0]?.t}`}
            onClick={() => restore(row.id, entry.id)}>Restore</button> : null}
        </li>
      ))}</ul>
    </details>
  ) : null;
  const folds = useScheduleFolded(fold, scheduleLines);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const ItemLine = scheduleLines ? 'div' : 'label';
  const showHierarchy = scheduleLines && items.some((item) => item.s);
  if (!items.length) return archiveSection;
  const buds = items.some((x) => budIdsOf(x).length) ? linkables(list) : [];
  const shownItems = scheduleLines ? resolveScheduleSubActivities(items, list, S[REMOVED_ACTIVITY_KEYS]) : items.map((item) => fromBudget(item, buds));
  const itemLabel = (name: ReactNode, item: CheckItem) => {
    const minutes = Number(item.m);
    return scheduleLines ? (
      <span className="chk-t"><ScheduleSubActivitySentence name={name} item={item} list={list} /></span>
    ) : (
      <><span className="chk-t">{name}</span>{minutes > 0 ? <span className="mu chk-dur"> ⏱️ {fmtMinsShort(minutes)}</span> : null}</>
    );
  };
  const done = items.filter((x) => x.d).length, missedN = items.filter((x) => x.x).length;
  const mins = checklistMinutes(shownItems);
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
      {items.map((x, i) => <li key={i} className={(x.s ? 'sub' : '') + (x.d ? ' done' : '') + (x.x ? ' missed' : '')}><span className="chk-mark">{x.d ? '✓' : x.x ? '✕' : '☐'}</span> {itemLabel(shownItems[i].t, shownItems[i])}</li>)}
    </ul>
  ) : null;
  if (fold && folds.is(fold)) return <div className="chk-wrap"><div className="chk-view chk-folded" title={summary}>{foldBtn}</div>{forPrint}{archiveSection}</div>;
  const view = (
    <ul className={scheduleLines ? 'chk-view chk-schedule-list' : 'chk-view'} title={summary}>
      {foldBtn ? <li className="chk-fold-row">{foldBtn}</li> : null}
      {shownItems.map((x, i) => hidden(i) ? null : (
        <li key={i} className={(x.s ? (scheduleLines ? 'chk-nested' : 'sub') : '') + (x.d ? ' done' : '') + (x.x ? ' missed' : '')}>
          {fold && hasSubs(i) ? <button type="button" className="chk-fold chk-fold-i" aria-expanded={!folds.is(`${fold}:${i}`)} aria-label={`${folds.is(`${fold}:${i}`) ? 'Show' : 'Hide'} the sub-items of ${x.t}`} onClick={() => folds.flip(`${fold}:${i}`)}>{folds.is(`${fold}:${i}`) ? '▸' : '▾'}</button> : showHierarchy ? <span className="chk-fold-i chk-depth-mark" aria-hidden="true">{x.s ? '↳' : ''}</span> : null}
          {scheduleLines ? <ScheduleDepthMarker nested={!!x.s} /> : null}
          <ItemLine className={scheduleLines ? "chk-item-line" : undefined}>{miss && onSet ? (
            // like a habit's tick box, each click: blank → ✓ done → ✕ missed → blank
            <button type="button" className={'chk-cyc' + (x.d ? ' on' : x.x ? ' miss' : '')} title={x.d ? 'Done, click to mark missed' : x.x ? 'Missed, click to clear' : 'Click to mark done'} aria-label={`${x.t}: ${x.d ? 'done' : x.x ? 'missed' : 'not done'}`} onClick={(e) => { e.preventDefault(); if (scheduleLines) e.stopPropagation(); onSet(x.d ? missItem(items, i, true, independentTicks) : x.x ? missItem(items, i, false, independentTicks) : tick(items, i, true, independentTicks)); }}>{x.d ? '✓' : x.x ? '✕' : ''}</button>
          ) : <input type="checkbox" checked={!!x.d} disabled={!onSet} aria-label={scheduleLines ? `Mark ${x.t} done` : undefined} onClick={scheduleLines ? (e) => e.stopPropagation() : undefined} onChange={(e) => onSet?.(tick(items, i, e.target.checked, independentTicks))} />}
          {x.p ? <AttImg att={x.p} alt="" className="logo" /> : null}
          {scheduleLines ? <ScheduleSubActivityEditButton name={items[i].t} /> : null}
          {itemLabel(scheduleLines
            ? <button type="button" className="lk chk-item-open" onClick={(e) => { e.stopPropagation(); setOpenIndex(i); }} onDoubleClick={(e) => e.stopPropagation()}>{x.t}</button>
            : <LinkText text={x.t} />, x)}
          {scheduleSummary && x.share ? <span className="tag" title="Related to">👥 {x.share}</span> : null}
          {x.date ? <span className="mu chk-dur">📅 {fmtDate(x.date)}{x.time ? ` · ${fmtTime(x.time)}` : ''}</span> : null}
          {x.n ? <span className="mu chk-note" title={x.n} tabIndex={0} aria-label={`Notes: ${x.n}`}>🗒️</span> : null}
          {x.c && x.c !== row?.cat ? <span className="tag chk-cat-t" title="Category">{prodIcon(list(PROD_CATS_KEY), x.c) || '🧩'} {x.c}</span> : null}
          {(x.g || x.deleg?.length) && delegName(list, x.g || x.deleg) ? <span className="tag chk-who" title="Delegated to">🤝 {delegName(list, x.g || x.deleg)}</span> : null}</ItemLine>
          {/* Keep the timer separate from completion and the details button. */}
          {(onSet || (locked && setIt)) && row && x.t ? <span className="chk-tools"><SubTimer r={row} x={x} /></span> : null}
          {/* 🔗 several linked items (e.g. Hair oil: the oil, a comb, a towel…) on a line of their own under the name */}
          {budIdsOf(x).length > 1 && x.own ? <span className="chk-links">{budIdsOf(x).map((id) => { const r = buds.find((y: any) => String(y.id) === id); return r ? <span key={id} className="tag withpic chk-bud" title="Budget item">{r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : '💰 '}{r.name}</span> : null; })}</span> : null}
        </li>
      ))}
      {mins ? <li className="chk-total mu">⏱️ {fmtMinsShort(mins)} in all</li> : null}
      {reset && onSet && (done || missedN) ? <li><button type="button" className="fclear chk-reset" title="Untick all of these" onClick={() => onSet(untick(items))}>↺ Reset</button></li> : null}
    </ul>
  );
  const picked = openIndex == null ? undefined : items[openIndex];
  return <>
    {forPrint ? <div className="chk-wrap">{view}{forPrint}</div> : view}
    {archiveSection}
    {picked ? <ScheduleSubActivityPage item={picked} parent={row?.title} onClose={() => setOpenIndex(null)}
      onArchive={scheduleLines && row?.id != null ? () => {
        if (openIndex !== null) archive(row.id, openIndex, picked.t);
        setOpenIndex(null);
      } : undefined} /> : null}
  </>;
}

/** A 'ref' field's extra choices besides its referenced rows: fixed (e.g. Cash) or read from the store (e.g. businesses). */
export const refExtras = (f: Field, list: (k: string) => any[]): [string, string][] =>
  typeof f.refExtra === 'function' ? f.refExtra(list) : f.refExtra || [];

/** A number as typed ("+44 20…", "098765 43210", "98765 43210") as WhatsApp / a call wants it: country code and digits; 10 digits alone are Indian (+91). */
export const waNumber = (typed: string) => {
  const t = typed.trim(), d = t.replace(/\D/g, '');
  if (t.startsWith('+') || t.startsWith('00')) return d.replace(/^00/, '');
  if (d.length === 11 && d.startsWith('0')) return `91${d.slice(1)}`;
  return d.length === 10 ? `91${d}` : d;
};
/** A phone number to compare: its last 10 digits, so "+91 92506 96969" and "9250696969" are the same. */
export const phoneKey = (v: any) => String(v ?? '').replace(/\D/g, '').slice(-10);

/** A row's value for a field: stored, or worked out from the row for derived fields (e.g. time of day). */
export const fieldVal = (f: Field, r: any, list?: (key: string) => any[]) => {
  if (f.derive) return f.derive(r, list);
  const v = r[f.n];
  return (v !== undefined && v !== '' ? v : f.fallback ? f.fallback(r) : v);
};
export const safeText = (v: any): string => {
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return v.map(safeText).filter(Boolean).join(', ');
  if (v && typeof v === 'object') return String(v.title ?? v.name ?? v.text ?? '');
  return '';
};

function Cell({ f, r, onSet }: { f: Field; r: any; onSet?: (v: any) => void }) {
  const { list } = useStore();
  const v = fieldVal(f, r, list);
  if (f.onlyIf && !f.onlyIf(r)) return <>—</>;
  // 🔁 a monthly one on a weekday of the month says which: "Monthly · 4th Sunday of the month"
  if (f.n === 'rec' && monthlyLabel(r)) return <>Monthly · {monthlyLabel(r)}</>;
  if (f.copy && v) return <span className="linkout">{String(v)} <CopyBtn text={String(v)} label={`Copy ${f.l.toLowerCase()}`} /></span>;
  // a schedule activity's sub-activities can be folded away
  if (f.t === 'checklist') return <ChecklistView v={v} onSet={onSet} reset={f.reset} miss={f.miss} fold={f.miss && r?.id != null ? `${f.n}-${r.id}` : undefined} row={f.miss ? r : undefined} />;
  // several picked (Which business: Owala's Kitchen, Wayane)
  if (f.t === 'ref' && (Array.isArray(v) || f.refIds)) {
    const ids = f.refIds?.(list, v) ?? v;
    return <>{ids.map((x: string) => refLabel(f, list, x)).filter(Boolean).join(', ') || '—'}</>;
  }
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
    const after = f.from?.find(([source, field]) => source === c && field === n)?.[3];
    // 🔢 with how many of each (×), when it was more than one
    const times = (t: string) => { if (!f.qtyIn || !r) return ''; try { const q = JSON.parse(r[f.qtyIn] || '{}'); const x = Object.entries(q).find(([n]) => n.trim().toLowerCase() === String(t).trim().toLowerCase())?.[1]; return x && +x !== 1 ? ` ×${x}` : ''; } catch { return ''; } };
    return <>{[].concat(v || []).map((t: string) => {
      const match = list(c).find((x: any) => String(x[n] || '').trim().toLowerCase() === String(t).trim().toLowerCase());
      const pic = match?.[pf];
      const detail = match && after?.(match, list);
      return <span key={t} className="tag withpic">{pic ? <AttImg att={pic} alt="" className="logo" /> : after ? null : '🏪 '}{t}{detail ? ` ${detail}` : ''}{times(t)}</span>;
    })}</>;
  }
  if (f.t === 'chips') return <>{[].concat(v || []).map((t: string) => { const i = f.vic?.(list, t); return <span key={t} className="tag">{f.swatch ? <Swatch c={t} /> : null}{i ? `${i} ` : ''}{t}</span>; })}</>;
  if (f.t === 'links') return <>{linkedItems(f, v, list).map((x) => <span key={x.key} className="tag withpic">{x.img ? <AttImg att={x.img} alt="" className="logo" /> : null}{x.name}{x.amt ? ` · ${x.amt}${x.unit ? ' ' + x.unit : ''}` : ''}</span>)}</>;
  if (f.t === 'file' && f.img && !v && f.avatar) return <Avatar r={r} className="logo-ic" />;
  if (f.t === 'file' && f.img && !v && f.fallbackIc) return <span className="logo-ic" aria-hidden="true">{f.fallbackIc(list, r)}</span>;
  if (f.t === 'file' && f.img && v) return <span className="linkout"><button className="lk" title={v.url || v.name} onClick={() => openAtt(v)}><AttImg att={v} alt={f.l} className="logo" /></button>{v.url ? <CopyBtn text={v.url} /> : null}</span>;
  if (f.t === 'file') return v ? <span style={{ display: 'inline-flex', flexDirection: 'column', gap: 6 }}>{f.fileKind === 'image' ? <AttImg att={v} alt={f.l} style={{ width: 100, height: 72, objectFit: 'contain' }} /> : null}<AttActions att={v} /></span> : <>—</>;
  if (f.n === 'ctype' && (v === 'Fixed cost' || v === 'Variable cost')) return <span className="tag" data-cost-type={v}>{v}</span>;
  if (f.fmt) return <>{f.fmt(v)}</>;
  if (f.vic && v) { const i = f.vic(list, v); if (i) return <>{i} {v}</>; }
  if (f.m) return <>{money(v)}</>;
  if (f.t === 'checkbox' && f.mini && onSet) return <label className="mini-tick"><input type="checkbox" checked={!!v} onChange={(e) => onSet(e.target.checked)} />{f.ic} {f.l}</label>;
  if (f.t === 'checkbox' && f.yn && onSet) return <YNToggle on={!!v} labels={f.yn} onChange={onSet} tick={f.tick} />;
  if (f.t === 'select' && f.inline && onSet)
    return (
      <select className={'isel s-' + String(v || '').toLowerCase().replace(/\s+/g, '-')} value={v || ''} onChange={(e) => onSet(e.target.value)} aria-label={f.l} data-respect={f.n === 'respect' ? '' : undefined}>
        {f.none ? <option value="">{f.none}</option> : null}
        {(f.o || []).map((o: string) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  if (f.t === 'checkbox') return <>{f.yn ? f.yn[v ? 0 : 1] : v ? '✅' : '—'}</>;
  if (f.t === 'date' && v) return <span style={{ whiteSpace: 'nowrap' }}>{fmtDate(v)}</span>;
  if (f.t === 'time' && v) return <span style={{ whiteSpace: 'nowrap' }}>{fmtTime(v)}</span>;
  if (f.t === 'multi') {
    const values: string[] = [].concat(v || []);
    return f.n === 'season' && f.search
      ? <>{values.map((season) => <span key={season} className="tag" data-season={season}>{season}</span>)}</>
      : <>{values.join(', ')}</>;
  }
  // a number typed in a plain text box (e.g. a vendor's 📞 Contact): the same call / WhatsApp / copy buttons
  const typedPhone = (!f.t || f.t === 'text') && /^phone\d?$/.test(f.n) && String(v || '').replace(/\D/g, '').length >= 8;
  if (f.t === 'phone' || typedPhone) {
    // 📞 call and 💬 WhatsApp right from the number (WhatsApp wants the full number with country code, digits only)
    const shown = typedPhone ? String(v).trim() : ((r.cc || '') + ' ' + (v || '')).trim();
    const full = typedPhone ? waNumber(String(v)) : `${String(r.cc || '+91').replace(/\D/g, '')}${String(v || '').replace(/\D/g, '').slice(-10)}`;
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
const AUTO_PIC = ['goal', 'word', 'bud', 'todo', 'hab', 'sch', 'schi', 'scho', 'scha', 'schs', 'schos', 'schsn', 'scht', 'bag', 'plc', 'sw', 'ven', 'biz', 'crs', 'bk', 'mv', 'wser', 'dcm', 'mus', 'video', 'pod', 'blog', 'sav'];

// what one row is called, for "+ Add …" and the delete confirmation on lists that don't pass `confirmDelete`
const NOUNS: Record<string, string> = {
  frl: 'client', ht: 'height', wt: 'weight', inc: 'income', debt: 'debt', inv: 'investment', meal: 'meal', dish: 'dish', exer: 'exercise', yoga: 'pose', pod: 'podcast', wser: 'web series', water: 'drink', wp: 'workout', wl: 'workout', chk: 'checkup', wk: 'job',
  prj: 'project', tl: 'time log', mt: 'meeting', sk: 'skill', todo: 'task', ev: 'event', pw: 'login', shop: 'item', hab: 'habit', mus: 'song', sing: 'singer', sav: 'savings goal', biz: 'business', crs: 'course', video: 'video', nm: 'person', word: 'word', cdoc: 'document',
  idea: 'idea', bag: 'bag', dream: 'dream', prob: 'problem', feat: 'feature', sect: 'sector / locality', bldg: 'office building', ctag: 'custom tag', hotel: 'hotel', banq: 'banquet hall / resort', pg: 'co-living space / PG', school: 'school', mall: 'mall', metro: 'metro station', chowk: 'chowk', cowork: 'co-working space', comp: 'competitor', val: 'value', camp: 'campaign', role: 'role', mood: 'mood entry', mchan: 'channel', touch: 'touchpoint', aud: 'audience', room: 'room', road: 'road', soc: 'residential', qt: 'quote', goal: 'goal', fb: 'feature request', bug: 'bug report',
};

// lists that open in the List view until another view is picked
const LIST_FIRST = ['sch', 'schi', 'scho', 'scha', 'schs', 'schos', 'schsn', 'scht', 'todo', 'idea', 'plog', 'activityAchievementLog', 'edu'];
// 🦉 the night-owl ideal schedule looks and is set up as the early-morning one: its view, ℹ️ info and sort are the same
const PREFS_OF: Record<string, string> = { scho: 'schi', scha: 'schi', schs: 'schi', schos: 'schi', schsn: 'schi', scht: 'schi' };
// 📱 on a phone / in the app these open as a ¶ List rather than ▦ Gallery (e.g. ⏱️ time entries)
const MOBILE_LIST_FIRST = ['tt', 'plog', 'activityAchievementLog', 'edu'];
// lists that open as cards (photos / covers / posters) unless you've picked the table
// lists whose gallery starts with ℹ️ Info off (just photo and name) until you switch it
const NOINFO_FIRST = ['val', 'word'];
// one-time resets for lists that changed their default, so existing browsers get the new one too
const NOINFO_RESET: Record<string, string> = { word: 'off' };
const EMPTY_FILTERS: Record<string, string> = {};
const NO_ROWS: any[] = [];
// Reset earlier view preferences once when a list changes its default.
const VIEW_RESET: Record<string, string> = { feat: 'gallery-1', prob: 'gallery-1', bnat: 'gallery-1', plog: 'list-1', activityAchievementLog: 'list-1', word: 'gallery-1', edu: 'list-1' };
const GALLERY_FIRST = ['word', 'goal', 'ven', 'bag', 'pcat', 'biz', 'bk', 'mv', 'wser', 'dcm', 'pod', 'mus', 'nm', 'plc', 'sw', 'crs', 'video', 'blog', 'val', 'bank', 'feat', 'prob', 'bnat'];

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
export const createdAt = (r: any) => (r.created ? Date.parse(r.created) : +r.id || 0);
export const editedAt = (r: any) => (r.edited ? Date.parse(r.edited) : createdAt(r));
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
export const nameOrder = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
const baseOrder = new Intl.Collator(undefined, { sensitivity: 'base' });
/** Lists whose one photo is an icon or logo rather than a picture of the thing: no 🖼️ More photos. */
const NO_MORE_PICS = ['pcat', 'bank', 'muscle'];
/** A list longer than PAGE_FROM draws PAGE_ROWS at a time. */
export const PAGE_FROM = 500, PAGE_ROWS = 200;

/** 📱 A phone-sized screen, or the Android app. */
export const onMobile = () => {
  if (typeof window === 'undefined') return false;
  try { return !!(window as any).Capacitor?.isNativePlatform?.() || !!window.matchMedia?.('(max-width: 700px)').matches; } catch { return false; }
};

const DEFAULT_PROPERTY_VISIBILITY: Record<string, boolean> = {};
const DEFAULT_COLUMN_ORDER = { ids: [] as string[] };
const extraProperty = (label: string) => `extra:${label}`;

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
  addButton,
  printRows,
  noAdd,
  duplicable,
  dupReset,
  dupSameName,
  photoInTitle,
  freeze = true,
  controller,
  sortFields,
  customSorts,
  hideCols,
  galleryHide,
  cardTop,
  quickAdd,
  anySide,
  cardBottom,
  dayBreak,
  dayBreakLabel,
  dayBreakDetail,
  dayBreakAction,
  dayReorder,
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
  underName,
  titlePrefix,
  stampFilters,
  onNarrow,
  picOf,
  galleryPhotoFallback,
  editInName,
  exportable,
  nowLine,
  timeMarks,
  timeSection,
  timeOrder,
  reorderable,
  lockTicks,
  subRows,
  listDetails,
  listLineMeta,
  parentField,
  inheritFromParent,
  noSubBox,
  copyNames,
  openInTable,
  filtersExtra,
  childLabel,
  collapsibleChildren,
  childIcon,
  tableHide,
  filterPreferenceKey,
  prefsKey,
  sections,
  tableHideExtras,
  tableOrder,
  totalTiles,
  bulk,
  tapActs,
  rowAct,
  pinnable,
  delAs,
  fieldPatch,
  asOf,
  additionalRows = NO_ROWS,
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
  addButton?: (open: (defaults?: Record<string, string>) => void) => ReactNode;
  addLabel?: string; // text of the add button and pop-up title, instead of "Add <noun>"
  noAdd?: boolean; // no ＋ Add button (e.g. a list of finished items under the main one)
  duplicable?: boolean; // a ⧉ button that copies a row and opens the copy for editing
  dupReset?: Record<string, any>; // what a copy starts afresh with rather than taking from the original (its history, its links)
  dupSameName?: boolean; // a copy keeps the name as it is, without " (copy)" (e.g. an expense bought again)
  photoInTitle?: boolean; // table: the photo as a thumbnail left of the name, not its own column
  anySide?: boolean; // shown whatever the Personal / Work switch says (its filter already picks the rows)
  quickAdd?: boolean; // 🔎 a name searched that isn't there: ＋ Add it from the search box (several, comma-separated), no form
  freeze?: boolean; // table: the tick box (and ✓) and name columns stay put while scrolling sideways (like frozen columns in a spreadsheet); on unless a list turns it off
  formHide?: string[]; // fields this view doesn't ask in its form (kept, with their default or current value)
  hideCols?: string[]; // fields this view leaves off its table and cards (e.g. weekly days on a daily tab)
  galleryHide?: string[]; // fields omitted from gallery cards only
  /** something shown big on each gallery card, under its name (e.g. a bank account's balance) */
  cardTop?: (r: any) => ReactNode;
  cardBottom?: (r: any) => ReactNode; // gallery cards: shown at the end of the card's info (e.g. what's linked to it)
  dayBreak?: string; // a line between rows whose value of this field (e.g. the date) differs: each day apart
  /** a labeled divider at the start of the list and where `dayBreak` changes */
  dayBreakLabel?: (row: any) => string;
  dayBreakDetail?: (row: any) => ReactNode;
  /** optional control displayed beside a labeled day divider */
  dayBreakAction?: (row: any) => ReactNode;
  dayReorder?: { days: string[]; compare: (a: any, b: any) => number; move: (source: number, target: number) => void };
  sortFields?: string[]; // extra "By <field>" sort options, e.g. ['pay', 'type']
  /** sort options worked out by the page (e.g. by distance): [key, label, compare] */
  customSorts?: [string, string, (a: any, b: any) => number][];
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
  /** Adds a divider when the displayed time section changes in default order. */
  timeSection?: (row: any) => { label: string; cls: string } | undefined;
  /** Enable dragging in Default order. A field name overrides the default `ord` field. */
  reorderable?: boolean | string;
  lockTicks?: boolean; // 🔒 sub-items show but can't be ticked (e.g. a schedule's ideal list outside Yesterday / Today)
  listDetails?: (row: any) => ReactNode; // additional details in List view
  /** List view only: per-field chip override — undefined keeps the default chip, null hides it, anything else is shown in its place (e.g. 📅 2018 ~ 📅 2022 in the From slot) */
  listLineMeta?: (f: Field, row: any) => ReactNode | null | undefined;
  subRows?: (row: any) => ReactNode; // shown under a row: indented in the list and table views, inside its card in Cards (a gallery's own card shows its own)
  /** a field holding the id of another row of this list: rows show indented under that parent (sub-tasks, sub-habits) */
  parentField?: string;
  /** fields copied from the parent when the row's sub-item button is used */
  inheritFromParent?: string[];
  /** no "↳ Sub-items" box in the form (sub-items are made from their own Parent pick) */
  noSubBox?: boolean;
  /** 📋 in the name column's heading: copy every listed name, top to bottom, one a line */
  copyNames?: boolean;
  /** in the table too, the name opens the row (onOpen): a click on it, or 📄 beside it; the text is the button's title */
  openInTable?: string;
  /** more filters of the page's own, shown at the top of ⚙️ Filters (e.g. Places' distance and direction) */
  filtersExtra?: ReactNode;
  /** what a child is called on the add button, e.g. "sub-task" */
  childLabel?: string;
  collapsibleChildren?: boolean;
  childIcon?: string; // the add-a-child button shows this instead of ↳＋ (e.g. 🎨 for a budget variation), and the Duplicate pop-up offers it too
  /** Print the rows in the current filtered view. */
  printRows?: (rows: any[]) => void;
  /** more actions for the ticked rows, shown in the selection bar (e.g. contacts' bulk edit); `clear` unticks them */
  bulk?: (rows: any[], clear: () => void) => ReactNode;
  /** 📱 in the list view on a phone: a row's ✏️ edit, ⧉ duplicate and ✕ delete buttons show only once the row is tapped */
  tapActs?: boolean;
  /** one more button beside a row's ✏️ and ✕ */
  rowAct?: (r: any) => ReactNode;
  pinnable?: boolean; // 📌 Pin to top: pinned rows come first (in their usual order), whatever the sort
  /** ✕ does this instead of deleting the row (e.g. removes it from one day only), with its own button label; no confirmation */
  delAs?: { label: string; run: (rows: any[]) => void };
  fieldPatch?: Record<string, Partial<Field>>;
  /** shows rows as they were on a past day (e.g. a schedule's ⏪ Yesterday): `view` gives a row's look that day, and ticks changed in the list go to `save`, not the row; edit and duplicate use the row as it is now */
  asOf?: { view: (r: any) => any; save: (r: any, changes: Record<string, any>) => void };
  /** columns left out of the table view only (still in the form, filters, list and gallery) */
  tableHide?: string[];
  filterPreferenceKey?: string;
  /** remember this list's view / columns / filters apart from other pages using the same collection (e.g. Places › 🏙️ City) */
  prefsKey?: string;
  /** 🗂️ the form's boxes here, instead of the list's own `sections` (e.g. Places › 🏟️ Sports) */
  sections?: [string, string[]][];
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
  underName?: (r: any) => ReactNode; // a line under each row's name in every view (e.g. a todo as a sentence)
  /** shown right before a row's name (List, Table, Gallery), e.g. a bag's emoji */
  titlePrefix?: (row: any) => ReactNode;
  /** the filters also offer 🆕 Added on and ✏️ Edited on, each a from – to date range */
  stampFilters?: boolean;
  /** 🔎 told how the search and filters narrow a list (null when none is on), e.g. so tab counts above match */
  onNarrow?: (narrow: ((rows: any[]) => any[]) | null) => void;
  picOf?: (row: any) => any; // a related row's picture for lists without a photo field
  galleryPhotoFallback?: (row: any) => any; // a cover for rows with an empty photo field
  doneTick?: { get: (row: any) => boolean; set: (row: any, done: boolean) => void; missed?: (row: any) => boolean; setMissed?: (row: any, missed: boolean) => void };
  ownView?: OwnView | OwnView[];
  extra?: { l: string; ic?: string; cell: (row: any) => ReactNode; total?: (rows: any[]) => ReactNode; after?: string }[]; // after: show right after this field instead of at the end // total: shown under the table heading, over the rows on screen
}) {
  const { S, add, del, patch, list, readOnly, transaction, setKey } = useStore();
  // the latest lists, for work that finishes later (e.g. a photo found online)
  const listNow = useRef(list);
  listNow.current = list;
  const linkedIds = new Set(additionalRows.map((r: any) => r.id));
  const isLinked = (r: any) => linkedIds.has(r.id);
  if (readOnly) { editable = false; quickAdd = false; noAdd = true; duplicable = false; bulk = undefined; reorderable = false; doneTick = undefined; rowAct = undefined; }
  const [err, setErr] = useState<ReactNode>('');
  const [edit, setEdit] = useState<any>(null);
  const [cellEdit, setCellEdit] = useState<{ row: any; field: string } | null>(null);
  const inlineDefaults = useRef(new WeakMap<HTMLFormElement, FormData>());
  const tableOpenTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(tableOpenTimer.current), []);
  const closeCell = () => { setCellEdit(null); setErr(''); onFormReset?.(); };
  const collectionBase = C[k];
  // fieldPatch: this page's own take on a field (e.g. Weaknesses: the Word box called Weakness, room for a paragraph)
  // 💼 bookkeeping fields (workOnly, e.g. the accounting head) aren't asked or shown in 👤 Personal mode
  const personal = useScope() === 'life';
  const c = useMemo(() => {
    if (!collectionBase) return collectionBase;
    const withProfile = (f: Field): Field => {
      const derive = f.profileDerive;
      return derive ? { ...f, derive: (row) => derive(row, S.prof) } : f;
    };
    return { ...collectionBase, f: collectionBase.f.filter((f) => !f.profileWhen || f.profileWhen(S.prof)).map((f) => (fieldPatch?.[f.n] ? { ...f, ...fieldPatch[f.n] } : f)).map(withProfile).map((f) => (personal && f.workOnly ? { ...f, hide: true, noCol: true, noShow: true, filter: false } : f)) };
  }, [collectionBase, fieldPatch, S.prof, personal]);
  const [pendingDel, setPendingDelState] = useState<any>(null);
  const setPendingDel = (r: any) => { if (r && delAs) delAs.run([r]); else setPendingDelState(r); };
  // ⧉ asks first, like delete
  const [pendingDup, setPendingDup] = useState<any>(null);
  const [formN, setFormN] = useState(0);
  // new entries are added in a pop-up opened by the "+ Add" button, like edits
  const [adding, setAdding] = useState(false);
  // photos are read and uploaded before the row is saved: freeze the form until then
  const [uploading, setUploading] = useState(false);
  // opening (or leaving without saving) the add / edit pop-up changes nothing in the list, so the rows already drawn
  // are reused instead of drawn again: a long list (budget, words…) made ＋ Add slow to open
  const formOnly = useRef(false);
  const listSnap = useRef<ReactNode>(null);
  useLayoutEffect(() => { formOnly.current = false; });
  const openAdd = (defs?: Record<string, any> | null) => { setCellEdit(null); formOnly.current = true; setErr(''); setAddDefs(defs || null); setAdding(true); };
  const closeEdit = () => { setEdit(null); setAdding(false); setAddDefs(null); setErr(''); setAskExit(false); onFormReset?.(); };
  // extra starting values for the add form, e.g. the parent when adding a sub-task
  const [addDefs, setAddDefs] = useState<Record<string, any> | null>(null);
  // leaving the add / edit pop-up without saving (Cancel, Escape, clicking outside) always asks first
  const [askExit, setAskExit] = useState(false);
  const requestClose = () => { if (saving.current) return; formOnly.current = true; setAskExit(true); };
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
    const action = () => {
    if (isLinked(r)) return;
    if (edit?.id === r.id) setEdit(null);
    // a deleted row's children move up to its own parent (or the top level)
    if (parentField) list(k).filter((x: any) => String(x[parentField] ?? '') === String(r.id)).forEach((x: any) => patch(k, x.id, { [parentField]: r[parentField] || '' }));
    // Attachments remain available when this record is restored from Deleted items.
    del(k, r.id);
    if (k === 'role' && r.bud) {
      const budget = list('bud').find((b) => String(b.id) === r.bud && b.role === String(r.id));
      if (budget) patch('bud', budget.id, { role: '', edited: new Date().toISOString() });
    }
    if (k === 'bud' && r.role) {
      const role = linkedBudgetRole(r, list('role'));
      if (role) patch('role', role.id, { bud: '', isBud: false, edited: new Date().toISOString() });
    }
    onDeleted?.(r);
    };
    if (transaction) transaction(action); else action();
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
      // a photo it got meanwhile (e.g. from its Activity list activity) stays
      const now = listNow.current(k).find((x: any) => String(x.id) === String(r.id));
      if (url && now && !now[pf.n]) {
        const photo = { id: `${k}-${r.id}-${pf.n}`, name: `${name} (auto)`, type: 'link', url, auto: true };
        patch(k, r.id, { [pf.n]: photo });
        const role = k === 'bud' ? linkedBudgetRole(now, listNow.current('role')) : undefined;
        if (role && !role.photo) patch('role', role.id, { photo, edited: new Date().toISOString() });
      }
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
    if (k === 'role') { delete copy.bud; delete copy.isBud; }
    if (k === 'word') { delete copy.inBudget; delete copy.docSource; delete copy.docSources; }
    if (isWordDocument(k)) delete copy.inWords;
    if (k === 'bud') { delete copy.wordId; delete copy.role; delete copy.activityKey; delete copy.activitySync; delete copy.activityFromBudget; }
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
    setCellEdit(null);
    r = nowRow(r);
    setErr('');
    formOnly.current = true;
    setEdit(prepEdit ? prepEdit(r) : r);
  };
  // delete asks first, through the list's own confirmation
  controller?.({ edit: startEdit, remove: (r: any) => setPendingDel(r), add: (defs?: Record<string, string>) => openAdd(defs), duplicate: (r: any) => setPendingDup(nowRow(r)) });
  // 🗂️ All · 👤 Personal · 💼 Work (the switch at the top) leaves out the other side's rows
  const scope = useScope();
  // `filter` is usually a fresh arrow from the page: keep the wrapper stable while this list's own state changes,
  // but derive the list again when the page hands us a new filter (e.g. another tab or distance setting).
  const filterNow = useCallback((r: any) => !filter || filter(r), [filter]);
  // depend on this section's own array, not on the `list` reader (which changes identity on every store section update)
  const sectionRows = list(k);
  const bothSides = useMemo(() => [...sectionRows, ...additionalRows].filter(filterNow), [sectionRows, additionalRows, filterNow, k]);
  // anySide: every row its filter keeps, whatever the Personal / Work switch (e.g. Marketing's words)
  const base = useMemo(() => bothSides.filter((r: any) => anySide || inScope(c, r, scope)).map((r: any) => (asOf ? asOf.view(r) : r)), [bothSides, anySide, c, scope, asOf]);
  // A 60k-row sort is a long task: show the first screen in stored order, then sort in a
  // transition after that paint so Chrome stays interactive while Words opens.
  const largeList = base.length > 5000;
  const [sortReady, setSortReady] = useState(!largeList);
  useEffect(() => {
    if (sortReady || !largeList) return;
    const frame = requestAnimationFrame(() => startTransition(() => setSortReady(true)));
    return () => cancelAnimationFrame(frame);
  }, [sortReady, largeList]);
  // how many rows the switch is hiding (e.g. 3 words in 💼 Work, 61,000 more in 👤 Personal), so a short list isn't a mystery
  const otherSide = scope === 'all' || scopeLocked() ? 0 : bothSides.length - base.length;
  const nowRow = (r: any) => (asOf ? list(k).find((x: any) => x.id === r.id) || r : r);
  // table or gallery, remembered per list in this browser; lists with their own cards start as a gallery
  const pk = prefsKey || PREFS_OF[k] || k;
  const viewKey = `lifemgr-view-${pk}`;
  // `only`: this list is always shown its own way, whatever view was last picked
  // own views are 'own', 'own1', 'own2'… in the order given
  // 🗂️ Group by (every list): its rows as a card per value of any field that groups (a dropdown, chips, tags, a link, a tick box)
  const groupable = c.f.filter(groupsBy);
  const owns: OwnView[] = [...([] as OwnView[]).concat(ownView || []), ...(groupable.length ? [{ label: 'Group by', ic: '🗂️', render: (rows: any[], act: any) => <GroupByView k={k} fields={groupable} rows={rows} onOpen={act.edit} nameOf={(r) => nameOf(r) || '—'} photoF={c.f.find((f) => f.t === 'file' && f.img)} readOnly={!editable} /> } as OwnView] : [])];
  const ownKey = (i: number) => {
    if (owns[i].id) return `view:${owns[i].id}`;
    const index = owns.slice(0, i).filter((option) => !option.id).length;
    return index ? `own${index}` : 'own';
  };
  const firstOwn = owns.findIndex((o) => o.first || o.only);
  const [savedView, setViewState] = useState<string>(firstOwn >= 0 ? ownKey(firstOwn) : LIST_FIRST.includes(k) ? 'list' : card || GALLERY_FIRST.includes(k) ? 'gallery' : 'table');
  // 📱 on a phone / in the app, ▦ Gallery is the first view (a list's own first view, e.g. a board, still comes first);
  // the view picked there is remembered apart from the computer's
  const mobileRef = useRef(false);
  const activeViewKey = () => (mobileRef.current ? `lifemgr-view-m-${pk}` : viewKey);
  useEffect(() => {
    mobileRef.current = onMobile();
    try {
      if (VIEW_RESET[pk] && localStorage.getItem(`lifemgr-viewreset-${pk}`) !== VIEW_RESET[pk]) {
        localStorage.removeItem(viewKey); localStorage.removeItem(`lifemgr-view-m-${pk}`);
        localStorage.setItem(`lifemgr-viewreset-${pk}`, VIEW_RESET[pk]);
      }
      const v = localStorage.getItem(activeViewKey());
      if (v === 'table' || v === 'gallery' || v === 'list' || owns.some((_, i) => ownKey(i) === v)) setViewState(v);
      else if (mobileRef.current && firstOwn < 0) setViewState(MOBILE_LIST_FIRST.includes(k) ? 'list' : 'gallery');
    } catch {}
  }, [viewKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // ℹ️ gallery info on / off: off shows each card as just its photo and name (remembered per list in this browser)
  const [noInfo, setNoInfoState] = useState(NOINFO_FIRST.includes(pk));
  useEffect(() => {
    let v: string | null = null;
    try {
      const reset = NOINFO_RESET[pk];
      if (reset && localStorage.getItem(`lifemgr-noinforeset-${pk}`) !== reset) {
        localStorage.setItem(`lifemgr-noinfo-${pk}`, '1');
        localStorage.setItem(`lifemgr-noinforeset-${pk}`, reset);
      }
      v = localStorage.getItem(`lifemgr-noinfo-${pk}`);
    } catch {}
    setNoInfoState(v === null ? NOINFO_FIRST.includes(pk) : v === '1');
  }, [pk]);
  const setNoInfo = (v: boolean) => { setNoInfoState(v); try { localStorage.setItem(`lifemgr-noinfo-${pk}`, v ? '1' : '0'); } catch {} };
  const onlyOwn = owns.findIndex((o) => o.only);
  const view = onlyOwn >= 0 ? ownKey(onlyOwn) : savedView;
  const standardView = view === 'table' || view === 'gallery' || view === 'list';
  const [hiddenProperties, setHiddenProperties] = useLocalPreference(
    standardView ? `lifemgr-properties-${pk}-${view}` : undefined,
    DEFAULT_PROPERTY_VISIBILITY,
  );
  const [savedColumnOrder, setColumnOrder] = useLocalPreference(
    view === 'table' ? `lifemgr-column-order-${pk}` : undefined,
    DEFAULT_COLUMN_ORDER,
  );
  const columnDropGroup = useId();
  const propertyMenu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      const menu = propertyMenu.current;
      if (menu?.open && !menu.contains(event.target as Node)) menu.open = false;
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  const visible = (key: string) => hiddenProperties[key] !== true;
  const shownOwn = owns.find((_, i) => ownKey(i) === view);
  const setView = (v: string) => {
    if (cellEdit) closeCell();
    setViewState(v);
    try { localStorage.setItem(activeViewKey(), v); } catch {}
  };
  // lists with an amount (expenses, income, budgets…) can sort by it, and total it over the rows on screen, filters included
  const moneyF = c.f.find((f) => f.mul) || c.f.find((f) => f.m && f.t === 'number');
  // total = qty × price per piece (a blank qty counts as 1); with a price entered the total is worked out and locked,
  // without one it is typed in as before
  const autoCalc = (form: HTMLFormElement, name?: string) => {
    const el = form.elements as any;
    c.f.filter((f) => f.calc || (f.mul && (!name || f.mul.includes(name) || !!f.mulAvg?.includes(name) || (k === 'bud' && f.n === 'lim' && ['payType', 'emiTotal', 'emiAmount'].includes(name))))).forEach((f) => {
      const t = el[f.n];
      if (!t) return;
      if (f.calc) {
        const vals: Record<string, any> = {};
        for (const x of c.f) { const box = el[x.n]; if (box && box.value !== undefined) vals[x.n] = box.value; }
        const n = f.calc(vals);
        const locked = n !== null && Number.isFinite(n);
        if (locked) t.value = String(Math.round(n * 100) / 100);
        else if (f.hide) t.value = '';
        t.readOnly = locked;
        t.classList.toggle('calc', locked);
        t.title = locked ? 'Worked out from Current price (price of 1 purchase unit) and the base / purchase units.' : '';
        return;
      }
      if (k === 'bud' && f.n === 'lim' && el.payType?.value === 'Free') {
        t.value = '';
        t.readOnly = true;
        t.classList.toggle('calc', false);
        t.title = 'Free budget item (no cost)';
        return;
      }
      const [q, p0, p1] = f.mul!.map((n) => (n ? el[n]?.value ?? '' : ''));
      // no price: the average of `mulAvg`'s two (e.g. a budget's minimum and ideal), or whichever is set
      const avg = f.mulAvg ? f.mulAvg.map((n) => +(el[n]?.value ?? '') || 0).filter(Boolean) : [];
      const pAvg = avg.length ? String(Math.round((avg.reduce((a, b) => a + b, 0) / avg.length) * 100) / 100) : '';
      const pn = p0 !== '' ? f.mul![1] : f.mul![2] && p1 ? f.mul![2] : f.mulAvg && pAvg ? f.mulAvg.join('+') : f.mul![2], p = p0 !== '' ? p0 : p1 || pAvg;
      if (k === 'bud' && f.n === 'lim' && p === '' && el.payType?.value === 'EMI') {
        const emiTotal = emiCount(el.emiTotal?.value), emiAmount = Number(el.emiAmount?.value || 0);
        const emiSum = emiTotal > 0 && emiAmount > 0 ? String(Math.round(emiTotal * emiAmount * 100) / 100) : '';
        t.value = emiSum;
        t.readOnly = !!emiSum;
        t.classList.toggle('calc', !!emiSum);
        t.title = emiSum ? 'Worked out from Total EMI instalments × Amount per EMI.' : '';
        return;
      }
      const locked = p !== '';
      if (locked) t.value = String(Math.round((q === '' ? 1 : +q) * +p * 100) / 100);
      else if (f.hide) t.value = '';
      t.readOnly = locked || f.n === 'buyPrice';
      t.classList.toggle('calc', locked || f.n === 'buyPrice');
      t.title = locked ? `Worked out from Qty × ${pn?.includes('+') ? `the average of ${pn.split('+').map((n) => c.f.find((x) => x.n === n)?.l).join(' and ')}` : c.f.find((x) => x.n === pn)?.l}. Clear the price to type the total yourself.` : '';
    });
  };
  // a linked row ('ref' with `pull`): picking it copies its times etc. in (`fill`), and shows its `lock` fields as fixed
  // ⏰ a field that follows another (End time ← Due time): it takes the new value while it's empty or still what it
  // took last (or had when the form opened); once changed by hand it stays
  // 🔗 a pick that names the row (Link with): the name box takes it
  const applySetsName = (form: HTMLFormElement, name?: string) => {
    const f = c.f.find((x) => x.setsName && x.n === name), nameBox = nameF ? (form.elements.namedItem(nameF.n) as HTMLInputElement | null) : null;
    const v = f ? String((form.elements.namedItem(f.n) as HTMLInputElement | null)?.value || '') : '';
    if (v && nameBox) setFieldValue(nameBox, v);
  };
  const applyFollow = (form: HTMLFormElement, name?: string) => {
    const el = form.elements as any;
    c.f.filter((f) => f.follow).forEach((f) => {
      const box = el[f.n], src = el[f.follow!];
      if (!(box instanceof HTMLInputElement) || !(src instanceof HTMLInputElement)) return;
      const key = `follow${f.n}`;
      if (!name) { form.dataset[key] = src.value; if (!box.value && src.value) box.value = src.value; return; }
      if (name !== f.follow) return;
      const was = form.dataset[key] ?? '';
      if (!box.value || box.value === was) box.value = src.value;
      form.dataset[key] = src.value;
    });
  };
  // 🟰 "Same as start time" ticked: the box takes the other field's value and is locked; unticked, it's yours again
  const applySame = (form: HTMLFormElement) => {
    const el = form.elements as any;
    c.f.filter((f) => f.sameAs).forEach((f) => {
      const box = el[f.n], tick = el[f.sameAs![0]], src = el[f.sameAs![1]];
      if (!(box instanceof HTMLInputElement) || !(tick instanceof HTMLInputElement) || !(src instanceof HTMLInputElement)) return;
      if (tick.checked) { box.value = src.value; box.readOnly = true; box.classList.add('same-as'); }
      else if (box.readOnly) { box.readOnly = false; box.classList.remove('same-as'); }
    });
  };
  // 🕰️ Time of day filled in from the start (else end) time as it's set
  const applyTod = (form: HTMLFormElement, name?: string) => {
    c.f.filter((f) => f.todOf && name && f.todOf.includes(name)).forEach((f) => {
      const v = f.todOf!.map((n) => String((form.elements.namedItem(n) as HTMLInputElement | null)?.value || '')).find(Boolean) || '';
      const tod = timeOfDay(v, S.prof?.dayHorizon);
      if (tod) setChipValues(form, f.n, [tod]);
    });
  };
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
    const government = k === 'ven' && (form.elements.namedItem('orgType') as HTMLInputElement | HTMLSelectElement | null)?.value === 'Government';
    if (k === 'ven') {
      const related = form.querySelector<HTMLElement>('[data-f="share"]');
      if (related) related.hidden = government;
    }
    c.f.filter((f) => f.labelWhen).forEach((f) => {
      const [dep, vals, text] = f.labelWhen!;
      const on = vals.includes(String((form.elements as any).namedItem(dep)?.value ?? ''));
      const span = form.querySelector(`[data-f="${f.n}"] .field-label`);
      span?.childNodes.forEach((n) => {
        if (n.nodeType !== 3) return;
        const from = on ? f.l : text;
        if (n.nodeValue?.includes(from)) n.nodeValue = n.nodeValue.replace(from, on ? text : f.l);
      });
    });
    // ↳ the sub-items box hidden for some answers (e.g. a goal whose Type is Todo has no sub-goals)
    if (c.subsHideWhen) { const sb = form.querySelector('[data-subs]') as HTMLElement | null; if (sb) sb.hidden = c.subsHideWhen[1].includes(String((form.elements as any).namedItem(c.subsHideWhen[0])?.value ?? '')); }
    c.f.filter((f) => f.hideWhen || f.showWhen || f.notIfOther).forEach((f) => {
      const wrap = form.querySelector(`[data-f="${f.n}"]`) as HTMLElement | null;
      if (government && f.n === 'biz') {
        if (wrap) wrap.hidden = true;
        return;
      }
      const matches = ([dep, vals]: [string, string[]]) => {
        const el = (form.elements as any).namedItem(dep) as any;
        // a tick box counts as 'on' when ticked and '' when not; a group of tick boxes (e.g. platforms) as the ticked ones
        const group = el && typeof el.length === 'number' && !(el instanceof HTMLSelectElement) ? Array.from(el as ArrayLike<HTMLInputElement>) : null;
        const picked = group ? group.filter((x) => x.type === 'hidden' || x.checked).map((x) => x.value) : el?.type === 'checkbox' && el.value !== 'on' ? (el.checked ? [el.value] : []) : null;
        const v = el?.type === 'checkbox' && !picked ? (el.checked ? 'on' : '') : el?.value ?? '';
        return picked ? (vals.includes('*') ? picked.length > 0 : picked.some((x) => valIn(vals, x))) : vals.includes('*') ? Boolean(v) : valIn(vals, v);
      };
      const answer = (n: string) => String((form.elements as any).namedItem(n)?.value ?? '').trim().toLowerCase();
      const other = !!f.notIfOther && !!answer(f.notIfOther[0]) && answer(f.notIfOther[0]) !== answer(f.notIfOther[1]) && !(form.elements as any).namedItem(f.n)?.checked;
      const hide = other || isHiddenBy(f, matches);
      if (!wrap) return;
      wrap.hidden = hide;
      // a must-pick that's hidden (e.g. Need or want? on a Work expense) doesn't stop the save
      wrap.querySelectorAll('[data-must]').forEach((x: any) => { x.required = !hide; });
      if (hide) wrap.querySelectorAll('input, select, textarea').forEach((x: any) => { if (x.type !== 'checkbox' && x.value) { x.value = ''; if (x.type === 'hidden') x.dispatchEvent(new Event('input')); } });
    });
    // Hide section sub-headings (e.g. § EMI, § Minimum price) when all fields below them are hidden.
    form.querySelectorAll<HTMLElement>('.fsect-sub').forEach((heading) => {
      let hasVisible = false;
      for (let el = heading.nextElementSibling as HTMLElement | null; el && !el.classList.contains('fsect-sub'); el = el.nextElementSibling as HTMLElement | null) {
        if (el.matches('[data-f]') && !el.hidden) { hasVisible = true; break; }
      }
      heading.hidden = !hasVisible;
    });
  };
  const sorts = [
    ...SORTS.filter(([v]) => (moneyF || !v.startsWith('amt-')) && !hideSorts?.includes(v)),
    // "By <field>" sorts this list asks for, e.g. payment method or type (A → Z, blanks last)
    ...(sortFields || []).map((n) => { const f = c.f.find((x) => x.n === n); return [`f:${n}`, `By ${(f?.l || n).toLowerCase()}`] as [string, string]; }),
    ...(customSorts || []).map(([key, label]) => [`c:${key}`, label] as [string, string]),
  ];
  // sort order, remembered per list like the view
  // a list with its own default sort (c.defSort, e.g. Words A → Z) starts on it; the choice remembered before that is set aside
  const customOrderField = typeof reorderable === 'string' ? reorderable : undefined;
  const orderField = customOrderField ?? 'ord';
  const sortKey = `lifemgr-sort-${PREFS_OF[k] || k}${customOrderField ? `-${customOrderField}` : ''}${c.defSort ? `-${c.defSort}` : ''}`;
  const [sortBy, setSortState] = useState(c.defSort || 'default');
  useEffect(() => {
    try { const v = localStorage.getItem(sortKey); if (v && sorts.some(([s]) => s === v)) setSortState(v); } catch {}
  }, [sortKey]);
  const setSort = (v: string) => {
    setSortState(v);
    try { localStorage.setItem(sortKey, v); } catch {}
  };
  const titleF = nameF || c.f[0];
  const photoF = c.f.find((f) => f.t === 'file' && f.img);
  const coverPhoto = (r: any) => photoF ? r[photoF.n] || photoF.photoFallback?.(list, r) : undefined;
  const hasPics = !!photoF && !NO_MORE_PICS.includes(k);
  // the table's columns: in the form's order with extras beside their field, or the order this view asks for
  const tblBase = showF.filter((f) => !f.noShow && !f.noCol && !hideCols?.includes(f.n) && !tableHide?.includes(f.n) && !(notesUnderName && f.n === 'notes') && !(photoInTitle && f === photoF));
  const galleryFields = showF.filter((f) => f !== titleF && f !== photoF && f.n !== 'notes' && !f.noShow && !f.mini && !hideCols?.includes(f.n) && !galleryHide?.includes(f.n));
  const listFields = showF.filter((f) => f !== titleF && f.t !== 'file' && f.n !== 'notes' && !f.noShow && !hideCols?.includes(f.n) && (!line || f.t === 'checklist'));
  // ℹ️ a schedule activity's own "More info" is shown below its notes in the List view
  const moreInfoF = c.f.find((f) => f.n === 'moreInfo' && !f.hide);
  const minis = c.f.filter((f) => f.mini);
  const tableExtras = (extra || []).filter((column) => !tableHideExtras?.includes(column.l));
  const defaultTableOrder = tableOrder ? orderColumns(tblBase, tableExtras, tableOrder) : null;
  const defaultColumns = defaultTableOrder?.cols ?? tblBase;
  const defaultExtrasAfter = (field: string | undefined) => defaultTableOrder
    ? defaultTableOrder.after.get(field ?? '') ?? []
    : tableExtras.filter((column) => field === undefined ? !column.after || !shownCols.has(column.after) : column.after === field);
  const fixedColumn = defaultColumns[0]?.n;
  const defaultColumnIds = [
    ...defaultColumns.flatMap((field) => [field.n, ...defaultExtrasAfter(field.n).map((column) => extraProperty(column.l))]),
    ...defaultExtrasAfter(undefined).map((column) => extraProperty(column.l)),
  ];
  const columnIds = new Set(defaultColumnIds);
  const savedIds = Array.isArray(savedColumnOrder.ids) ? savedColumnOrder.ids : [];
  const orderedColumnIds = [...new Set([...(fixedColumn ? [fixedColumn] : []), ...savedIds.filter((id) => columnIds.has(id)), ...defaultColumnIds])];
  const movableColumnIds = orderedColumnIds.filter((id) => id !== fixedColumn && id !== titleF?.n);
  const movableColumns = movableColumnIds.map((id) => ({ id }));
  const columnSort = usePointerSort((id, group, index) => {
    if (group !== columnDropGroup) return;
    const column = movableColumns.find((item) => item.id === id);
    if (!column) return;
    const moved = placeManyIn(movableColumns, [column], index).map((item) => item.id);
    const movable = new Set(movableColumnIds);
    setColumnOrder({ ids: [...orderedColumnIds.map((key) => movable.has(key) ? moved.shift()! : key), ...savedIds.filter((key) => !columnIds.has(key))] });
  });
  const tblVisible = defaultColumns.filter((f) => f.n === fixedColumn || f === titleF || visible(f.n));
  const visibleExtras = tableExtras.filter((column) => visible(extraProperty(column.l)));
  const customOrder = savedIds.some((id) => columnIds.has(id));
  const tblOrdered = customOrder
    ? orderColumns(tblVisible, visibleExtras.filter((column) => columnIds.has(extraProperty(column.l))).map((column) => ({ l: extraProperty(column.l), column })), orderedColumnIds)
    : null;
  const tblF = tblOrdered?.cols ?? tblVisible;
  const bankContactField = k === 'exp' ? c.f.find((f) => f.n === 'bankContact') : undefined;
  const tblAfter = (n: string | undefined) => {
    if (tblOrdered) return (tblOrdered.after.get(n ?? '') ?? []).map(({ column }) => column);
    const columns = defaultExtrasAfter(n);
    const movedExtras = n === undefined ? defaultColumns.filter((f) => !tblVisible.includes(f)).flatMap((f) => defaultExtrasAfter(f.n)) : [];
    return [...columns, ...movedExtras].filter((column) => visible(extraProperty(column.l)));
  };
  const propertyFields = view === 'table' ? defaultColumns.filter((f) => f.n !== fixedColumn && f !== titleF)
    : view === 'gallery' && !card ? [...galleryFields, ...minis] : view === 'list' ? listFields : [];
  const properties = new Map(propertyFields.map((f) => [f.n, f.l]));
  if (view === 'table' || (view === 'gallery' && !card)) {
    for (const column of view === 'table' ? tableExtras.filter((item) => columnIds.has(extraProperty(item.l))) : extra || []) properties.set(extraProperty(column.l), column.l);
  }
  if (view === 'table' ? photoInTitle : view === 'list' || (view === 'gallery' && !card)) {
    if (photoF || picOf) properties.set('view:cover', photoF?.l || 'Cover photo');
  }
  if (notesUnderName || view === 'list' || (view === 'gallery' && !card)) {
    const notes = c.f.find((f) => f.n === 'notes' && !f.hide && !f.noShow);
    if (notes) properties.set(notes.n, notes.l);
  }
  if (moreInfoF && view === 'list') properties.set(moreInfoF.n, moreInfoF.l);
  if (hasPics) properties.set('view:photos', 'Additional photos');
  if (view === 'table') properties.set('view:timestamps', 'Added / edited');
  const setProperty = (key: string) => {
    if (cellEdit?.field === key) closeCell();
    const next = { ...hiddenProperties };
    if (visible(key)) next[key] = true;
    else delete next[key];
    setHiddenProperties(next);
  };
  const propertyItems = view === 'table'
    ? [...movableColumnIds, ...[...properties.keys()].filter((key) => !columnIds.has(key))]
    : [...properties.keys()];
  /** A yes-no switch or inline status changed from the list counts as an edit, so the list's onEdited hook (e.g. syncing linked rows) runs. */
  const flip = (r: any, f: Field, v: any) => {
    if (isLinked(r)) return;
    if (asOf) return asOf.save(r, { [f.n]: v });
    const after = { ...r, [f.n]: v, edited: new Date().toISOString() };
    patch(k, r.id, after);
    if ((k === 'sch' || k === 'schi' || k === 'scho' || k === 'scha' || k === 'schs' || k === 'schos' || k === 'schsn' || k === 'scht') && f.n === 'sub') {
      const before = checkItems(r.sub);
      const completed = checkItems(v).some((x, i) => x.d && !before[i]?.d && scheduleTimerMatches(S[RUN_KEY], k, r, x.t));
      if (completed) stopTimer(S[RUN_KEY], add, setKey);
    }
    onEdited?.(r, after);
  };
  const nameNote = (r: any) => { const u = underName?.(r); const n = notesUnderName && visible('notes') && String(r.notes || '').trim() ? <RichText text={r.notes} className="expense-name-note" /> : null; return u || n ? <>{u}{n}</> : null; };
  /** Gallery card for lists without their own: photo, title, then every filled-in field. */
  const autoCard = (r: any) => {
    const showCover = visible('view:cover');
    const photo = showCover ? (photoF ? coverPhoto(r) || galleryPhotoFallback?.(r) : picOf?.(r)) : null;
    // the name is already the cover: it isn't written again underneath
    const nameIsCover = showCover && !!photoF?.coverText && !photoF.bare && !photo;
    const suffix = titleSuffix?.(r);
    return (
    <>
      {photo ? <AttImg att={photo} alt={String(nameOf(r) ?? '')} className={photoF ? 'cph' : 'cph fit'} /> : null}
      {showCover && !photo && photoF && !photoF.bare ? (photoF.coverText ? <div className={'cph cph-text' + (String(nameOf(r) ?? '').length > 40 ? ' long' : String(nameOf(r) ?? '').length > 18 ? ' mid' : '')} title={String(nameOf(r) ?? '')} style={photoF.coverBg ? { backgroundColor: photoF.coverBg(r), color: '#fff' } : undefined}><span>{nameOf(r)}</span></div> : photoF.avatar ? <Avatar r={r} className="cph" /> : galleryHide?.includes('icon') ? null : <div className="cph">{photoF.fallbackIc?.(list, r) || photoF.ic || '🖼️'}</div>) : null}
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
      {cardTop?.(r)}
      <dl className="kv">
        {galleryFields
          .filter((f) => visible(f.n) && (!f.onlyIf || f.onlyIf(r)) && (f.yn || f.inline || fieldVal(f, r) !== undefined) && fieldVal(f, r) !== null && fieldVal(f, r) !== '' && !(Array.isArray(fieldVal(f, r)) && !fieldVal(f, r).length))
          .map((f) => (
            <Fragment key={f.n}>
              <div><dt>{f.ic} {f.l}</dt><dd><Cell f={f} r={r} onSet={isLinked(r) ? undefined : (v) => flip(r, f, v)} /></dd></div>
              {extrasAfter(f.n).filter((x) => visible(extraProperty(x.l))).map((x) => { const v = x.cell(r); return v ? <div key={x.l}><dt>{x.ic} {x.l}</dt><dd>{v}</dd></div> : null; })}
            </Fragment>
          ))}
        {(extra || []).filter((x) => visible(extraProperty(x.l)) && (!x.after || !shownCols.has(x.after) || galleryFields.some((f) => f.n === x.after && !visible(f.n)))).map((x) => { const v = x.cell(r); return v ? <div key={x.l}><dt>{x.ic} {x.l}</dt><dd>{v}</dd></div> : null; })}
      </dl>
      {minis.some((f) => visible(f.n)) ? <div className="minis">{minis.filter((f) => visible(f.n)).map((f) => <Cell key={f.n} f={f} r={r} onSet={isLinked(r) ? undefined : (v) => flip(r, f, v)} />)}</div> : null}
      {!notesUnderName && visible('notes') && r.notes ? <p style={{ margin: 0, fontSize: 13 }}><RichText text={r.notes} /></p> : null}
      {cardBottom?.(r)}
    </>
    );
  };
  const [flt, setFlt] = useLocalPreference(filterPreferenceKey, EMPTY_FILTERS);
  // ⌨️ the search box stays usable while Chrome sorts a large list: paint the keystroke now,
  // then let React schedule the expensive filtered re-render as a transition. On very long lists
  // (e.g. Words) also wait for a short pause, so holding a key doesn't queue a sort per letter.
  const [searchText, setSearchText] = useState(flt.__q || '');
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const fltRef = useRef(flt);
  fltRef.current = flt;
  const queueSearch = (q: string) => {
    setSearchText(q);
    clearTimeout(searchTimer.current);
    const apply = () => startTransition(() => setFlt({ ...fltRef.current, __q: q }));
    if (base.length > 5000) searchTimer.current = setTimeout(apply, 180); else apply();
  };
  useEffect(() => { clearTimeout(searchTimer.current); setSearchText(flt.__q || ''); }, [flt.__q]);
  useEffect(() => () => clearTimeout(searchTimer.current), []);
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
    const take = () => {
      if (pendingFind?.k !== k) return;
      const target = pendingFind; pendingFind = null;
      const row = target.id == null ? null : bothSides.find((r: any) => String(r.id) === String(target.id));
      setFlt({ __q: target.text }); setFiltersOpen(false);
      if (row && editable && !readOnly) startEdit(row);
    };
    take();
    window.addEventListener('lm-find', take);
    return () => window.removeEventListener('lm-find', take);
  }, [k]);
  // id → label for a linked field being sorted by: built once, never one list scan per comparison
  const sortRefMap = useMemo(() => {
    if (!sortBy.startsWith('f:')) return null;
    const f = c.f.find((z) => z.n === sortBy.slice(2));
    if (!f || f.t !== 'ref' || !f.ref) return null;
    const m = new Map<string, string>();
    for (const x of list(f.ref)) { const id = String(x.id); if (!m.has(id)) m.set(id, f.rl ? String(f.rl(x)) : id); }
    for (const [eid, el] of refExtras(f, list)) m.set(eid, String(el));
    return m;
  }, [sortBy, c, list]);
  const cmpRows = (a: any, b: any) => {
    if (dayReorder && dayBreak) {
      const { days } = dayReorder;
      const group = days.indexOf(a[dayBreak]) - days.indexOf(b[dayBreak]) || textOrder.compare(String(a[dayBreak] ?? ''), String(b[dayBreak] ?? ''));
      if (group) return group;
      if (sortBy === 'default') return dayReorder.compare(a, b);
    }
    if (sortBy.startsWith('c:')) { const cs = customSorts?.find(([key]) => `c:${key}` === sortBy); if (cs) return cs[2](a, b) || b.id - a.id; }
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
        return sortRefMap?.get(String(r[n])) ?? '';
      };
      const x = val(a), y = val(b);
      return (!x ? 1 : 0) - (!y ? 1 : 0) || baseOrder.compare(x, y) || b.id - a.id;
    }
    if (sortBy !== 'default') return sortRows(sortBy, a, b, nameOf, (r) => (moneyF ? +r[moneyF.n] || 0 : 0)) || b.id - a.id;
    // your dragged order first (rows never dragged go after, in the usual order)
    if (reorderable && (a[orderField] != null || b[orderField] != null)) { const d = (a[orderField] ?? 1e9) - (b[orderField] ?? 1e9); if (d) return d; }
    let x: any = a[c.sort || ''] ?? '', y: any = b[c.sort || ''] ?? '';
    if (c.sort === 'day') { x = weekDays().indexOf(x); y = weekDays().indexOf(y); }
    if (!c.sort) return b.id - a.id;
    const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : textOrder.compare(String(x), String(y));
    return (c.asc ? cmp : -cmp) || b.id - a.id;
  };
  // the comparator changes with the sort controls; the wrapper stays stable so the sorted list is cached between re-renders
  const cmpRef = useRef(cmpRows);
  cmpRef.current = cmpRows;
  const cmp = useCallback((a: any, b: any) => cmpRef.current(a, b), []);
  // 📌 pin / unpin a row: it stays at the top of the list
  const pinBtn = (r: any) => (pinnable && !readOnly ? <button type="button" className={'x pin-btn' + (isPinned(r) ? ' on' : '')} title={isPinned(r) ? 'Unpin (back to its usual place)' : 'Pin to top'} aria-label={`${isPinned(r) ? 'Unpin' : 'Pin'} ${nameOf(r) || 'row'}`} aria-pressed={isPinned(r)} onClick={() => patch(k, r.id, pinPatch(r))}>📌</button> : null);
  // 🔎 the search and filters, for counts outside the list (e.g. 🗂️ All words (n))
  const narrowSig = JSON.stringify(flt);
  useEffect(() => {
    if (!onNarrow) return;
    onNarrow(filterCount(flt) ? (rs: any[]) => applyFilters(c.f, rs, flt, list, !!c.done, nameF) : null);
  }, [narrowSig]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onNarrow?.(null), []); // eslint-disable-line react-hooks/exhaustive-deps
  // Big lists (e.g. tens of thousands of words) must not be filtered and sorted again on every unrelated re-render.
  // The comparator reads current values through a ref; this signature says when the sort itself actually changed.
  const sortSig = JSON.stringify([k, sortBy, c.sort, c.asc, !!pinnable, !!dayReorder, dayBreak, timeOrder?.field, timeOrder?.start, !!reorderable, orderField, moneyF?.n, customSorts?.map(([key]) => key)]);
  const sortedRows = useMemo(() => {
    const filtered = applyFilters(c.f, base, flt, listNow.current, !!c.done, nameF);
    if (!sortReady && largeList) return filtered;
    // A–Z / Z→A on a huge list: look up each name once, not 4 times per comparison (~2M calls for 60k rows)
    if (largeList && !pinnable && !dayReorder && !timeOrder && (sortBy === 'az' || sortBy === 'za')) {
      const decorated = filtered.map((r: any) => ({ r, n: String(nameOf(r) ?? '') }));
      const sign = sortBy === 'az' ? 1 : -1;
      decorated.sort((a, b) => sign * nameOrder.compare(a.n, b.n) || (b.r.id - a.r.id));
      return decorated.map((d) => d.r);
    }
    return filtered.sort((a, b) => (pinnable ? (isPinned(b) ? 1 : 0) - (isPinned(a) ? 1 : 0) : 0) || cmp(a, b));
  }, [base, c, flt, nameF, sortSig, cmp, pinnable, sortReady, largeList]);
  // parent → children tree (each level in the current sort order); a child whose parent is filtered out shows at the top level
  const { rows, depth } = useMemo(() => {
    const depth = new Map<any, number>();
    if (!parentField) return { rows: sortedRows, depth };
    const shown = new Set(sortedRows.map((r) => String(r.id)));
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
    return { rows: out, depth };
  }, [sortedRows, parentField]);
  // filters, ticks and export still work on every row; only the drawing is in pages
  const pageSize = k === 'word' ? 50 : PAGE_ROWS;
  const [drawn, setDrawn] = useState(pageSize);
  const ind = (r: any) => depth.get(r.id) || 0;
  const canCollapseChildren = useMemo(() => !!collapsibleChildren && rows.some((r) => ind(r) > 0), [collapsibleChildren, rows, depth]);
  const [childrenCollapsed, setChildrenCollapsed] = useState(false);
  const visibleRows = useMemo(() => canCollapseChildren && childrenCollapsed ? rows.filter((r) => ind(r) === 0) : rows, [canCollapseChildren, childrenCollapsed, rows, depth]);
  const paged = useMemo(() => visibleRows.length > (k === 'word' ? pageSize : PAGE_FROM) ? visibleRows.slice(0, drawn) : visibleRows, [visibleRows, drawn, k, pageSize]);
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
  const canDrag = !!reorderable && !dayReorder && sortBy === 'default';
  const canDragDay = !readOnly && !!dayReorder && !!dayBreak && sortBy === 'default';
  const groupedDrag = useGroupedRowDrag((source, target) => dayReorder?.move(source, target));
  const dragDay = (r: any) => String(r[dayBreak!] ?? '');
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
    ordered.forEach((r: any, i: number) => { if (r[orderField] !== i) patch(k, r.id, { [orderField]: i }); });
  };
  const dragProps = (r: any) => canDragDay ? groupedDrag.row(r.id, dragDay(r)) : (canDrag ? {
    draggable: true,
    onDragStart: (e: React.DragEvent) => { setDragId(r.id); e.dataTransfer.effectAllowed = 'move'; },
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); if (overId !== r.id) setOverId(r.id); },
    onDragLeave: () => setOverId((o) => (o === r.id ? null : o)),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); dropOn(r); setDragId(null); setOverId(null); },
    onDragEnd: () => { setDragId(null); setOverId(null); },
  } : {});
  const dragCls = (r: any) => canDragDay ? groupedDrag.className(r.id) : (canDrag ? ' dragrow' : '') + (dragId === r.id ? ' dragging' : '') + (overId === r.id && dragId !== r.id ? ' dragover' : '');
  const handle = canDrag ? <span className="draghd" title="Drag to reorder" aria-hidden="true">⠿</span> : null;
  // ✋ a gallery card's handle: press and drag it (finger or mouse) onto the card it should go before
  const rowAt = (x: number, y: number) => { const el = document.elementFromPoint(x, y)?.closest('[data-rid]'); return el ? paged.find((r: any) => String(r.id) === el.getAttribute('data-rid')) : undefined; };
  const dayHandle = (r: any, gallery = false) => {
    if (!canDragDay) return null;
    const day = dragDay(r);
    const peers = paged.filter((row: any) => dragDay(row) === day).map((row: any) => row.id);
    return peers.length > 1 ? groupedDrag.handle(r.id, day, nameOf(r) || 'exercise', peers, gallery) : null;
  };
  const cardHandle = (r: any) => canDragDay ? dayHandle(r, true) : (canDrag ? (
    <span className="draghd ghd" title="Drag to reorder" aria-label={`Move ${nameOf(r) || 'this'}`} role="button"
      onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); setDragId(r.id); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); }}
      onPointerMove={(e) => { if (dragRef.current == null) return; const t = rowAt(e.clientX, e.clientY); setOverId(t ? t.id : null); }}
      onPointerUp={(e) => { if (dragRef.current == null) return; const t = rowAt(e.clientX, e.clientY); if (t) dropOn(t); setDragId(null); setOverId(null); }}
      onPointerCancel={() => { setDragId(null); setOverId(null); }}
      onClick={(e) => e.stopPropagation()}>⠿</span>
  ) : null);
  const hasOrder = !!reorderable && base.some((r: any) => r[orderField] != null);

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
  if (sortBy === 'default' && timeSection) {
    let previous: string | undefined;
    paged.forEach((row, at) => {
      const section = timeSection(row);
      if (section && section.label !== previous) {
        marks.push({ ...section, key: `section-${at}`, field: '', min: -Infinity, at });
      }
      previous = section?.label;
    });
  }
  // a new day (or whatever dayBreak names) starts here: a line above it
  // 📌 pinned rows in their own section, like the habit tracker's: a "📌 Pinned (n)" divider above them and an
  // "Everything else (n)" one above the rest (a sub-row goes with its top row)
  const byIdAll = useMemo(() => new Map(rows.map((r: any) => [String(r.id), r])), [rows]);
  const pinGroup = (r: any) => { let cur = r; for (let n = 0; parentField && cur?.[parentField] && n < 20; n++) { const up = byIdAll.get(String(cur[parentField])); if (!up) break; cur = up; } return isPinned(cur); };
  const pinnedN = pinnable ? rows.filter(pinGroup).length : 0;
  const pinHead = (i: number): string => {
    if (!pinnedN || pinnedN === rows.length || !paged[i]) return '';
    if (i === 0) return pinGroup(paged[0]) ? `📌 Pinned (${pinnedN})` : '';
    return pinGroup(paged[i - 1]) && !pinGroup(paged[i]) ? `Everything else (${rows.length - pinnedN})` : '';
  };
  const pinDiv = (i: number, row?: boolean) => { const t = pinHead(i); if (!t) return null; const d = <div className="hdiv pin-div" role="separator"><span>{t}</span></div>; return row ? <tr className="hdivrow"><td colSpan={99}>{d}</td></tr> : d; };
  const dayChanged = (i: number) => !!dayBreak && i > 0 && String(paged[i]?.[dayBreak] ?? '') !== String(paged[i - 1]?.[dayBreak] ?? '');
  const brk = (i: number) => !dayBreakLabel && dayChanged(i);
  const dayDivider = (i: number) => {
    if (!dayBreakLabel || !paged[i] || (i > 0 && !dayChanged(i))) return null;
    const label = dayBreakLabel(paged[i]);
    const action = dayBreakAction?.(paged[i]);
    return label ? <div className="hdiv day-divider" role={action ? 'group' : 'separator'} aria-label={action ? `${label} workout plan` : undefined}><span>{label}</span>{dayBreakDetail?.(paged[i])}{action ? <span className="day-divider-action">{action}</span> : null}</div> : null;
  };
  const dayDividerRow = (i: number) => {
    const divider = dayDivider(i);
    return divider ? <tr key={`day-${i}`} className="hdivrow day-divider-row"><td colSpan={99}>{divider}</td></tr> : null;
  };
  const withNow = (els: ReactNode[], mark: (m: { key: string; label: string; cls: string }) => ReactNode) => {
    const out = [...els];
    // from the last place back, so the earlier places don't move; at one place, the earlier time first
    [...marks].sort((a, b) => b.at - a.at || b.min - a.min).forEach((m) => { if (m.at <= out.length) out.splice(Math.min(m.at, out.length), 0, mark(m)); });
    return out;
  };
  // 📱 tapActs: the row tapped last, whose buttons show (list view, phone)
  const [actsOn, setActsOn] = useState<string | null>(null);
  // ticked rows for bulk delete (only those still shown count)
  const pick = useSelection(visibleRows.filter((r: any) => !isLinked(r)).map((r: any) => r.id));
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
  const removeMany = () => { const picked = rows.filter((r: any) => pick.has(r.id)); if (delAs) delAs.run(picked); else picked.forEach(remove); pick.clear(); };

  /** `edit` is the row being edited in the pop-up, or null for the add form */
  // one save at a time: while a save waits (reading photos, a slow list) more clicks on Add / Save, or Enter, do nothing,
  // so a lagging form never adds the same row twice
  const saving = useRef(false);
  const inferIndianGst = !S.prof?.cur || S.prof.cur === 'INR';
  const formGst = (fd: FormData) => {
    const gstRate = String(fd.get('gstRate') || '');
    const categoryRates = gstRate ? [] : productCategoryGstRates(fd.getAll('pcatg').map(String), listNow.current(PRODCAT_KEY));
    const categoryRate = categoryRates.length === 1 ? categoryRates[0] : null;
    const conflictingRates = categoryRates.length > 1;
    const rate = conflictingRates ? null : categoryRate ?? expenseGstRate({
      gstRate, cat: fd.get('cat'), desc: fd.get('desc'), merch: fd.get('merch'), brand: fd.get('brand'),
    }, inferIndianGst);
    return { gstRate, categoryRate, conflictingRates, rate, inclusive: fd.has('gstInclusive'), amount: fromCommas(String(fd.get('amt') || '')) };
  };
  const updateGstPreview = (form: HTMLFormElement) => {
    const output = form.querySelector('output[data-gst]');
    if (!output) return;
    const { gstRate, categoryRate, conflictingRates, rate, inclusive, amount } = formGst(new FormData(form));
    if (rate === null) {
      output.textContent = conflictingRates ? 'Product categories have different GST rates. Choose the rate from your invoice.' : inclusive ? 'Choose the GST rate from your invoice if the rate is unknown.' : 'Choose a GST rate before saving a tax-exclusive amount.';
      return;
    }
    const { tax, net, gross } = gstAmounts(amount, rate, inclusive);
    const source = categoryRate !== null ? ' (product category)' : '';
    output.textContent = `${gstRate || source ? '' : 'Estimated '}${rate}% GST${source} · ${moneyFine(tax)} tax · ${moneyFine(net)} before tax · ${moneyFine(gross)} total`;
  };
  const showSaveErrors = k === 'bud' || k === 'word';
  const validateSave = (form: HTMLFormElement, inlineField?: string) => {
    const scope = inlineField ? form.querySelector(`[data-f="${inlineField}"]`) : form;
    const controls = [...(scope?.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input:invalid, select:invalid, textarea:invalid') ?? [])]
      .filter(control => !control.closest('[hidden]'));
    if (!controls.length) return true;

    const reasons = new Set<string>();
    for (const control of controls) {
      const field = control.closest<HTMLElement>('[data-f]');
      field?.closest('fieldset.shut')?.classList.remove('shut');
      const label = c.f.find(f => f.n === field?.dataset.f)?.l || control.getAttribute('aria-label') || control.name || 'Field';
      const message = control.validity.valueMissing
        ? (control instanceof HTMLSelectElement ? 'Choose an option.' : 'This field is required.')
        : control.validationMessage;
      reasons.add(`${label}: ${message}`);
    }
    setErr(<ul>{[...reasons].map(reason => <li key={reason}>{reason}</li>)}</ul>);
    return false;
  };
  const submit = async (e: FormEvent<HTMLFormElement>, edit: any, inlineField?: string) => {
    e.preventDefault();
    if (saving.current) return;
    if (showSaveErrors && !validateSave(e.currentTarget, inlineField)) return;
    if (inlineField && !showSaveErrors) {
      const field = e.currentTarget.querySelector(`[data-f="${inlineField}"]`);
      const controls = field?.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea');
      if (controls && [...controls].some((control) => !control.reportValidity())) return;
    }
    saving.current = true;
    // only photos need the screen-wide wait: other saves stay as quick as before
    const hasPhoto = [...e.currentTarget.querySelectorAll<HTMLInputElement>('input[type=file]')].some((input) => input.files?.length);
    if (hasPhoto) setUploading(true);
    const btn = e.currentTarget.querySelector<HTMLButtonElement>('.modal-act button:not([type="button"])');
    if (btn) btn.disabled = true;
    try {
      await saveForm(e, edit, inlineField);
    } catch (error) {
      if (!showSaveErrors) throw error;
      console.error('Could not complete the save.', error);
      const item = k === 'bud' ? 'Budget item' : 'word';
      setErr(`Could not save the ${item} because of an unexpected error. Your form is still open. Try saving again.`);
    } finally {
      saving.current = false;
      if (hasPhoto) setUploading(false);
      if (btn) btn.disabled = false;
    }
  };
  const saveForm = async (e: FormEvent<HTMLFormElement>, edit: any, inlineField?: string) => {
    const form = e.currentTarget;
    if (k === 'ven' && !edit) suggestVendorLogo(form);
    const fd = new FormData(form);
    const initial = inlineField ? inlineDefaults.current.get(form) : undefined;
    if (inlineField && !initial) return;
    const values = (data: FormData, name: string) => data.getAll(name).map((value) => typeof value === 'string' ? value : value.size ? [value.name, value.size, value.lastModified] : '');
    const changed = (name: string) => !initial || JSON.stringify(values(initial, name)) !== JSON.stringify(values(fd, name));
    const documentChoice = k === 'exp' ? form.querySelector<HTMLInputElement>('input[name="desc"]')?.dataset.documentChoice : undefined;
    const row: any = { id: edit ? edit.id : Date.now() };
    setErr('');
    if (showSaveErrors && readOnly) return setErr('This list is read-only. Switch to your own account to save changes.');
    if (showSaveErrors && !inlineField && !String(fd.get(k === 'bud' ? 'name' : 'word') ?? '').trim()) {
      return setErr(k === 'bud' ? 'Enter a name for the Budget item.' : 'Enter a word before saving.');
    }
    if (k === 'word' && fd.has('inBudget') && edit && !edit.inBudget) {
      const deletedBudget = listNow.current('_trash').some((entry) => entry.section === 'bud' && entry.row.wordId === String(edit.id));
      if (deletedBudget) return setErr('The linked Budget item is in Deleted items. Restore it there to resume syncing.');
    }
    const budgetId = k === 'role' && fd.get('isBud') ? String(fd.get('bud') || '') : '';
    const chosenBudget = budgetId ? listNow.current('bud').find((item) => String(item.id) === budgetId) : undefined;
    if (budgetId && (!chosenBudget || (chosenBudget.role && chosenBudget.role !== String(row.id)))) {
      return setErr('Choose an available budget item or clear the selection to create one.');
    }
    // e.g. categories: no two rows may have the same name
    { const missing = c.f.find((f) => f.needWhen?.(fd) && !String(fd.get(f.n) ?? '').trim() && (!initial || changed(f.n) || !f.needWhen?.(initial))); if (missing) return setErr(`${missing.l} is needed.`); }
    // a required multi-line box (e.g. 💭 Vision / purpose): browsers don't check those, so it's checked here (unless hidden)
    { const blank = c.f.find((f) => (!initial || changed(f.n)) && f.para && !f.opt && !f.hide && !(form.querySelector(`[data-f="${f.n}"]`) as HTMLElement | null)?.hidden && form.querySelector(`[data-f="${f.n}"]`) && !String(fd.get(f.n) ?? '').trim()); if (blank) return setErr(`${blank.l} is needed.`); }
    { const zero = c.f.find((f) => changed(f.n) && f.positive && !(Number(fromCommas(String(fd.get(f.n) ?? ''))) > 0)); if (zero) return setErr(`${zero.l} must be more than 0.`); }
    if (k === 'bud' && changed('emiTotal') && fd.get('emiTotal') && !emiCount(fd.get('emiTotal'))) {
      return setErr('Enter a positive whole number for total EMI instalments.');
    }
    if (k === 'bud' && changed('emiAmount') && fd.get('emiAmount') && !(Number(fd.get('emiAmount')) > 0)) {
      return setErr('Amount per EMI must be more than zero.');
    }
    if (k === 'bud' && fd.get('payType') === 'EMI' && changed('emiDownPayment') && fd.get('emiDownPayment')) {
      const paid = Number(fromCommas(String(fd.get('emiDownPayment'))));
      if (!Number.isFinite(paid) || paid < 0) return setErr('Down payment paid must be zero or more.');
    }
    if (k === 'exp' && fd.get('emiPaid') && (changed('emiPaid') || changed('bud'))) {
      if (!emiCount(fd.get('emiPaid'))) return setErr('Enter a positive whole number for EMI instalments paid.');
      const plan = listNow.current('bud').find((item) => String(item.id) === fd.get('bud'));
      if (budgetPayType(plan) !== 'EMI' || !emiCount(plan?.emiTotal)) return setErr('Choose a Budget item with an EMI plan or clear the instalments paid field.');
    }
    const gst = k === 'exp' && fd.has('gstRate') && ['gstRate', 'gstInclusive', 'amt', 'pcatg', 'cat', 'desc', 'merch', 'brand'].some(changed)
      ? formGst(fd) : null;
    if (gst?.conflictingRates) return setErr('Product categories have different GST rates. Choose the rate from your invoice.');
    if (gst && !gst.inclusive && gst.rate === null) return setErr('Choose a GST rate for the tax-exclusive amount.');
    // ↳ a row can't be its own parent, nor sit under one of its own sub-items (a loop)
    if (parentField && edit) {
      const pid = String(fd.get(parentField) ?? '').trim();
      if (pid && pid === String(edit.id)) return setErr(`It can’t be a sub-item of itself: pick another ${(c.f.find((f) => f.n === parentField)?.l || 'parent').toLowerCase()}, or none.`);
      for (let at = pid, seen = 0; at && seen < 500; seen++) {
        const up = list(k).find((r: any) => String(r.id) === at);
        if (!up) break;
        if (String(up[parentField] ?? '') === String(edit.id)) return setErr(`That one is already inside this one, so it can’t also be its ${(c.f.find((f) => f.n === parentField)?.l || 'parent').toLowerCase()}.`);
        at = String(up[parentField] ?? '');
      }
    }
    const uf = c.unique ? c.f.find((f) => f.n === c.unique) : undefined;
    if (uf && (changed(uf.n) || (c.uniqueIn && changed(c.uniqueIn)))) {
      const v = String(fd.get(uf.n) ?? '').trim();
      const scope = c.uniqueIn ? String(fd.get(c.uniqueIn) ?? '') : '';
      if (v && list(k).some((r: any) => r.id !== edit?.id && nameKey(r[uf.n]) === nameKey(v) && (!c.uniqueIn || String(r[c.uniqueIn] ?? '') === scope))) return setErr(`“${v}” already exists — use a different ${uf.l.toLowerCase()}.`);
    }
    if (k === 'sw') {
      const organizations = listNow.current('ven');
      const name = String(fd.get('name') ?? '').trim();
      const isVen = fd.has('isVen');
      const vendor = softwareVendorName({ name, vendor: fd.get('vendor'), isVen }, organizations);
      const before = edit && (listNow.current('sw').find((item) => String(item.id) === String(edit.id)) ?? edit);
      const samePair = before && softwareNameKey(before.name) === softwareNameKey(name)
        && softwareNameKey(softwareVendorName(before, organizations)) === softwareNameKey(vendor);
      if (name && !samePair && matchingSoftware(listNow.current('sw'), organizations, name, vendor, edit?.id)) {
        return setErr(vendor ? `“${name}” already exists for ${vendor}.` : `“${name}” already exists without a vendor.`);
      }
    }
    const budgetRole = k === 'bud' && edit?.role ? linkedBudgetRole(edit, listNow.current('role')) : undefined;
    if (budgetRole && changed('name')) {
      const name = String(fd.get('name') ?? '').trim();
      if (name && nameKey(name) !== nameKey(budgetRole.name) && listNow.current('role').some((role) => role.id !== budgetRole.id && nameKey(role.name) === nameKey(name))) {
        return setErr(`“${name}” already exists as a role / designation. Use a different name.`);
      }
    }
    // 📞 a phone number is saved once: not on two rows (in either of their phone fields), nor twice on one
    {
      const pfs = c.f.filter((f) => f.t === 'phone'), typed = pfs.map((f) => [f, String(fd.get(f.n) ?? '').trim()] as const).filter(([, v]) => phoneKey(v).length >= 6);
      for (const [i, [f, v]] of typed.entries()) {
        if (!changed(f.n) && !changed(f.cc || 'cc')) continue;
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
    const retainedPhotos = wordBudgetAttachmentIds(listNow.current, k, edit);
    for (const f of c.f) {
      if (f.t !== 'file' || (initial && ![f.n, f.n + '__url', f.n + '__rm'].some(changed))) continue;
      const r = await readFileField(f, fd, edit?.[f.n], `${k}-${row.id}-${f.n}`, retainedPhotos);
      if ('err' in r) return setErr(r.err);
      row[f.n] = r.v;
    }
    if (hasPics && !initial) {
      const r = await readMorePics(fd, edit?.pics, `${k}-${row.id}`, retainedPhotos);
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
      else if (f.t === 'number') row[f.n] = f.blank && !String(fd.get(f.n) ?? '').trim() ? '' : +(fd.get(f.n) as string) || 0;
      else if (f.t === 'checklist') { try { row[f.n] = JSON.parse(String(fd.get(f.n) || '[]')); } catch { row[f.n] = []; } }
      else {
        let v = String(fd.get(f.n) ?? '');
        if (f.up) v = v.toUpperCase();
        if (f.link && v.trim()) v = toHandle(f, v);
        if (f.web && v.trim() && !/^https?:\/\//i.test(v.trim())) v = 'https://' + v.trim();
        row[f.n] = v;
      }
      if (f.t === 'phone') row[f.cc || 'cc'] = String(fd.get(f.cc || 'cc') || '+91');
      if (f.suggestionLink && fd.has(f.suggestionLink)) row[f.suggestionLink] = String(fd.get(f.suggestionLink) || '');
    });
    if (k === 'exp' && (changed('desc') || documentChoice !== undefined)) {
      const name = nameKey(row.desc);
      const documents = listNow.current('cdoc');
      if (documentChoice !== undefined) {
        row.doc = documentChoice ? documents.find((doc: any) => String(doc.id) === documentChoice)?.id ?? null : null;
      } else if (edit && name === nameKey(edit.desc) && edit.doc !== undefined) {
        row.doc = documents.find((doc: any) => String(doc.id) === String(edit.doc))?.id ?? null;
      } else {
        const matches = name ? documents.filter((doc: any) => nameKey(doc.title) === name) : [];
        row.doc = matches.length === 1 ? matches[0].id : null;
      }
    }
    // a field hidden by showWhen / hideWhen is saved empty: an input that keeps its own value (e.g. chips) would otherwise
    // save what was picked before it was hidden (a professional contact keeping its old personal relation)
    c.f.forEach((f) => {
      if (k === 'ven' && row.orgType === 'Government' && (f.n === 'share' || f.n === 'biz')) {
        if (edit?.[f.n] != null) row[f.n] = edit[f.n];
        return;
      }
      if (!(f.showWhen || f.hideWhen) || f.t === 'file' || f.derive) return;
      if ((form.querySelector(`[data-f="${f.n}"]`) as HTMLElement | null)?.hidden) row[f.n] = ['multi', 'chips', 'tags', 'links'].includes(f.t || '') || f.many ? [] : f.t === 'checkbox' ? false : f.t === 'number' && !f.blank ? 0 : '';
    });
    // locked fields of a linked row come from it, photos as this row's own copy
    const pulled = new Set<string>();
    for (const f of c.f.filter((f) => f.pull && row[f.n] && changed(f.n))) {
      const src = list(f.ref!).find((r: any) => String(r.id) === String(row[f.n]));
      if (!src) continue;
      for (const n of f.pull!.lock) {
        pulled.add(n);
        const lf = c.f.find((x) => x.n === n);
        if (lf?.t === 'file') row[n] = await copyAtt(src[n], `${k}-${row.id}-${n}`, edit?.[n]);
        else row[n] = src[n] ?? '';
      }
    }
    // 🔗 Link with only fills the name: it isn't kept on the row
    c.f.filter((f) => f.setsName).forEach((f) => { delete row[f.n]; });
    if (k === 'word' && row.tpl && String(row.tpl) !== String(edit?.tpl ?? '') && (!row.status || row.status === 'Not started')) {
      row.status = 'Learning';
    }
    // Reports, budgets and bank balances always use the actual amount paid.
    if (gst && gst.rate !== null) {
      if (!gst.inclusive) row.amt = gstAmounts(gst.amount, gst.rate, false).gross;
      // Keep the applied rate on the expense so changing a category's rate doesn't change past tax totals.
      if (!gst.inclusive || gst.categoryRate !== null) row.gstRate = String(gst.rate);
    }

    let latestEdit = edit;
    if (initial) {
      latestEdit = listNow.current(k).find((item: any) => item.id === edit.id);
      if (!latestEdit) return setErr('This entry was deleted while you were editing.');
      for (const key of Object.keys(row)) {
        const file = c.f.some((field) => field.n === key && field.t === 'file');
        const dependent = pulled.has(key) || (gst?.rate != null
          && ((key === 'amt' && !gst.inclusive) || (key === 'gstRate' && (!gst.inclusive || gst.categoryRate !== null))))
          || (k === 'exp' && key === 'doc' && (changed('desc') || documentChoice !== undefined))
          || (k === 'word' && key === 'status' && changed('tpl'))
          || (k === 'bud' && changed('payType') && (!!(form.querySelector(`[data-f="${key}"]`) as HTMLElement | null)?.hidden || key === 'lim'));
        if (!dependent && !changed(key) && !(file && [key + '__url', key + '__rm'].some(changed))) delete row[key];
      }
      if (Object.keys(row).every((name) => name === 'id' || JSON.stringify(row[name]) === JSON.stringify(latestEdit[name]))) {
        closeCell();
        return;
      }
      Object.assign(row, { ...latestEdit, ...row });
    }
    const stamp = new Date().toISOString();
    const photoChanged = () => (fd.get('photo') as File | null)?.size || JSON.stringify(row.photo) !== JSON.stringify(edit?.photo ?? null);
    let syncActivityRepeat: (() => void) | undefined;
    if ((k === 'hab' && !row.parent) || k === 'act' || ACTIVITY_SCHEDULE_KEYS.some((key) => key === k)) {
      const key = actKey(k === 'hab' || k === 'act' ? row.name : row.title);
      const catalogs = actLists(listNow.current);
      const repeatTouched = form.dataset.repeatTouched === '1';
      const linkedNameChanged = k === 'hab' && key !== actKey(latestEdit?.name);
      const recIsOnce = (v: any) => (Array.isArray(v) ? v.includes('Once') : v === 'Once');
      const saved = (!edit || linkedNameChanged) && !repeatTouched && key && !(recIsOnce(row.rec) && row.start)
        ? activityNamed(catalogs, key)?.repeat : undefined;
      if (saved && (k !== 'hab' || !recIsOnce(saved.rec))) Object.assign(row, saved);
      const repeat = activityRepeat(row);
      const changedRepeat = edit
        ? (repeatTouched || !!inlineField) && JSON.stringify(repeat) !== JSON.stringify(activityRepeat(latestEdit))
        : repeatTouched;
      if (key && changedRepeat) {
        const targets = activityRepeatTargets(catalogs, key, repeat);
        syncActivityRepeat = () => {
          for (const target of targets) {
            if (target.k === k && target.row.id === row.id) continue;
            patch(target.k, target.row.id, { ...repeat, edited: stamp });
          }
        };
      }
    }
    let syncBudgetLink: (() => void) | undefined;
    let syncActivityLink: (() => void) | undefined;
    if (k === 'bud') {
      if (row.activityKey && (!initial || changed('activitySync') || changed('activityKey') || row.activitySync !== false)) row.activitySync = true;
      if (row.activitySync) {
        const picked = actKey(row.activityKey);
        const key = picked || actKey(row.name);
        const existing = activityNamed(actLists(listNow.current), key);
        if (!key || (picked && !existing && picked !== actKey(latestEdit?.activityKey))) {
          return setErr('Choose an existing activity or clear the selection to use the Budget item’s name.');
        }
        const changedLink = !latestEdit?.activityKey || latestEdit.activitySync === false || actKey(latestEdit.activityKey) !== key;
        if (changedLink && listNow.current('bud').some((item) => String(item.id) !== String(row.id)
          && item.activitySync !== false && actKey(item.activityKey) === key)) {
          return setErr('That activity already has a linked Budget item.');
        }
        row.activityKey = key;
        const catalog = listNow.current('act').find((item) => actKey(item.name) === key);
        const lead = latestEdit && row.area !== latestEdit.area && row.cat === latestEdit.cat ? 'area' : row.cat ? 'cat' : 'area';
        const shared = budgetActivityDetails({ ...row, ...budgetAreaChanges(listNow.current, row, lead) });
        const sharedChanged = edit && JSON.stringify(shared) !== JSON.stringify(budgetActivityDetails(latestEdit));
        const coverChanged = !!edit && photoChanged();
        const restoreMissingCover = catalog && !catalog.photo && !!row.photo;
        if (changedLink || sharedChanged || coverChanged || restoreMissingCover) {
          row.activityFromBudget = true;
          let id = catalog?.id ?? Date.now();
          if (!catalog) while (listNow.current('act').some((item) => item.id === id)) id++;
          const linkCover = row.photo || (changedLink ? existing?.photo : null);
          const copiedCover = changedLink || coverChanged || restoreMissingCover || !catalog
            ? await copyAtt(linkCover, `act-${id}-photo`, catalog?.photo) : catalog.photo;
          const photo = copiedCover ?? (linkCover ? catalog?.photo ?? null : null);
          const details = existing && changedLink ? {
            ...shared, cat: shared.cat || existing.cat || '', notes: shared.notes || existing.notes,
            plc: shared.plc.length ? shared.plc : existing.plc || [],
          } : shared;
          syncActivityLink = () => {
            if (catalog) patch('act', id, { ...details, photo, edited: stamp });
            else add('act', { id, name: existing?.name ?? String(row.name).trim(), ...details, photo, created: stamp });
            if (changedLink) setKey(REMOVED_ACTIVITY_KEYS, (keys?: string[]) => keys?.includes(key) ? keys.filter((item) => item !== key) : keys);
          };
        }
      } else if (latestEdit?.activitySync === false && latestEdit.activityKey) {
        // An activity unlinked from its own page can still have a historical spending association.
        row.activityKey = latestEdit.activityKey;
      }
    }
    if (k === 'role' && (row.isBud || edit?.bud)) {
      const oldBudget = edit?.bud && listNow.current('bud').find((item) => String(item.id) === edit.bud && item.role === String(row.id));
      const budget = chosenBudget || {
        id: Date.now(), created: stamp, share: row.biz?.length ? 'Work' : 'Personal', biz: row.biz, wcat: row.wcat,
        kind: 'Service', ctype: 'Fixed cost', rec: 'Monthly', qty: 1,
      };
      if (!chosenBudget && row.isBud) {
        const ids = new Set(listNow.current('bud').map((item) => item.id));
        while (ids.has(budget.id)) budget.id++;
      }
      const relinking = String(budget.id) !== edit?.bud;
      if (chosenBudget && relinking) {
        // When adopting an existing budget, keep its prices and photo wherever the role has none.
        const salary = budgetRoleFields(budget);
        row.salMin = row.salMin === '' ? salary.salMin : row.salMin;
        row.salCurrent = row.salCurrent === '' ? salary.salCurrent : row.salCurrent;
        row.salMax = row.salMax === '' ? salary.salMax : row.salMax;
        if (!row.photo && budget.photo) {
          row.photo = await copyAtt(budget.photo, `role-${row.id}-photo`).catch(() => null);
        }
      }
      const photo = row.isBud && (relinking || photoChanged())
        ? await copyAtt(row.photo, `bud-${budget.id}-photo`, budget.photo).catch(() => null)
        : budget.photo;
      row.bud = row.isBud ? String(budget.id) : '';
      syncBudgetLink = () => {
        if (oldBudget && String(oldBudget.id) !== row.bud) patch('bud', oldBudget.id, { role: '', edited: stamp });
        if (!row.isBud) return;
        const changes = {
          ...roleBudgetFields(row, budget, listNow.current('biz')),
          photo: photo ?? (row.photo ? budget.photo ?? null : null), role: String(row.id), edited: stamp,
        };
        if (chosenBudget) patch('bud', budget.id, changes);
        else add('bud', { ...budget, ...changes });
      };
    }
    if (budgetRole) {
      const photo = photoChanged() ? await copyAtt(row.photo, `role-${budgetRole.id}-photo`, budgetRole.photo).catch(() => null) : budgetRole.photo;
      syncBudgetLink = () => patch('role', budgetRole.id, {
        ...budgetRoleFields(row), photo: photo ?? (row.photo ? budgetRole.photo ?? null : null), edited: stamp,
      });
    }
    if (!edit) row.created = stamp;
    const after = edit ? { ...latestEdit, ...row, edited: stamp } : row;
    const save = () => {
      if (initial) patch(k, edit.id, Object.fromEntries(Object.entries(after).filter(([field, value]) => JSON.stringify(value) !== JSON.stringify(latestEdit[field]))));
      else if (edit) patch(k, edit.id, after);
      else add(k, after);
      syncBudgetLink?.();
      syncActivityLink?.();
      syncActivityRepeat?.();
    };
    if ((syncBudgetLink || syncActivityLink || syncActivityRepeat) && transaction) transaction(save); else save();
    if (edit) {
      onEdited?.(latestEdit, after);
      autoPic(after);
      if (inlineField) closeCell(); else closeEdit();
      return;
    }
    onAdded?.(row);
    autoPic(row);
    // ↳ sub-items typed while adding it
    if (parentField) {
      let subs: string[] = []; try { subs = JSON.parse(String(fd.get('__subs') || '[]')); } catch {} subs.forEach((name, i) => { const kid = newSubItem(c.f, parentField, nameF?.n || 'name', inheritFromParent, row, name, row.id + 1 + i); add(k, kid); onAdded?.(kid); });
      let moves: string[] = []; try { moves = JSON.parse(String(fd.get('__moves') || '[]')); } catch {} moves.forEach((id) => { const target = list(k).find((x: any) => String(x.id) === String(id)); if (target && String(target.id) !== String(row.id)) patch(k, target.id, { [parentField]: String(row.id), edited: new Date().toISOString() }); });
    }
    form.reset();
    setFormN(formN + 1);
    setAdding(false);
    onFormReset?.();
  };

  // a field with `sec` starts a section of the form (e.g. 🌐 Social media), headed above it
  // a new row's optional questions wait under "More details" (not ones another answer brings up, or those asked first)
  const isMore = (f: Field) => !!(f.opt || f.n === 'notes') && !f.showWhen && !f.hideWhen && !f.hide && !f.derive && f.t !== 'checklist' && !ASK_FIRST[k]?.includes(f.n);
  const formSections = sections || (scope === 'work' ? c.workSections || c.sections : c.sections);
  const moreCount = c.f.filter(isMore).length;
  const withSec = (f: Field, el: ReactNode) => {
    const body = f.sec && el ? <Fragment key={'sec-' + f.n}><div className="fsec">{f.sec}</div>{el}</Fragment> : el;
    return el && isMore(f) ? <div key={'more-' + f.n} className="fm">{body}</div> : body;
  };
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  // ↳ a task's sub-tasks (a goal's sub-goals…): them, and a box to add one
  const subBox = (ed: any) => (parentField && !readOnly && !noSubBox ? <div data-subs="1" key={'subw-' + (ed ? ed.id : 'new' + formN)}><SubItemsBox key={'subs-' + (ed ? ed.id : 'new' + formN)} k={k} fields={c.f} parent={ed || null} parentField={parentField} label={childLabel || 'sub-item'} nameField={nameF?.n || 'name'} inherit={inheritFromParent} onAdded={onAdded} onOpen={startEdit} /></div> : null);
  const form = (ed: any, inlineField?: string) => {
    // adding in 💼 Work: it starts as work (the page's own starting values still win)
    const defs: Record<string, any> = ed ? { ...Object.fromEntries(c.f.map((f) => [f.n, (ed[f.n] !== undefined && ed[f.n] !== '' ? ed[f.n] : f.fallback ? f.fallback(ed) : '')])), cc: ed.cc, cc2: ed.cc2, id: ed.id } : { ...(scope === 'work' ? workDefaults(c) : {}), ...(c.addDefs?.(list) || {}), ...defaults, ...addDefs };
    if (ed) for (const field of c.f) {
      if (field.suggestionLink) defs[field.suggestionLink] = ed[field.suggestionLink] ?? '';
    }
    if (k === 'bud' && defs.activityKey) {
      defs.activityKey = defs.activitySync === false ? '' : actKey(defs.activityKey);
      if (defs.activityKey) defs.activitySync = true;
    }
    if (k === 'exp') {
      defs.gstInclusive = ed?.gstInclusive !== false;
      // Optional numeric inputs from older saves can be zero because they were left blank.
      if (ed && !Number(ed.unit)) defs.unit = '';
      if (ed && !Number(ed.qty)) defs.qty = '';
      if (ed?.gstInclusive === false) {
        const rate = expenseGstRate(ed, inferIndianGst);
        if (rate !== null) defs.amt = gstAmounts(Number(ed.amt), rate, true).net;
      }
    }
    const government = k === 'ven' && defs.orgType === 'Government';
    return (
      <form
        key={ed ? 'edit' + ed.id : 'new' + formN + JSON.stringify(defaults || {})}
        className={inlineField ? 'table-cell-editor fm-open' : ed || moreCount < 3 ? 'fm-open' : undefined}
        noValidate={!!inlineField || showSaveErrors}
        onKeyDown={inlineField ? (e) => {
          if (e.key === 'Escape' && !saving.current) { e.preventDefault(); e.stopPropagation(); closeCell(); }
        } : undefined}
        ref={(el) => {
          if (!el || el.dataset.calc) return;
          el.dataset.calc = '1';
          el.addEventListener('chips:changed', (e) => {
            const name = (e as CustomEvent<string>).detail;
            if (k === 'bud' && name === 'activityKey') {
              const toggle = el.elements.namedItem('activitySync') as HTMLInputElement | null;
              const entry = el.elements.namedItem('activityKey') as HTMLInputElement | null;
              if (toggle && entry?.value) toggle.checked = true;
            }
            applyHideWhen(el);
            autoCalc(el, name);
            applyPull(el, name);
            changeRef.current?.(el, name);
            updateGstPreview(el);
          });
          applyHideWhen(el);
          autoCalc(el);
          applyPull(el);
          applyFollow(el);
          applySame(el);
          updateGstPreview(el);
          if (inlineField) queueMicrotask(() => {
            if (!el.isConnected) return;
            inlineDefaults.current.set(el, new FormData(el));
            el.querySelector<HTMLElement>(`[data-f="${inlineField}"]:not([hidden]) :is(input:not([type=hidden]):not([readonly]),select,textarea,button)`)?.focus();
          });
        }}
        onSubmit={(e) => void submit(e, ed, inlineField)}
        onBlur={k === 'ven' && !ed ? (e) => {
          if (e.target.name === 'web') suggestVendorLogo(e.currentTarget);
        } : undefined}
        onInvalidCapture={(e) => (e.target as HTMLElement).closest?.('fieldset.shut')?.classList.remove('shut')}
        onChange={(e) => {
          const form = e.currentTarget;
          const name = e.target.name;
          if (k === 'bud' && name === 'activitySync' && e.target instanceof HTMLInputElement && !e.target.checked) {
            const entry = form.elements.namedItem('activityKey') as HTMLInputElement | null;
            if (entry?.value) setFieldValue(entry, '');
          }
          const repeatField = name || e.target.closest<HTMLElement>('[data-chips]')?.dataset.chips || '';
          if (['rec', 'days', 'start', 'mby', 'mnth', 'mwd'].includes(repeatField)) form.dataset.repeatTouched = '1';
          if (k === 'hab' && name === 'name' && !defs.parent && form.dataset.repeatTouched !== '1') {
            const key = actKey(e.target.value);
            const linked = key && key !== actKey(ed?.name) ? activityNamed(actLists(listNow.current), key)?.repeat : undefined;
            const recIsOnce = (v: any) => (Array.isArray(v) ? v.includes('Once') : v === 'Once');
            if (linked && !recIsOnce(linked.rec) && !form.dataset.habitRepeatDraft) {
              const fields = new FormData(form);
              form.dataset.habitRepeatDraft = JSON.stringify(activityRepeat({
                rec: fields.getAll('rec').map(String).filter(Boolean), days: fields.getAll('days').map(String),
                start: String(fields.get('start') || ''), mby: String(fields.get('mby') || ''),
                mnth: String(fields.get('mnth') || ''), mwd: String(fields.get('mwd') || ''),
              }));
            }
            if (form.dataset.habitRepeatDraft) {
              const repeat = linked && !recIsOnce(linked.rec) ? linked : JSON.parse(form.dataset.habitRepeatDraft) as ReturnType<typeof activityRepeat>;
              const { days, ...fields } = repeat;
              for (const [field, value] of Object.entries(fields)) {
                if (field === 'rec' && Array.isArray(value)) { setChipValues(form, 'rec', value.map(String)); continue; }
                const input = form.elements.namedItem(field) as HTMLInputElement | HTMLSelectElement | null;
                if (input) input.value = String(value ?? '');
              }
              setChipValues(form, 'days', days);
            }
          }
          applyHideWhen(form);
          autoCalc(form, name);
          applyFollow(form, name);
          applySame(form);
          applyTod(form, name);
          applySetsName(form, name);
          applyPull(form, name);
          onChange?.(form, name);
          updateGstPreview(form);
        }}
      >
        {(() => {
          const one = (f: Field) => (() => {
          // set once: React would reset a hidden input's defaultValue on every re-render, undoing values set by onChange
          // worked out from other fields, never typed in
          if (f.derive) return null;
          // asked only when adding (e.g. 🔗 Link with)
          if (f.addOnly && ed) return null;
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
              <span className="field-label">{government && f.n === 'name' ? 'Name' : `${f.ic ? f.ic + ' ' : ''}${f.l}`} {fieldMark(f)}</span>
              <Input f={government && f.n === 'name' ? { ...f, t: 'text', ph: undefined } : f} defaults={defs} k={k} current={ed?.[f.n]} />
            </>
          );
          return f.t === 'multi' ? (
            <div className="mf" key={f.n} data-f={f.n}>{body}</div>
          ) : (
            // a checklist holds several boxes, so it isn't a <label> (a click on its blank space would tick the first one)
            f.t === 'checklist' || (f.t === 'links' && f.amounts) ? <div key={f.n} data-f={f.n} className={f.t === 'checklist' ? 'mf fchk' : 'mf fchk links-amt-wrap'}>{body}</div>
            : <label key={f.n} data-f={f.n} className={f.t === 'phone' ? 'fphone' : f.wide || f.para ? 'fnotes fwide' : f.n === 'notes' || f.maps ? 'fnotes' : f.t === 'file' ? 'ffile' : f.full ? 'ffull' : undefined}>{body}</label>
          );
        })();
          if (inlineField) return <>
            {c.f.filter((f) => f.n === inlineField).map(one)}
            <div hidden>{c.f.filter((f) => f.n !== inlineField).map(one)}</div>
            {err ? <div role="alert" className="cell-edit-error">{err}</div> : null}
          </>;
          const pics = hasPics ? (ed ? <MorePics key="__pics" current={ed.pics} /> : <MorePics key="__pics" />) : null;
          const subs = formSections ? subBox(ed) : null;
          // 🗂️ in titled boxes (the list's `sections`), every field in place; fields not listed join the last box
          if (formSections) {
            const byName = new Map(c.f.map((f) => [f.n, f]));
            const listed = new Set(formSections.flatMap(([, ns]) => ns));
            const rest = c.f.filter((f) => !listed.has(f.n)).map((f) => f.n);
            // ▸ / ▾ boxes that fold (a list with foldSections): adding, only the first starts open
            const fold = !!c.foldSections;
            const flip = (e: any) => (e.currentTarget.closest('fieldset') as HTMLElement | null)?.classList.toggle('shut');
            const all = (e: any, shut: boolean) => e.currentTarget.form?.querySelectorAll('fieldset.fsect').forEach((x: HTMLElement, i: number) => x.classList.toggle('shut', shut && i > 0));
            return <>{fold ? (
              <div className="fsect-all">
                <button type="button" className="fclear" onClick={(e) => all(e, true)}>⊟ Collapse all</button>
                <button type="button" className="fclear" onClick={(e) => all(e, false)}>⊞ Expand all</button>
              </div>
            ) : null}{formSections.map(([title, ns], si) => (
              <fieldset key={title} className={'fsect' + (fold ? ' fold' : '') + (fold && !ed && si > 0 ? ' shut' : '')}>
                <legend>{fold ? <button type="button" className="fsect-tog" onClick={flip}><span className="fsect-a" aria-hidden="true" />{title}</button> : title}</legend>
                {[...ns, ...(si === formSections!.length - 1 ? rest : [])].map((n) => n === '__pics' ? pics
                  : n === '__gstPreview' ? <output key={n} className="mu ffull" data-gst aria-live="polite" />
                  : n.startsWith('§ ') ? <div key={n} className="fsect-sub">{n.slice(2)}</div>
                  : byName.has(n) ? <Fragment key={n}>{one(byName.get(n)!)}</Fragment> : null)}
                {/* ↳ sub-tasks (sub-goals…) in the Main box */}
                {si === 0 ? subs : null}
              </fieldset>
            ))}</>;
          }
          return <>
            {[...c.f.filter((f) => f.askFirst), ...c.f.filter((f) => !f.askFirst)].map((f) => withSec(f, one(f)))}
            {hasPics ? (ed ? pics : <div className="fm">{pics}</div>) : null}
          </>;
        })()}
        {/* ↳ a list with sub-items without boxes (sections): its sub-items box after the fields */}
        {inlineField || formSections ? null : subBox(ed)}
        {moreCount >= 3 && !ed && !formSections ? <button type="button" className="fclear fm-tog" onClick={(e) => e.currentTarget.form?.classList.toggle('fm-open')}><span className="fm-a">＋ More details ({moreCount})</span><span className="fm-b">− Fewer details</span></button> : null}
        {showSaveErrors && !inlineField && err ? (
          <div role="alert" style={{ flexBasis: '100%', color: 'var(--rd)' }}>{err}</div>
        ) : null}
        <div className="modal-act" style={{ flexBasis: '100%' }}>
          {ed && !inlineField ? <button type="button" className="btn" style={{ background: 'var(--rd)', color: '#fff', marginRight: 'auto' }} onClick={() => setPendingDel(ed)}>Delete</button> : null}
          {/* ✅ ⇄ 🏔️ a todo made into a goal, or a goal into a todo */}
          {ed && !inlineField && (k === 'todo' || k === 'goal') && !readOnly ? <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }}
            onClick={() => { const name = k === 'todo' ? ed.text : ed.title; if (!confirm(`Make “${name || 'this'}” a ${k === 'todo' ? 'goal' : 'todo'}? It moves to ${k === 'todo' ? 'Goals' : 'Todo'}.`)) return; add(k === 'todo' ? 'goal' : 'todo', k === 'todo' ? todoToGoal(ed) : goalToTodo(ed)); del(k, ed.id); closeEdit(); }}>
            {k === 'todo' ? '🏔️ Make it a goal' : '✅ Make it a todo'}</button> : null}
          <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={inlineField ? () => { if (!saving.current) closeCell(); } : requestClose}>{t('Cancel')}</button>
          <button className="btn">{inlineField ? t('Save') : t(ed ? 'Save changes' : 'Add')}</button>
        </div>
      </form>
    );
  };

  // 🔎 ＋ quick add: the searched names (comma-separated) that aren't in the list yet, added without the form
  // One pass over the list per change, not one pass per typed name (Words can hold tens of thousands).
  const knownNames = useMemo(() => {
    const out = new Set<string>();
    if (!quickAdd || !nameF) return out;
    for (const r of list(k)) { const n = String(r[nameF.n] ?? '').trim().toLowerCase(); if (n) out.add(n); }
    return out;
  }, [quickAdd, nameF, list, k]);
  const quickNew: string[] = !quickAdd || !nameF ? [] : [...new Set(String(flt.__q || '').split(/[,\n]/).map((x) => x.trim()).filter(Boolean))]
    .filter((n) => !knownNames.has(n.toLowerCase()));
  const [quickInBudget, setQuickInBudget] = useState(false);
  const addQuick = () => {
    if (!nameF || !quickNew.length) return;
    const now = Date.now(), at = new Date().toISOString();
    quickNew.forEach((n, i) => { const row = { ...(defaults || {}), ...(k === 'word' && quickInBudget ? { inBudget: true } : {}), id: now + i, [nameF.n]: n, created: at }; add(k, row); onAdded?.(row); });
    setQuickInBudget(false);
    setFlt({ ...flt, __q: '' });
  };
  return (
    <ListCtx.Provider value={{ k, scheduleSummary: (view === 'table' || view === 'list') && SCHED_KEYS.some((key) => key === k) }}><LockTicksCtx.Provider value={!!lockTicks}>
      <div className="lbar">
        {noAdd ? null : addButton ? addButton(openAdd) : <button type="button" className="btn addbtn" title="Shortcut: N" onClick={() => openAdd()}>＋ {appLang() === 'en' ? addLabel || `Add ${noun}` : t('Add')}</button>}
        {hasFilters ? <input type="search" className="lsearch" title="Shortcut: S" placeholder={quickAdd ? `🔎 ${t('Search…')} (or type new ones to add, comma-separated)` : `🔎 ${t('Search…')}`} value={searchText} onChange={(e) => queueSearch(e.target.value)} aria-label="Search"
          onKeyDown={quickAdd ? (e) => { if (e.key === 'Enter' && quickNew.length) { e.preventDefault(); addQuick(); } } : undefined} /> : null}
        {k === 'word' && quickNew.length > 0 ? <label><input type="checkbox" checked={quickInBudget} onChange={(e) => setQuickInBudget(e.target.checked)} /> {WORD_BUDGET_LABEL}</label> : null}
        {quickAdd && quickNew.length ? <button type="button" className="btn quick-add" onClick={addQuick} title="Added straight away (press Enter in the search box too)">＋ Add {quickNew.length === 1 ? `“${quickNew[0]}”` : `${quickNew.length} ${noun}s`}</button> : null}
        <div style={{ flex: 1 }} />
        {canCollapseChildren ? (
          <div className="fold-all" role="group" aria-label="Sub-habit visibility">
            {childrenCollapsed
              ? <button type="button" className="fclear" onClick={() => setChildrenCollapsed(false)}>⊞ {t('Expand all')}</button>
              : <button type="button" className="fclear" onClick={() => { pick.clear(); setChildrenCollapsed(true); }}>⊟ {t('Collapse all')}</button>}
          </div>
        ) : null}
        {printRows ? <button type="button" className="fclear" onClick={() => printRows(rows)}>🖨️ Print schedule</button> : null}
        {base.length || owns.some((option) => option.showEmpty) ? (
          <div className="lctl">
          {hasFilters ? <button type="button" className={'fclear' + (activeFilterCount ? ' set' : '')} aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}>🔎 Filter{activeFilterCount ? ` (${activeFilterCount})` : ''}</button> : null}
          {hasOrder ? <button type="button" className="fclear" title="Forget the dragged order and go back to the usual order" onClick={() => base.forEach((r: any) => r[orderField] != null && patch(k, r.id, { [orderField]: null }))}>↺ Reset order</button> : null}
          {base.length > 1 ? (
            <select className={'sortsel' + (sortBy !== 'default' ? ' set' : '')} value={sortBy} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">
              {sorts.map(([v, l]) => <option key={v} value={v}>↕ {t(l)}</option>)}
            </select>
          ) : null}
          {view === 'gallery' || view === 'list' ? <button type="button" className={'fclear info-tog' + (noInfo ? '' : ' set')} aria-pressed={!noInfo} onClick={() => setNoInfo(!noInfo)} title={noInfo ? 'Show each card’s details' : 'Show only each card’s photo and name'}>{noInfo ? 'ℹ️ Info off' : 'ℹ️ Info on'}</button> : null}
          {onlyOwn >= 0 ? null : <div className="vtog" role="group" aria-label="View">
            <button type="button" className={view === 'table' ? 'on' : ''} aria-pressed={view === 'table'} onClick={() => setView('table')}>☰ {t('Table')}</button>
            <button type="button" className={view === 'gallery' ? 'on' : ''} aria-pressed={view === 'gallery'} onClick={() => setView('gallery')}>▦ {t('Gallery')}</button>
            <button type="button" className={view === 'list' ? 'on' : ''} aria-pressed={view === 'list'} onClick={() => setView('list')}>¶ {t('List')}</button>
            {owns.map((o, i) => <button key={ownKey(i)} type="button" className={view === ownKey(i) ? 'on' : ''} aria-pressed={view === ownKey(i)} onClick={() => setView(ownKey(i))}>{o.ic} {o.label}</button>)}
            {view === 'table' ? <button type="button" className="fclear" title="Reset resized column widths and row heights in this table" onClick={() => resetTableSizes(pk)}>↺ Reset sizes</button> : null}
          </div>}
          </div>
        ) : null}
        {standardView && properties.size > 0 ? (
          <details key={view} ref={propertyMenu} className="property-menu" onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            e.stopPropagation();
            e.currentTarget.open = false;
            e.currentTarget.querySelector('summary')?.focus();
          }}>
            <summary title="Property visibility" aria-label="Property visibility">☰</summary>
            <div className="property-panel">
              <div className="property-heading"><b>Properties</b><button type="button" className="fclear" onClick={() => {
                setHiddenProperties(DEFAULT_PROPERTY_VISIBILITY);
                if (view === 'table') setColumnOrder(DEFAULT_COLUMN_ORDER);
              }}>Reset</button></div>
              <div className="property-options" {...columnSort.zone(columnDropGroup, movableColumns.length)}>
                {propertyItems.map((key, index) => {
                  const label = properties.get(key)!;
                  const sortable = view === 'table' && index < movableColumns.length;
                  const drag = sortable ? columnSort.item(key, columnDropGroup, index) : undefined;
                  return (
                    <div key={key} className={'property-row' + (columnSort.dragging === key ? ' dragging' : '')} {...drag}
                      onPointerDown={drag ? (e) => { if ((e.target as HTMLElement).closest('.property-grip')) drag.onPointerDown(e); } : undefined}
                      data-column-drop={columnSort.showsAt(columnDropGroup, index, movableColumnIds) || undefined}>
                      {sortable ? <button type="button" className="property-grip" title="Drag to reorder or use Alt+↑ / Alt+↓" aria-label={`Reorder ${label}`}>⠿</button> : null}
                      <button type="button" className="property-choice" aria-pressed={visible(key)} aria-label={label} onClick={() => setProperty(key)}>
                        <span>{label}</span>
                        <span aria-hidden="true" className="property-eye">👁</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </details>
        ) : null}
      </div>
      {hasFilters && filtersOpen && filtersExtra ? <div className="fextra">{filtersExtra}</div> : null}
      {hasFilters && filtersOpen ? <FilterBar fields={hideCols ? c.f.filter((f) => !hideCols.includes(f.n)) : c.f} rows={base} flt={flt} setFlt={setFlt} nameF={nameF} stamps={stampFilters} shown={rows.length} done={!!c.done} total={moneyF ? <b className="ftotal">Total {moneyF.l.toLowerCase()}: {money(rows.reduce((a: number, r: any) => a + (+r[moneyF.n] || 0), 0))}</b> : null} /> : null}
      {otherSide ? (
        <p className="mu scopenote">
          Showing {scope === 'work' ? '💼 Work' : '👤 Personal'} only · {otherSide.toLocaleString('en-IN')} more in {scope === 'work' ? '👤 Personal' : '💼 Work'}{' '}
          <button type="button" className="fclear" onClick={() => setScope('all')}>🗂️ Show all</button>
        </p>
      ) : null}
      <SelBar n={pick.ids.length} total={visibleRows.length} noun={noun} onAll={pick.all} onClear={pick.clear} onDelete={removeMany} extra={bulk && pick.some ? bulk(rows.filter((r: any) => pick.has(r.id)), pick.clear) : null} />
      {/* gallery and list have no column headings, so their totals go in a line above */}
      {fieldTotals && view !== 'table' && rows.length ? (
        <div className="fbar">
          {totalTiles ? totalTiles(rows).map(([l, v]) => <div key={l} className="ftile"><small>{l}</small><b>{v}</b></div>) : c.f.filter((f) => fieldTotals[f.n]).map((f) => <div key={f.n} className="ftile"><small>{f === titleF ? 'Showing' : totalLabel(f.l)}</small><b>{fieldTotals[f.n](rows)}</b></div>)}
        </div>
      ) : null}
      {formOnly.current && listSnap.current ? listSnap.current : (listSnap.current = <>
      {shownOwn && (rows.length || shownOwn.showEmpty) ? (
        shownOwn.render(rows, { edit: startEdit, remove: (r) => setPendingDel(r), add: (d) => openAdd(d), picked: (r) => pick.has(r.id), toggle: (r) => pick.toggle(r.id) })
      ) : view === 'list' && rows.length ? (
        // one line per row: the name (struck through when done), then the other filled-in fields in small type
        <div className={'card lines' + (noInfo ? ' noinfo' : '') + (tapActs ? ' tapacts' : '')}>
          {withNow(paged.map((r: any, ri: number) => {
            const done = lineDone ? lineDone.get(r) : !!(c.done && r.done);
            return (
              <Fragment key={r.id}>{pinDiv(ri)}{dayDivider(ri)}<div className={'line' + (brk(ri) ? ' brk' : '') + (done ? ' done' : '') + (onOpen ? ' open' : '') + (pick.has(r.id) ? ' picked' : '') + dragCls(r) + (ind(r) ? ' child' : '') + (tapActs && actsOn === String(r.id) ? ' acts-on' : '')} style={ind(r) ? { paddingLeft: 16 + ind(r) * 30 } : undefined} {...dragProps(r)}
                onClick={onOpen || tapActs ? (e) => { if ((e.target as HTMLElement).closest('button, a, input, select, label, textarea')) return; if (tapActs) setActsOn((cur) => (cur === String(r.id) ? null : String(r.id))); onOpen?.(r); } : undefined}>
                {dayHandle(r) || handle}
                {doneTick?.missed ? <ThreeTick t={doneTick} r={r} name={nameOf(r)} /> : doneTick
                  ? <input type="checkbox" className="selck done-ck" aria-label={`Completed: ${nameOf(r) || ''}`} title="Mark completed" checked={doneTick.get(r)} onChange={(e) => doneTick.set(r, e.target.checked)} />
                  : <input type="checkbox" className="selck" aria-label="Select" disabled={isLinked(r)} checked={pick.has(r.id)} onChange={() => pick.toggle(r.id)} />}
                {visible('view:cover') && !photoF && picOf?.(r) ? <AttImg att={picOf(r)} alt="" className="line-pic" /> : null}
                {visible('view:cover') && photoF ? (coverPhoto(r) ? <AttImg att={coverPhoto(r)} alt="" className="line-pic" /> : photoF.bare || photoF.coverText ? null : photoF.avatar ? <Avatar r={r} className="line-pic" /> : <span className="line-pic" aria-hidden="true">{photoF.fallbackIc?.(list, r) || photoF.ic}</span>) : null}
                <div className="line-body">
                  {line ? <><span className="line-t">{line(r)}</span>{listFields.filter((f) => visible(f.n) && (checkItems(r[f.n]).length || (f.n === 'sub' && scheduleSubArchive(r).length))).map((f) => <span key={f.n} className="line-m line-chk" title={f.l}><Cell f={f} r={r} onSet={isLinked(r) ? undefined : (v) => flip(r, f, v)} /></span>)}</> : <><span className="line-t">{ind(r) ? <span className="subarrow" aria-hidden="true">↳ </span> : null}{titlePrefix?.(r)}{titleF?.mask ? <Cell f={titleF} r={r} /> : nameOf(r) || '—'}{titleSuffix?.(r)}{nameNote(r)}{parentField && rows.some((x: any) => String(x[parentField] ?? '') === String(r.id)) ? <span className="mu subcount"> · {rows.filter((x: any) => String(x[parentField] ?? '') === String(r.id)).length} sub</span> : null}</span>
                  {listFields
                    .map((f) => ({ f, over: listLineMeta?.(f, r) }))
                    .filter(({ f, over }) => visible(f.n) && over !== null && (over !== undefined || (!(f.t === 'checkbox' && !fieldVal(f, r)) && fieldVal(f, r) !== undefined && fieldVal(f, r) !== null && fieldVal(f, r) !== '' && !(Array.isArray(fieldVal(f, r)) && !fieldVal(f, r).length))))
                    .map(({ f, over }) => (
                      <span key={f.n} className={'line-m' + (f.para ? ' line-para' : '') + (c.keepInfo?.includes(f.n) ? ' line-keep' : '')} title={f.l}>{over !== undefined ? over : f.t === 'checkbox' ? `${f.ic} ${f.l.replace(/\?$/, '')}` : <>{f.ic} <Cell f={f} r={r} onSet={isLinked(r) ? undefined : (v) => flip(r, f, v)} /></>}</span>
                    ))}</>}
                  {listDetails?.(r)}
                  {!notesUnderName && visible('notes') && r.notes ? <RichText className="line-n" text={r.notes} /> : null}
                  {moreInfoF && visible('moreInfo') && r.moreInfo ? <div className="line-n line-moreinfo"><b>{moreInfoF.ic} {moreInfoF.l}:</b> <RichText text={r.moreInfo} /></div> : null}
                  {visible('view:photos') ? <PicStrip pics={r.pics} alt={String(nameOf(r) ?? '')} /> : null}
                </div>
                <span className="ract">
                  {subBtn(r)}{duplicable && !isLinked(r) ? <button className="x" title="Duplicate" onClick={() => setPendingDup(nowRow(r))}>⧉</button> : null}{editable && !isLinked(r) ? <button className="x" title="Edit" onClick={() => startEdit(r)}>✏️</button> : null}
                  {pinBtn(r)}{rowAct?.(r)}{readOnly || isLinked(r) ? null : <button className="x" title={delAs?.label || 'Delete'} aria-label={delAs?.label || 'Delete'} onClick={() => setPendingDel(r)}>✕</button>}
                </span>
              </div>{subRows?.(r) ? <div className="subrows" style={{ paddingLeft: 46 + ind(r) * 30 }}>{subRows(r)}</div> : null}</Fragment>
            );
          }), (m) => <div key={m.key} data-mark={m.key} className={'nowline' + (m.cls ? ' ' + m.cls : '')} role="separator"><span>{m.label}</span></div>)}
        </div>
      ) : view === 'gallery' && rows.length ? (
        <div className={'cgrid' + (pick.some ? ' selmode' : '') + (noInfo ? ' noinfo' : '')} data-k={k}>
          {paged.map((r: any, gi: number) => (
            <Fragment key={r.id}>{pinDiv(gi)}{dayDivider(gi)}<div
              className={'card ccard' + (r.done ? ' done' : '') + (onOpen ? ' open' : '') + (pick.has(r.id) ? ' picked' : '') + dragCls(r) + (ind(r) ? ' child' : '')}
              {...dragProps(r)}
              data-rid={String(r.id)}
              style={edit?.id === r.id ? { borderColor: 'var(--ac)' } : undefined}
              onClick={onOpen ? (e) => { if (!(e.target as HTMLElement).closest('button, a, input, select, label, textarea')) onOpen(r); } : undefined}
            >
              <input type="checkbox" className="selck csel" aria-label="Select" disabled={isLinked(r)} checked={pick.has(r.id)} onChange={() => pick.toggle(r.id)} />
              {cardHandle(r)}
              {ind(r) && parentField ? <small className="subof">↳ under {nameOf(list(k).find((x: any) => String(x.id) === String(r[parentField])) || {}) || '—'}</small> : null}
              {(card || autoCard)(r)}
              {visible('view:photos') ? <PicStrip pics={r.pics} alt={String(nameOf(r) ?? '')} /> : null}
              {subRows?.(r) ? <div className="subrows">{subRows(r)}</div> : null}
              <Stamps r={r} />
              <div className="cact">
                {subBtn(r)}{duplicable && !isLinked(r) ? <button className="x" title="Duplicate" onClick={() => setPendingDup(nowRow(r))}>⧉</button> : null}{editable && !isLinked(r) ? <button className="x" title="Edit" onClick={() => startEdit(r)}>✏️</button> : null}
                {pinBtn(r)}{rowAct?.(r)}{readOnly || isLinked(r) ? null : <button className="x" title={delAs?.label || 'Delete'} aria-label={delAs?.label || 'Delete'} onClick={() => setPendingDel(r)}>✕</button>}
              </div>
            </div></Fragment>
          ))}
        </div>
      ) : (
      <div className="card tw">
        {rows.length ? (
          <table data-resize-key={pk} className={freeze ? 'freeze' + (c.done || doneTick ? ' has-done' : '') : undefined}>
            <thead>
              <tr>
                <th className="selcol"><SelAll on={pick.allOn} some={pick.some} onChange={(v) => (v ? pick.all() : pick.clear())} /></th>
                {c.done || doneTick ? <th className="donecol" title={doneTick ? 'Completed' : undefined}>{doneTick ? '✓' : null}</th> : null}
                {tblF.map((f, fi) => (
                  <Fragment key={f.n}>
                    <th className={f === nameF ? 'tname' : undefined}>{f.l}{copyNames && fi === 0 ? <span className="th-count"> ({rows.length.toLocaleString('en-IN')})</span> : null}{copyNames && fi === 0 && rows.length ? <span className="th-copy"><CopyBtn text={rows.map((r: any) => String(nameOf(r) ?? '').trim()).filter(Boolean).join('\n')} label={`Copy all ${rows.length.toLocaleString('en-IN')} names, top to bottom`} /></span> : null}{fieldTotals?.[f.n] ? <div className="thtot">Total: {fieldTotals[f.n](rows)}</div> : null}</th>
                    {tblAfter(f.n).map(extraTh)}
                  </Fragment>
                ))}
                {tblAfter(undefined).map(extraTh)}
                {visible('view:timestamps') ? <th>Added / edited</th> : null}
                <th />
              </tr>
            </thead>
            <tbody>
              {withNow(paged.map((r: any, ri: number) => (
                <Fragment key={r.id}>{pinDiv(ri, true)}{dayDividerRow(ri)}<tr className={(brk(ri) ? 'brk ' : '') + (r.done ? 'done' : '') + (pick.has(r.id) ? ' picked' : '') + dragCls(r)} style={edit?.id === r.id ? { background: 'var(--acs)' } : undefined} {...dragProps(r)}>
                  <td className="selcol">{dayHandle(r) || handle}<input type="checkbox" className="selck" aria-label="Select" disabled={isLinked(r)} checked={pick.has(r.id)} onChange={() => pick.toggle(r.id)} /></td>
                  {doneTick?.missed ? <td className="donecol"><ThreeTick t={doneTick} r={r} name={nameOf(r)} /></td> : doneTick ? <td className="donecol"><input type="checkbox" className="done-ck" style={{ width: 'auto' }} aria-label={`Completed: ${nameOf(r) || ''}`} title="Mark completed" checked={doneTick.get(r)} onChange={(e) => doneTick.set(r, e.target.checked)} /></td> : null}
                  {!doneTick && c.done ? (
                    <td className="donecol">
                      <input
                        type="checkbox"
                        style={{ width: 'auto' }}
                        checked={!!r.done}
                        onChange={(e) => patch(k, r.id, { done: e.target.checked, ...(beforeToggle?.(r, e.target.checked) || {}) })}
                      />
                    </td>
                  ) : null}
                  {tblF.map((f, fi) => {
                    const current = nowRow(r);
                    const editableCell = editable && !isLinked(r) && !f.hide && !f.addOnly && !f.derive && !formHide?.includes(f.n)
                      && !isHiddenBy(f, ([name, options]) => {
                        const values = ([] as any[]).concat(current[name] ?? '').map((value) => value === true ? 'on' : value === false ? '' : String(value));
                        return options.includes('*') ? values.some(Boolean) : values.some((value) => valIn(options, value));
                      })
                      && !c.f.some((source) => source.pull?.lock.includes(f.n) && current[source.n]);
                    const active = !!cellEdit && cellEdit.row.id === r.id && cellEdit.field === f.n;
                    const startCell = () => {
                      if (saving.current) return;
                      clearTimeout(tableOpenTimer.current);
                      setErr('');
                      setCellEdit({ row: prepEdit ? prepEdit(current) : current, field: f.n });
                    };
                    return (
                    // the name column has room to wrap (and the sub-item arrow beside it); long text wraps; short values stay on one line
                    <td key={f.n} data-cell-editable={editableCell || undefined}
                      title={editableCell && !active ? `Double-click to edit ${f.l}` : undefined}
                      tabIndex={editableCell && !active ? 0 : undefined}
                      onDoubleClick={editableCell && !active ? (e) => { if (!(e.target as HTMLElement).closest('button, a, input, select, label, textarea')) startCell(); } : undefined}
                      onKeyDown={editableCell && !active ? (e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === 'F2')) { e.preventDefault(); startCell(); } } : undefined}
                      onClick={!active && fi === 0 && onOpen && openInTable ? (e) => {
                        if ((e.target as HTMLElement).closest('button, a, input, select, label, textarea')) return;
                        if (!editableCell) { onOpen(r); return; }
                        clearTimeout(tableOpenTimer.current);
                        tableOpenTimer.current = setTimeout(() => onOpen(r), 250);
                      } : undefined} className={f === nameF ? (onOpen && openInTable ? 'tname topen' : 'tname') : f.para ? 'twrap tnotes tpara' : f.n === 'notes' ? 'twrap tnotes' : f.wide || f.t === 'tags' || f.t === 'chips' || f.t === 'multi' || f.t === 'links' ? 'twrap' : undefined} style={fi === 0 && ind(r) ? { paddingLeft: 10 + ind(r) * 24 } : undefined}>
                      {active && editableCell ? form(cellEdit.row, f.n) : <>
                      <span className={f === nameF ? 'tname-in' : undefined}>
                        {fi === 0 && ind(r) ? <span className="subarrow" aria-hidden="true">↳</span> : null}
                        {visible('view:cover') && photoInTitle && f === titleF && photoF ? (
                          // the photo sits to the left of the name instead of in its own column
                          <span className="withpic">{coverPhoto(r) ? <AttImg att={coverPhoto(r)} alt="" className="logo tpic" /> : photoF.bare || photoF.coverText ? null : photoF.avatar ? <Avatar r={r} className="logo-ic tpic" /> : <span className="logo-ic tpic">{photoF.fallbackIc?.(list, r) || photoF.ic}</span>}<Cell f={f} r={r} /></span>
                        ) : visible('view:cover') && f === titleF && !photoF && picOf?.(r) ? (
                          <span className="withpic"><AttImg att={picOf(r)} alt="" className="logo tpic" /><Cell f={f} r={r} /></span>
                        ) : isUnassigned(f, r) ? <span className="unasg">{UNASSIGNED}</span> : <>{f === titleF ? titlePrefix?.(r) : null}<Cell f={f} r={r} onSet={isLinked(r) ? undefined : (v) => flip(r, f, v)} /></>}
                        {bankContactField && f.n === 'bank' && r.bank === OTHER_EXPENSE_BANK && r.pay !== 'Cash' ? (
                          <> · {bankContactField.ic} {bankContactField.l} <Cell f={bankContactField} r={r} /></>
                        ) : null}
                        {f === titleF ? titleSuffix?.(r) : null}
                        {f === titleF && visible('view:photos') ? <PicStrip pics={r.pics} alt={String(nameOf(r) ?? '')} /> : null}
                        {fi === 0 && editable && !isLinked(r) && editInName ? <button type="button" className="x name-edit" title="Edit" aria-label={`Edit ${nameOf(r) || ''}`} onClick={() => startEdit(r)}>✏️</button> : null}
                        {fi === 0 && onOpen && openInTable ? <button type="button" className="x name-edit name-open" title={openInTable} aria-label={`${openInTable}: ${nameOf(r) || ''}`} onClick={() => onOpen(r)}>📄</button> : null}
                      </span>
                      {f === titleF ? nameNote(r) : null}
                      </>}
                    </td>
                    );
                  }).flatMap((td) => {
                    // extra columns placed right after a field (e.g. Duration after End time)
                    const n = String(td.key);
                    return [td, ...tblAfter(n).map((x) => <td key={'x-' + x.l}>{x.cell(r) ?? '—'}</td>)];
                  })}
                  {tblAfter(undefined).map((x) => <td key={x.l}>{x.cell(r) ?? '—'}</td>)}
                  {visible('view:timestamps') ? <td className="mu tstamp">{createdIso(r) ? fmtStamp(createdIso(r)) : '—'}{r.edited ? <><br /><span title="Last edited">✏️ {fmtStamp(r.edited)}</span></> : null}</td> : null}
                  <td className="ract" style={{ whiteSpace: 'nowrap' }}>
                    {subBtn(r)}{duplicable && !isLinked(r) ? <button className="x" title="Duplicate" onClick={() => setPendingDup(nowRow(r))}>⧉</button> : null}{editable && !isLinked(r) && !editInName ? <button className="x" title="Edit" onClick={() => startEdit(r)}>✏️</button> : null}
                    {pinBtn(r)}{rowAct?.(r)}{readOnly || isLinked(r) ? null : <button className="x" title={delAs?.label || 'Delete'} aria-label={delAs?.label || 'Delete'} onClick={() => setPendingDel(r)}>✕</button>}
                  </td>
                </tr>{subRows?.(r) ? <tr className="subrows"><td colSpan={99} style={{ paddingLeft: 46 + ind(r) * 30 }}>{subRows(r)}</td></tr> : null}</Fragment>
              )), (m) => <tr key={m.key} data-mark={m.key} className={'nowrow' + (m.cls ? ' ' + m.cls : '')}><td colSpan={99}><span>{m.label}</span></td></tr>)}
            </tbody>
          </table>
        ) : (
          <Empty>{base.length ? 'No matches for these filters.' : empty}</Empty>
        )}
      </div>
      )}
      {!shownOwn && paged.length < visibleRows.length ? (
        <p className="mu" style={{ textAlign: 'center' }}>Showing {paged.length.toLocaleString('en-IN')} of {visibleRows.length.toLocaleString('en-IN')}. <button type="button" className="fclear" onClick={() => setDrawn((n) => n + pageSize)}>Show more</button></p>
      ) : null}
      </>)}
      {edit ? (
        <div className="modal-bg" onClick={requestClose}>
          <div className="modal wide" role="dialog" aria-modal="true" aria-labelledby="edit-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="edit-title">✏️ Edit {quoted(edit)}</h3>
            {!showSaveErrors && err ? <p role="alert" style={{ color: 'var(--rd)' }}>{err}</p> : null}
            {note}
            {form(edit)}
          </div>
        </div>
      ) : null}
      {adding ? (
        <div className="modal-bg" onClick={requestClose}>
          <div className="modal wide" role="dialog" aria-modal="true" aria-labelledby="add-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="add-title">＋ {appLang() === 'en' ? addLabel || `Add ${noun}` : t('Add')}</h3>
            {!showSaveErrors && err ? <p role="alert" style={{ color: 'var(--rd)' }}>{err}</p> : null}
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
            <p>Are you sure you want to delete {quoted(pendingDel)}? You can restore it from Deleted items.</p>
            <div className="modal-act">
              <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} autoFocus onClick={() => setPendingDel(null)}>{t('Cancel')}</button>
              <button className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={() => { remove(pendingDel); setPendingDel(null); }}>Delete</button>
            </div>
          </div>
        </div>
      ) : null}
      {uploading ? <UploadOverlay /> : null}
    </LockTicksCtx.Provider></ListCtx.Provider>
  );
}

export const Hint = ({ children }: { children: ReactNode }) => <p className="mu hint" style={{ marginTop: 0 }}>{children}</p>;
