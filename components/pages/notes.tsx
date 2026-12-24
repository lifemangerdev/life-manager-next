'use client';
import { useScope } from '@/lib/scope';
import { type DragEvent, FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { linkHtml } from '@/lib/links';
import { attDB, useStore } from '@/lib/store';
import { VoiceClip, VoicePlayer, VoiceRecorder } from '../VoiceNotes';
import { SheetEditor, SheetPreview } from '../SheetEditor';
import { blankSheet, cellName, evaluate, showValue, toCSV } from '@/lib/sheet';
import { AddPopup, CopyBtn, Empty, FullView, SelAll, SelBar, Tabbed, useFullEditor, useSelection } from '../ui';
import { BIZ_F, bizIds, Field, inBiz, jobLabel } from '@/lib/config';
import { createdIso, fmtStamp, RefMany, Stamps, useDropdown } from '../Crud';
import { takeFindInList } from '../Crud';
import { cleanHtml, makeChecklist, runTool, tabIndent, tickChecklistAt, toggleChecklistItem, TOOLBAR } from './planner';
import { InlineTableCell } from '../crud/InlineTableCell';
import { NoteShareButton } from '../NoteShare';
import { NoteDownload } from '../NoteDownload';
import { type NoteExport } from '@/lib/noteExport';
import { printRich } from '@/lib/print';
import { NOTE_FONTS, noteFont, noteFontFamily, type NoteFont } from '@/lib/noteFonts';

const plain = (html: string) => {
  const t = document.createElement('template');
  t.innerHTML = html || '';
  return (t.content.textContent || '').replace(/\s+/g, ' ').trim();
};
// a deleted note's recordings go with it
const BLOCKS = ['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'UL', 'OL', 'LI'];
/** A note as plain text to paste anywhere: its title, then its words with their lines kept and • for list items. */
/** 🏢 Which job or business a note is for: 🗂️ all of them, a business, or a job */
const NOTE_BIZ_F: Field = { ...BIZ_F, l: 'Which job or business', many: true, search: true, opt: true, ph: 'Search your businesses and jobs',
  refExtra: (l) => [['*', '🗂️ All businesses & jobs'], ...l('wk').map((j: any) => [`wk:${j.id}`, jobLabel(j)] as [string, string])] };

export function noteText(n: any) {
  // 📊 a sheet: its cells' values, as CSV (copy, search)
  if (n?.kind === 'sheet') return [String(n?.title || '').trim(), toCSV(n.sheet || blankSheet())].filter(Boolean).join('\n\n');
  const t = document.createElement('template');
  t.innerHTML = n?.html || '';
  let out = '';
  const walk = (node: Node) => node.childNodes.forEach((c) => {
    if (c.nodeType === 3) { out += (c.textContent || '').replace(/\s+/g, ' '); return; }
    if (c.nodeType !== 1) return;
    const tag = (c as HTMLElement).tagName;
    if (tag === 'BR') { out += '\n'; return; }
    const block = BLOCKS.includes(tag);
    if (block && out && !out.endsWith('\n')) out += '\n';
    if (tag === 'LI') out += '• ';
    walk(c);
    if (block && !out.endsWith('\n')) out += '\n';
  });
  walk(t.content);
  const body = out.split('\n').map((l) => l.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return [String(n?.title || '').trim(), body].filter(Boolean).join('\n\n');
}
const tagsOf = (v: string) => [...new Set(v.split(',').map((x) => x.trim().replace(/^#/, '')).filter(Boolean))];
type NotePageLayout = 'a4' | 'free';
const noteLayout = (value: unknown): NotePageLayout => value === 'a4' ? 'a4' : 'free';

function PageLayout({ value, onChange }: { value: NotePageLayout; onChange: (layout: NotePageLayout) => void }) {
  return <label className="note-layout-picker">Page layout <select name="pageLayout" value={value} onChange={(event) => onChange(noteLayout(event.target.value))}>
    <option value="a4">A4 size</option>
    <option value="free">Free size</option>
  </select></label>;
}

function FontPicker({ value, onChange }: { value: NoteFont; onChange: (font: NoteFont) => void }) {
  return <label className="note-layout-picker">Font <select name="font" value={value} onChange={(event) => onChange(noteFont(event.target.value))}>
    {NOTE_FONTS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
  </select></label>;
}

// '*' All, 'life', 'work', or one business / job's tab: "b:<business id>" or "b:wk:<job id>"
type Which = '*' | 'life' | 'work' | `b:${string}`;
const isWork = (w: Which) => w === 'work' || w.startsWith('b:');
const tabBiz = (w: Which) => (w.startsWith('b:') ? w.slice(2) : '');
// 👤 Personal: Personal and Both (and notes from before this was asked); 💼 Work: Work and Both; 🏢 a business / job: its notes
const inTab = (n: any, which: Which) => which === '*' || (isWork(which) ? ['Work', 'Both'].includes(n.share) && (!tabBiz(which) || inBiz(n, tabBiz(which))) : n.share !== 'Work');

function NoteFolderInput({ folders, initial, name = 'folder', autoFocus }: { folders: string[]; initial: string; name?: string; autoFocus?: boolean }) {
  const [value, setValue] = useState(initial);
  const [query, setQuery] = useState('');
  const dropdown = useDropdown(folders.map((v) => ({ v })), query, setValue, undefined, '', false, undefined, false, true);
  return (
    <div className="sug">
      <input {...dropdown.inputProps} name={name} value={value} aria-label="Folder"
        placeholder="Search or type a folder" autoComplete="off" autoFocus={autoFocus}
        onClick={() => { setQuery(''); dropdown.setHi(0); dropdown.inputProps.onClick(); }}
        onFocus={() => { setQuery(''); dropdown.setHi(0); dropdown.inputProps.onFocus(); }}
        onChange={(e) => { setValue(e.target.value); setQuery(e.target.value); dropdown.inputProps.onFocus(); dropdown.setHi(0); }}
        onKeyDown={(e) => dropdown.onKey(e)} />
      {dropdown.menu}
    </div>
  );
}

/** Add / edit form: related to (personal / work / both, and which businesses), title, folder, tags, pin and a rich-text body. */
function NoteForm({ note, folders, onDone, which = '*', defaultTag = '', defFolder = '', courseId }: { note?: any; folders: string[]; onDone: () => void; which?: Which; defaultTag?: string; defFolder?: string; courseId?: string }) {
  const { add, patch, list } = useStore();
  const [share, setShare] = useState<string>(note?.share || (isWork(which) ? 'Work' : 'Personal'));
  const [pageLayout, setPageLayout] = useState<NotePageLayout>(() => noteLayout(note?.pageLayout));
  const [font, setFont] = useState<NoteFont>(() => noteFont(note?.font));
  const ed = useRef<HTMLDivElement | null>(null);
  const [err, setErr] = useState('');
  // 💾 Save keeps the note open (a new note becomes that note, so saving again updates it); Save & exit closes it
  const [id, setId] = useState<number | null>(note?.id ?? null);
  const [saved, setSaved] = useState('');
  const createdAt = note ? createdIso(note) : '';
  const [updatedAt, setUpdatedAt] = useState<string>(note?.edited || createdAt);
  const [clips, setClips] = useState<VoiceClip[]>(note?.voice || []);
  const [saving, setSaving] = useState(false);
  const [color, setColor] = useState<string>(note?.color || '');
  const savedColor = useRef(color);
  const previewColor = NOTE_COLORS.some(([key]) => key && key === color) ? `var(--nc-${color})` : undefined;
  const edRef = (el: HTMLDivElement | null) => {
    ed.current = el;
    if (el && !el.dataset.init) { el.dataset.init = '1'; el.innerHTML = note?.html ? cleanHtml(note.html) : ''; }
  };
  const run = (cmd: string, arg?: string) => {
    runTool(cmd, arg);
  };
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const stay = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === 'stay';
    const fd = new FormData(e.currentTarget);
    const title = String(fd.get('title') || '').trim();
    const html = ed.current ? cleanHtml(ed.current.innerHTML) : '';
    if (!title && !plain(html) && !clips.length) return setErr('Give the note a title, write something, or record a voice note.');
    const work = share === 'Work' || share === 'Both';
    // new recordings are stored first, so a note never points to one that didn't save; removed ones go afterwards
    setSaving(true);
    let voice: VoiceClip[];
    try {
      voice = await Promise.all(clips.map(async ({ data, ...c }) => { if (data) await attDB.put({ id: c.id, name: c.name, type: c.type, data }); return c; }));
    } catch { setSaving(false); return setErr('Couldn’t save the voice note. Check your connection and try again.'); }
    setSaving(false);
    setClips(voice);
    const gone = ((note?.voice || []) as VoiceClip[]).filter((c) => !voice.some((x) => x.id === c.id));
    gone.forEach((c) => attDB.remove(c.id).catch(() => {}));
    const v = { ...(color !== savedColor.current ? { color } : {}), voice, share, biz: work ? fd.getAll('biz').map(String) : [], title, folder: String(fd.get('folder') || '').trim(), tags: tagsOf(String(fd.get('tags') || '')), pin: !!fd.get('pin'), html, pageLayout, font };
    const now = new Date().toISOString();
    if (id != null) {
      patch('note', id, { ...v, edited: now });
      setUpdatedAt(now);
    } else {
      const nid = Date.now();
      add('note', { id: nid, ...v, ...(courseId ? { courseId } : {}), created: now });
      setId(nid);
    }
    savedColor.current = color;
    setErr('');
    if (!stay) { onDone(); return; }
    setSaved(`Saved ✓ ${new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`);
  };
  const actions = (
    <div className={`modal-act${note ? ' note-edit-actions' : ''}`} style={{ gridColumn: '1 / -1' }}>
      {saved ? <span className="mu" role="status" style={{ fontSize: 12, marginRight: 'auto' }}>{saved}</span> : null}
      {note ? <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={onDone}>{saved ? 'Close' : 'Cancel'}</button> : null}
      <button type="submit" className="btn" name="act" value="stay" disabled={saving} style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--ac)' }}>💾 Save</button>
      <button type="submit" className="btn" name="act" value="exit" disabled={saving}>{saving ? 'Saving…' : 'Save & exit'}</button>
    </div>
  );
  return (
    <form className="note-form" onSubmit={save}>
      {note ? actions : null}
      {note ? <div className="mu" role="group" aria-label="Note timestamps"
        style={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: '4px 16px', fontSize: 12 }}>
        <span>Created {createdAt ? <time dateTime={createdAt}>{fmtStamp(createdAt)}</time> : '—'}</span>
        <span>Last updated {updatedAt ? <time dateTime={updatedAt}>{fmtStamp(updatedAt)}</time> : '—'}</span>
      </div> : null}
      <label>
        👥 Related to
        <select name="share" value={share} onChange={(e) => setShare(e.target.value)}>
          {['Personal', 'Work', 'Both'].map((o) => <option key={o}>{o}</option>)}
        </select>
      </label>
      {(share === 'Work' || share === 'Both') && (list('biz').length || list('wk').length) ? (
        <div style={{ fontSize: 12, color: 'var(--mu)' }}>
          🏢 Which job or business (optional)
          {/* 🔎 a dropdown to search and pick (several), like the other forms */}
          <RefMany f={NOTE_BIZ_F} initial={note ? bizIds(note).map(String) : tabBiz(which) ? [String(tabBiz(which))] : []} />
        </div>
      ) : null}
      <label style={{ flexBasis: '100%', gridColumn: '1 / -1' }}>📝 Title<input name="title" defaultValue={note?.title || ''} placeholder="Note title" autoFocus={!note} /></label>
      <label>
        📁 Folder
        <NoteFolderInput folders={folders} initial={note ? note.folder || '' : defFolder} />
      </label>
      <label>🔖 Tags<input name="tags" defaultValue={note ? (note.tags || []).join(', ') : defaultTag} placeholder="e.g. recipe, travel" autoComplete="off" /></label>
      <PageLayout value={pageLayout} onChange={setPageLayout} />
      <FontPicker value={font} onChange={setFont} />
      <label className="fcheck"><input type="checkbox" name="pin" defaultChecked={!!note?.pin} /><span>📌 Pin to top</span></label>
      <div style={{ flexBasis: '100%', gridColumn: '1 / -1', fontSize: 12, color: 'var(--mu)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>🗒️ Note</span>
          <NoteColor color={color} onPick={setColor} />
        </div>
        <div className="tb">
          {TOOLBAR.map(([cmd, label, title, arg]) => (
            <button key={title} type="button" className="tbb" data-tip={title} aria-label={title} onMouseDown={(e) => { e.preventDefault(); run(cmd, arg); }}>{label}</button>
          ))}
        </div>
        <div className={`ed rt note-layout-${pageLayout}`} style={{ backgroundColor: previewColor || '#ffffff', ...(previewColor ? {} : { color: '#1a1a1a' }), fontFamily: noteFontFamily(font) }} ref={edRef} contentEditable suppressContentEditableWarning data-ph="Write your note…" onKeyDown={(e) => { tabIndent(e); }} />
      </div>
      <div className="voice-list" style={{ flexBasis: '100%', gridColumn: '1 / -1' }}>
        <VoiceRecorder onDone={(c) => setClips((x) => [...x, c])} />
        {clips.map((c) => <VoicePlayer key={c.id} clip={c} onRemove={() => setClips((x) => x.filter((y) => y.id !== c.id))} />)}
      </div>
      {err ? <p style={{ color: 'var(--rd)', margin: 0, flexBasis: '100%', gridColumn: '1 / -1' }}>{err}</p> : null}
      {note ? null : actions}
    </form>
  );
}

/** Notes in tabs: 🗂️ All, 👤 Personal, 💼 Work. */
/** 🎨 A note's background colours (soft, each with its own dark-mode shade): stored as the note's `color`. */
export const NOTE_COLORS: [string, string][] = [['', 'Default'], ['red', 'Red'], ['orange', 'Orange'], ['yellow', 'Yellow'], ['green', 'Green'], ['teal', 'Teal'], ['blue', 'Blue'], ['purple', 'Purple'], ['pink', 'Pink'], ['brown', 'Brown'], ['grey', 'Grey']];
const noteBg = (n: any) => (NOTE_COLORS.some(([k]) => k && k === n?.color) ? ` nc-${n.color}` : '');
const FOLDER_COLORS = NOTE_COLORS.map(([k]) => k).filter(Boolean) as string[];
const folderColor = (name: string) => FOLDER_COLORS[Math.abs([...String(name)].reduce((a, c) => ((a * 31) + c.charCodeAt(0)) | 0, 0)) % FOLDER_COLORS.length] || 'blue';

/** 🎨 The colour button on a note: a row of swatches to pick its background. */
function NoteColor({ color = '', onPick }: { color?: string; onPick: (color: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="nc-wrap" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      <button type="button" className="x" title="Background colour" aria-label="Background colour" aria-expanded={open} onClick={() => setOpen(!open)}>🎨</button>
      {open ? (
        <span className="nc-pop" role="group" aria-label="Pick a background colour">
          {NOTE_COLORS.map(([k, l]) => (
            <button key={k || 'none'} type="button" className={'nc-sw' + (k ? ` nc-${k}` : ' nc-none') + (color === k ? ' on' : '')} title={l} aria-label={l} aria-pressed={color === k}
              onClick={() => { onPick(k); setOpen(false); }}>{color === k ? '✓' : ''}</button>
          ))}
        </span>
      ) : null}
    </span>
  );
}

export function Notes() {
  // 🔗 shared-notes access: show only the shared business/job notes (no personal tab)
  const { S, list } = useStore();
  const share = (S as any)?.noteShare;
  if (share?.biz) return <NoteList key={`b:${share.biz}`} which={`b:${String(share.biz)}`} />;

  // 🏢 each business and current job its own tab, after 💼 Work (in 💼 Work mode: All work → each of them)
  const t = new Date().toISOString().slice(0, 10);
  const works: [string, string][] = [
    ...list('biz').filter((b: any) => !['Closed', 'Sold'].includes(b.status) && !b.noTab).map((b: any) => [String(b.id), `🏢 ${b.name || 'Business'}`] as [string, string]),
    ...list('wk').filter((j: any) => !j.end || j.end >= t).map((j: any) => [`wk:${j.id}`, `🏢 ${jobLabel(j).replace(/^💼 /, '')}`] as [string, string]),
  ];
  return <Tabbed label="👤 Personal" before={[['🗂️ All', <NoteList key="all" which="*" />]]} main={<NoteList key="life" which="life" />} more={[['💼 Work', <NoteList key="work" which="work" />], ...works.map(([k, l]) => [l, <NoteList key={`b:${k}`} which={`b:${k}`} />] as [string, ReactNode])]} />;
}

export function MarketingNotes({ owner = '' }: { owner?: string }) {
  return <NoteList which={owner ? `b:${owner}` : 'work'} tagged="marketing" />;
}

export function CourseNotes({ courseId }: { courseId: string }) {
  return <NoteList which="*" courseId={courseId} />;
}

/** Free-form notes: pinned first, then most recently changed; search, folder and tag filters. */
function NoteList({ which: tabWhich, tagged, courseId }: { which: Which; tagged?: string; courseId?: string }) {
  // 🗂️ All follows the switch at the top: in 💼 Work mode no personal notes, in 👤 Personal no work ones
  const appScope = useScope();
  const which: Which = tabWhich === '*' && appScope !== 'all' ? appScope : tabWhich;
  const { S, setKey, list, del, patch, add, readOnly } = useStore();
  const [q, setQ] = useState('');
  const [newFolder, setNewFolder] = useState<string | null>(null);
  const [folder, setFolder] = useState<string | null>('');
  const draggedNote = useRef<number | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const folderFiltered = folder !== '';
  const [tag, setTag] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [pendingDel, setPendingDel] = useState<any>(null);
  const [viewId, setViewId] = useState<number | null>(null);
  useEffect(() => {
    if (courseId) return;
    const take = () => { const target = takeFindInList('note'); if (target?.id != null) { setQ(''); setFolder(''); setTag(''); setViewId(target.id); } };
    take(); window.addEventListener('lm-find', take); return () => window.removeEventListener('lm-find', take);
  }, [tagged, courseId]);
  const [full, fullBtn] = useFullEditor(!!courseId);
  // ✏️ Edit from a note open full page keeps the whole screen, and comes back to the note after
  const [editFull, setEditFull] = useState<number | null>(null);
  const doneEditing = () => { const back = editFull; setEditing(null); setEditFull(null); if (back !== null) setViewId(back); };
  // cards or a table, remembered in this browser
  const [mode, setModeState] = useState<'gallery' | 'table'>('gallery');
  useEffect(() => { try { if (localStorage.getItem('lifemgr-notes-view') === 'table') setModeState('table'); } catch {} }, []);
  const setMode = (v: 'gallery' | 'table') => { setModeState(v); try { localStorage.setItem('lifemgr-notes-view', v); } catch {} };
  const all = list('note').filter((n: any) => courseId ? String(n.courseId ?? '') === courseId : tagged
    ? (!tabBiz(which) || inTab(n, which)) && (n.tags || []).some((tag: string) => tag.trim().replace(/^#/, '').toLowerCase() === tagged)
    : inTab(n, which));
  // 📁 folders: the ones your notes are in, and the ones you made (＋ New folder) before putting a note in them
  const madeFolders: string[] = Array.isArray(S.prof?.noteFolders) ? S.prof.noteFolders : [];
  const folderName = (n: any) => String(n.folder ?? '').trim();
  const folders = [...new Set([...all.map(folderName), ...madeFolders].filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const inFolder = (f: string) => all.filter((n: any) => folderName(n) === f).length;
  const endNoteDrag = () => { draggedNote.current = null; setDropTarget(null); };
  const noteDrag = (id: number) => readOnly ? {} : {
    draggable: true,
    onDragStart: (e: DragEvent<HTMLElement>) => {
      if (e.target !== e.currentTarget) return;
      draggedNote.current = id;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('application/x-life-manager-note', String(id));
    },
    onDragEnd: endNoteDrag,
  };
  const folderDrop = (name: string) => ({
    'data-drop-target': dropTarget === name ? 'true' : undefined,
    onDragOver: (e: DragEvent<HTMLButtonElement>) => {
      if (readOnly || draggedNote.current === null) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setDropTarget(name);
    },
    onDragLeave: (e: DragEvent<HTMLButtonElement>) => {
      if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return;
      setDropTarget((target) => target === name ? null : target);
    },
    onDrop: (e: DragEvent<HTMLButtonElement>) => {
      if (readOnly || draggedNote.current === null) return;
      e.preventDefault();
      const note = all.find((n: any) => n.id === draggedNote.current);
      endNoteDrag();
      if (note && folderName(note) !== name) patch('note', note.id, { folder: name, edited: new Date().toISOString() });
    },
  });
  const makeFolder = () => {
    const name = String(newFolder || '').trim();
    const exists = folders.some((f) => f.toLowerCase() === name.toLowerCase());
    if (!name) { setNewFolder(null); return; }
    if (exists) { setFolder(folders.find((f) => f.toLowerCase() === name.toLowerCase()) || name); setNewFolder(null); return; }
    setKey('prof', { ...(S.prof || {}), noteFolders: [...madeFolders, name] });
    setFolder(name);
    setNewFolder(null);
  };
  const dropFolder = (f: string) => { setKey('prof', { ...(S.prof || {}), noteFolders: madeFolders.filter((x) => x !== f) }); setFolder(''); };
  const tags = [...new Set(all.flatMap((n: any) => n.tags || []))].sort() as string[];
  const at = (n: any) => n.edited || n.created || '';
  const bizName = (n: any) => bizIds(n).map((id) => (id === '*' ? 'All businesses & jobs' : id.startsWith('wk:') ? jobLabel(list('wk').find((j: any) => `wk:${j.id}` === id) || {}).replace('💼 ', '') : list('biz').find((b: any) => String(b.id) === id)?.name)).filter(Boolean).join(', ');
  // 👤 Personal, 💼 Work or both, and which job or business
  // the side is left off where it goes without saying: 💼 Work in the Work tab (or Work mode), 👤 Personal in Personal
  const here = which === '*' ? appScope : isWork(which) ? 'work' : which;
  const whose = (n: any) => {
    const sideKey = n.share === 'Both' ? 'both' : n.share === 'Work' ? 'work' : 'life';
    const side = sideKey === 'both' ? '👥 Both' : sideKey === 'work' ? '💼 Work' : '👤 Personal';
    return <>{sideKey === here ? null : <span className="tag">{side}</span>}{bizName(n) ? <span className="tag">🏢 {bizName(n)}</span> : null}</>;
  };
  const sheetHtml = (n: any) => {
    const sh = n.sheet || blankSheet(), v = evaluate(sh), esc = (x: any) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
    return `<table>${Array.from({ length: sh.rows }, (_, r) => `<tr>${Array.from({ length: sh.cols }, (_, c) => `<td${(() => { const f = (sh.fmt || {})[cellName(r, c)]; return f ? ` style="${f.bg ? `background:${esc(f.bg)};` : ''}${f.fg ? `color:${esc(f.fg)};` : ''}${f.b ? 'font-weight:700;' : ''}${f.align && /^(left|center|right)$/.test(f.align) ? `text-align:${f.align};` : ''}"` : ''; })()}>${esc(showValue(v[cellName(r, c)] ?? ''))}</td>`).join('')}</tr>`).join('')}</table>`;
  };
  // the note as a clean document, shared by 🖨️ Print and ⬇️ Download
  const exportInfo = (n: any): NoteExport => ({
    title: n.title || 'Untitled',
    subtitle: [n.folder ? `📁 ${n.folder}` : '', ...(n.tags || []).map((t: string) => '#' + t), n.edited ? `Edited ${fmtStamp(n.edited)}` : createdIso(n) ? `Created ${fmtStamp(createdIso(n))}` : ''].filter(Boolean).join(' · '),
    html: n.kind === 'sheet' ? sheetHtml(n) : cleanHtml(n.html || ''),
    font: n.kind === 'sheet' ? undefined : noteFont(n.font),
    a4: noteLayout(n.pageLayout) === 'a4',
  });
  const print = (n: any) => {
    const d = exportInfo(n);
    printRich(d.title, d.subtitle, d.html, { pageSize: d.a4 ? 'a4' : undefined, font: d.font });
  };
  const rows = all
    .filter((n: any) => !folderFiltered || folderName(n) === (folder ?? ''))
    .filter((n: any) => !tag || (n.tags || []).includes(tag))
    .filter((n: any) => !q.trim() || `${n.title} ${n.kind === 'sheet' ? Object.values(n.sheet?.cells || {}).join(' ') : plain(n.html)} ${(n.tags || []).join(' ')} ${n.folder || ''}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a: any, b: any) => Number(!!b.pin) - Number(!!a.pin) || at(b).localeCompare(at(a)));
  const [limit, setLimit] = useState(60);
  useEffect(() => setLimit(60), [q, folder, tag, which]);
  const shown = rows.slice(0, limit);
  const active = !!(q || folderFiltered || tag);
  // full page view steps through the notes as they're listed (filters included)
  const vi = rows.findIndex((n: any) => n.id === viewId), view = vi >= 0 ? rows[vi] : null;
  const pick = useSelection(rows.map((n: any) => n.id));
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  // ☑ a checklist item ticked straight on a card or the full page (no need to open the editor)
  const tick = (n: any) => (e: React.MouseEvent) => {
    const hit = tickChecklistAt(e);
    if (!hit) return false;
    e.stopPropagation();
    patch('note', n.id, { html: toggleChecklistItem(n.html || '', hit.index), edited: new Date().toISOString() });
    return true;
  };
  // 🖱️ one click opens a note to read, a double-click opens it to edit (the single click waits a moment to tell them apart)
  const clickTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(clickTimer.current), []);
  const editOrOpenSheet = (n: any) => {
    if (n.kind === 'sheet') setViewId(n.id);
    else { setViewId(null); setEditing(n); }
  };
  const openOrEdit = (n: any) => ({
    onClick: (e: React.MouseEvent) => { if (tick(n)(e)) return; clearTimeout(clickTimer.current); clickTimer.current = setTimeout(() => setViewId(n.id), 230); },
    onDoubleClick: (e: React.MouseEvent) => { e.stopPropagation(); clearTimeout(clickTimer.current); editOrOpenSheet(n); },
  });

  const startCell = () => { clearTimeout(clickTimer.current); setViewId(null); };
  const saveCell = (id: number, field: 'title' | 'folder' | 'tags' | 'html', form: HTMLFormElement) => {
    const note = list('note').find((row: any) => row.id === id);
    if (!note) return 'This note was deleted.';
    const value = field === 'html' ? cleanHtml(form.querySelector('[contenteditable]')?.innerHTML || '')
      : String(new FormData(form).get('value') || '').trim();
    if ((field === 'title' || field === 'html') && !(field === 'title' ? value : note.title)
      && !plain(field === 'html' ? value : note.html) && !note.voice?.length && note.kind !== 'sheet') {
      return 'Give the note a title or write something.';
    }
    patch('note', id, { [field]: field === 'tags' ? tagsOf(value) : value, edited: new Date().toISOString() });
  };

  const biz = tabBiz(which);
  const bizNameLabel = biz ? (biz.startsWith('wk:') ? jobLabel(list('wk').find((j: any) => `wk:${j.id}` === biz) || {}).replace(/^💼 /, '') : (list('biz').find((b: any) => String(b.id) === biz)?.name || 'Business')) : '';
  const isSharedAccess = !!(S as any)?.noteShare;
  return (
    <>
      <div className="note-head">
        <div>
          <h2 className="note-head-title">{biz ? `📝 ${bizNameLabel} notes` : '📝 Notes'}</h2>
          <p className="note-head-sub mu">{all.length} note{all.length === 1 ? '' : 's'}{folderFiltered ? ` in ${folder || 'Unassigned'}` : ''}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <AddPopup label="+ New note" expandable initiallyFull={!!courseId}>{(done) => <NoteForm folders={folders} onDone={done} which={which} defaultTag={tagged} defFolder={folder ?? ''} courseId={courseId} />}</AddPopup>
          {/* 📊 a note that's a spreadsheet: opens straight away to fill in */}
          <button type="button" className="btn" style={{ background: '#fff', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => {
            const id = Date.now();
            add('note', { id, ...(courseId ? { courseId } : {}), kind: 'sheet', title: 'Untitled sheet', sheet: blankSheet(), html: '', share: isWork(which) ? 'Work' : 'Personal', ...(tabBiz(which) ? { biz: [tabBiz(which)] } : {}), folder: folder || '', tags: tagged ? [tagged] : [], created: new Date().toISOString() });
            setViewId(id);
          }}>📊 New sheet</button>
          {biz && !courseId && !isSharedAccess ? <NoteShareButton biz={biz} name={bizNameLabel} /> : null}
        </div>
      </div>
      {/* 📁 folders: open one to see its notes (a new note goes in it); ＋ New folder makes one */}
      <div className="sub note-folders" role="tablist" aria-label="Folders">
        <button type="button" role="tab" aria-selected={!folderFiltered} className={!folderFiltered ? 'on' : ''} onClick={() => setFolder('')}>🗂️ All ({all.length})</button>
        <button type="button" role="tab" aria-selected={folder === null} className={folder === null ? 'on' : ''} onClick={() => setFolder(null)} {...folderDrop('')}>📂 Unassigned ({inFolder('')})</button>
        {folders.map((f) => <button key={f} type="button" role="tab" aria-selected={folder === f} className={folder === f ? 'on' : ''} style={folder === f ? undefined : { background: `var(--nc-${folderColor(f)})` }} onClick={() => setFolder(f)} {...folderDrop(f)}>📁 {f} ({inFolder(f)})</button>)}
        {!readOnly ? (newFolder === null ? <button type="button" className="fclear" onClick={() => setNewFolder('')}>＋ New folder</button> : (
          <form style={{ display: 'inline-flex', gap: 6 }} onSubmit={(e) => { e.preventDefault(); makeFolder(); }}>
            <input autoFocus value={newFolder} onChange={(e) => setNewFolder(e.target.value)} placeholder="Folder name" aria-label="New folder name" onKeyDown={(e) => { if (e.key === 'Escape') setNewFolder(null); }} />
            <button className="btn" disabled={!newFolder.trim()}>Create</button>
            <button type="button" className="fclear" onClick={() => setNewFolder(null)}>Cancel</button>
          </form>
        )) : null}
        {!readOnly && folder && !inFolder(folder) && madeFolders.includes(folder) ? <button type="button" className="fclear" onClick={() => dropFolder(folder)}>🗑️ Delete empty folder</button> : null}
      </div>
      {all.length ? (
        <div className="lbar">
          {/* 🔎 search, always in view: titles, words, sheet cells, tags and folders */}
          <div role="search" style={{ flex: 1, minWidth: 180, display: 'flex', gap: 6, alignItems: 'center' }}>
            <input type="search" placeholder="🔎 Search notes…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search notes" style={{ flex: 1, minWidth: 0 }} />
            {q ? <span className="mu fcount" style={{ whiteSpace: 'nowrap' }}>{rows.length} of {all.length}</span> : null}
          </div>
          <button type="button" className={'fclear' + (folderFiltered || tag ? ' set' : '')} aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}>⚙️ Filter{folderFiltered || tag ? ' (active)' : ''}</button>
          <div className="vtog" role="group" aria-label="View">
            <button type="button" className={mode === 'table' ? 'on' : ''} aria-pressed={mode === 'table'} onClick={() => setMode('table')}>☰ Table</button>
            <button type="button" className={mode === 'gallery' ? 'on' : ''} aria-pressed={mode === 'gallery'} onClick={() => setMode('gallery')}>▦ Gallery</button>
          </div>
        </div>
      ) : null}
      {all.length > 0 && filtersOpen ? (
        <div className="fbar">
          <select value={folder === null ? 'unassigned' : folder ? `folder:${folder}` : ''} onChange={(e) => {
            const value = e.target.value;
            setFolder(value === 'unassigned' ? null : value.slice('folder:'.length));
          }} className={folderFiltered ? 'set' : ''} aria-label="Filter by folder">
            <option value="">📁 Folder: All</option>
            <option value="unassigned">Unassigned</option>
            {folders.map((f) => <option key={f} value={`folder:${f}`}>{f}</option>)}
          </select>
          {tags.length ? (
            <select value={tag} onChange={(e) => setTag(e.target.value)} className={tag ? 'set' : ''} aria-label="Filter by tag">
              <option value="">🔖 Tag: All</option>
              {tags.map((t) => <option key={t}>{t}</option>)}
            </select>
          ) : null}
          <button type="button" className="fclear" disabled={!active} onClick={() => { setQ(''); setFolder(''); setTag(''); }}>✕ Clear filters</button>
          <span className="mu fcount">{active ? `Showing ${rows.length} of ${all.length}` : `${all.length} notes`}</span>
        </div>
      ) : null}
      <SelBar n={pick.ids.length} total={rows.length} noun="note" onAll={pick.all} onClear={pick.clear} onDelete={() => { pick.ids.forEach((id) => { del('note', id as number); }); pick.clear(); }} />
      {rows.length && mode === 'table' ? (
        <div className="card tw">
          <table>
            <thead>
              <tr><th className="selcol"><SelAll on={pick.allOn} some={pick.some} onChange={(v) => (v ? pick.all() : pick.clear())} /></th><th>Title</th><th>Note</th><th>Folder</th><th>Tags</th><th>Created</th><th>Edited</th><th /></tr>
            </thead>
            <tbody>
              {shown.map((n: any) => {
                const txt = n.kind === 'sheet' ? `📊 Sheet · ${n.sheet?.rows || 0} × ${n.sheet?.cols || 0}` : plain(n.html);
                return (
                  <tr key={n.id} className={(pick.has(n.id) ? 'picked' : '') + noteBg(n)} {...openOrEdit(n)} {...noteDrag(n.id)} style={{ cursor: 'pointer' }} title="Click to open · double-click to edit">
                    <td className="selcol" onClick={stop}><input type="checkbox" className="selck" aria-label="Select" checked={pick.has(n.id)} onChange={() => pick.toggle(n.id)} /></td>
                    <InlineTableCell label="Title" style={{ fontWeight: 600, fontFamily: noteFontFamily(n.font) }} onBegin={startCell}
                      editor={<input name="value" aria-label="Title" defaultValue={n.title || ''} autoFocus />}
                      save={readOnly ? undefined : (form) => saveCell(n.id, 'title', form)}>
                      {n.pin ? '📌 ' : ''}{n.title || 'Untitled'}
                    </InlineTableCell>
                    {n.kind === 'sheet' ? <td><button type="button" className="lk" aria-label={`Open sheet ${n.title || 'Untitled'}`}
                      onClick={(e) => { e.stopPropagation(); clearTimeout(clickTimer.current); setViewId(n.id); }}>{txt}</button></td> : (
                      <InlineTableCell label="Note" className="mu" style={{ maxWidth: 360, fontFamily: noteFontFamily(n.font) }} onBegin={startCell}
                        editor={<>
                          <div className="tb">{TOOLBAR.map(([cmd, label, title, arg]) => <button key={title} type="button" className="tbb" data-tip={title} aria-label={title} onMouseDown={(e) => { e.preventDefault(); runTool(cmd, arg); }}>{label}</button>)}</div>
                          <div className="ed rt" role="textbox" aria-label="Note" contentEditable suppressContentEditableWarning
                            ref={(el) => { if (el && !el.dataset.init) { el.dataset.init = '1'; el.innerHTML = cleanHtml(n.html || ''); el.focus(); } }}
                            onKeyDown={tabIndent} />
                        </>}
                        save={readOnly ? undefined : (form) => saveCell(n.id, 'html', form)}>
                        {(n.voice || []).length ? `🎙️ ${n.voice.length} · ` : ''}{txt.length > 90 ? txt.slice(0, 89) + '…' : txt || '—'}
                      </InlineTableCell>
                    )}
                    <InlineTableCell label="Folder" onBegin={startCell}
                      editor={<NoteFolderInput folders={folders} name="value" initial={n.folder || ''} autoFocus />}
                      save={readOnly ? undefined : (form) => saveCell(n.id, 'folder', form)}>
                      {n.folder ? <span className="tag">📁 {n.folder}</span> : '—'}
                    </InlineTableCell>
                    <InlineTableCell label="Tags" onBegin={startCell}
                      editor={<input name="value" aria-label="Tags" defaultValue={(n.tags || []).join(', ')} autoFocus />}
                      save={readOnly ? undefined : (form) => saveCell(n.id, 'tags', form)}>
                      {(n.tags || []).length ? (n.tags || []).map((t: string) => <span key={t} className="tag">#{t}</span>) : '—'}
                    </InlineTableCell>
                    <td className="mu" style={{ whiteSpace: 'nowrap', fontSize: 12 }}>{createdIso(n) ? fmtStamp(createdIso(n)) : '—'}</td>
                    <td className="mu" style={{ whiteSpace: 'nowrap', fontSize: 12 }}>{n.edited ? fmtStamp(n.edited) : '—'}</td>
                    <td className="ract" style={{ whiteSpace: 'nowrap' }}>
                      <button className="x" title={n.pin ? 'Unpin' : 'Pin to top'} onClick={(e) => { e.stopPropagation(); patch('note', n.id, { pin: !n.pin }); }}>{n.pin ? '📌' : '📍'}</button>
                      <NoteColor color={n.color || ''} onPick={(color) => patch('note', n.id, { color, edited: new Date().toISOString() })} />
                      <CopyBtn text={noteText(n)} label="Copy note" /><button className="x" title="Print" onClick={(e) => { e.stopPropagation(); print(n); }}>🖨️</button>
                <button className="x" title="Edit" onClick={(e) => { e.stopPropagation(); clearTimeout(clickTimer.current); editOrOpenSheet(n); }}>✏️</button>
                      <button className="x" title="Delete" onClick={(e) => { e.stopPropagation(); setPendingDel(n); }}>✕</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : rows.length ? (
        <div className={'cgrid' + (pick.some ? ' selmode' : '')}>
          {shown.map((n: any) => (
            <div key={n.id} className={'card ccard note' + (noteBg(n) || ' note-default-white') + (pick.has(n.id) ? ' picked' : '')} {...openOrEdit(n)} {...noteDrag(n.id)} role="button" tabIndex={0} title="Click to open · double-click to edit" onKeyDown={(e) => e.key === 'Enter' && setViewId(n.id)}>

              <input type="checkbox" className="selck csel" aria-label="Select" checked={pick.has(n.id)} onClick={stop} onKeyDown={stop} onChange={() => pick.toggle(n.id)} />
              <div className="cact">
                <button className="x" title={n.pin ? 'Unpin' : 'Pin to top'} onClick={(e) => { e.stopPropagation(); patch('note', n.id, { pin: !n.pin }); }}>{n.pin ? '📌' : '📍'}</button>
                <NoteColor color={n.color || ''} onPick={(color) => patch('note', n.id, { color, edited: new Date().toISOString() })} />
                <CopyBtn text={noteText(n)} label="Copy note" /><button className="x" title="Print" onClick={(e) => { e.stopPropagation(); print(n); }}>🖨️</button>
                <button className="x" title="Edit" onClick={(e) => { e.stopPropagation(); clearTimeout(clickTimer.current); editOrOpenSheet(n); }}>✏️</button>
                <button className="x" title="Delete" onClick={(e) => { e.stopPropagation(); setPendingDel(n); }}>✕</button>
              </div>
              <h4 className="note-t" style={{ fontFamily: noteFontFamily(n.font) }} title={n.title || 'Untitled'}>{n.pin ? '📌 ' : ''}{n.title || 'Untitled'}</h4>
              {n.kind === 'sheet' ? <SheetPreview sheet={n.sheet} /> : <div className="rt note-body" style={{ fontFamily: noteFontFamily(n.font) }} dangerouslySetInnerHTML={{ __html: linkHtml(cleanHtml(n.html || '')) }} />}
              {(n.voice || []).length ? <div className="voice-list">{n.voice.map((c: VoiceClip) => <VoicePlayer key={c.id} clip={c} />)}</div> : null}
              <div>
                {whose(n)}
                {n.folder ? <span className="tag">📁 {n.folder}</span> : null}
                {(n.tags || []).map((t: string) => <span key={t} className="tag">#{t}</span>)}
              </div>
              <Stamps r={n} />
            </div>
          ))}
        </div>
      ) : (
        <Empty>{folder === null && !q.trim() && !tag ? 'No unassigned notes.' : all.length ? 'No notes match these filters.' : tagged ? `No notes tagged #${tagged} yet.` : 'No notes yet — jot down anything you want to keep.'}</Empty>
      )}

      {shown.length < rows.length ? <p className="mu">Showing {shown.length} of {rows.length} notes. <button type="button" className="fclear" onClick={() => setLimit((n) => n + 60)}>Show more notes</button></p> : null}
      {view ? (
        <FullView
          pageClassName={(view.kind === 'sheet' ? 'sheet-full-width' : `note-layout-${noteLayout(view.pageLayout)}`) + (view.kind === 'sheet' ? '' : (noteBg(view) || ' note-page-white'))}
          title={view.kind === 'sheet' ? <>{view.pin ? '📌 ' : ''}<input key={view.id} className="sheet-title-input" aria-label="Sheet title" defaultValue={view.title || 'Untitled sheet'} onBlur={(e) => {
            const title = e.currentTarget.value.trim() || 'Untitled sheet';
            e.currentTarget.value = title;
            if (title !== (view.title || 'Untitled sheet')) patch('note', view.id, { title, edited: new Date().toISOString() });
          }} onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
            else if (e.key === 'Escape') { e.currentTarget.value = view.title || 'Untitled sheet'; e.currentTarget.blur(); }
          }} /></> : <span style={{ fontFamily: noteFontFamily(view.font) }}>{view.pin ? '📌 ' : ''}{view.title || 'Untitled'}</span>}
          meta={<>
            <CopyBtn text={noteText(view)} label="Copy note" />
            {!readOnly ? <PageLayout value={noteLayout(view.pageLayout)} onChange={(pageLayout) => {
              if (pageLayout !== noteLayout(view.pageLayout)) patch('note', view.id, { pageLayout, edited: new Date().toISOString() });
            }} /> : null}
            {!readOnly && view.kind !== 'sheet' ? <FontPicker value={noteFont(view.font)} onChange={(font) => {
              if (font !== noteFont(view.font)) patch('note', view.id, { font, edited: new Date().toISOString() });
            }} /> : null}
            {!readOnly && view.kind !== 'sheet' ? <NoteColor color={String(view.color || '')} onPick={(color) => { if (color !== String(view.color || '')) patch('note', view.id, { color, edited: new Date().toISOString() }); }} /> : null}
            {whose(view)}
            {view.folder ? <span className="tag">📁 {view.folder}</span> : null}
            {(view.tags || []).map((t: string) => <span key={t} className="tag">#{t}</span>)}
            <Stamps r={view} />
          </>}
          onClose={() => setViewId(null)}
          onEdit={() => { setEditing(view); setEditFull(view.id); setViewId(null); }}
          onPrint={() => print(view)}
          toolbarActions={<NoteDownload data={exportInfo(view)} />}
          onPrev={vi > 0 ? () => setViewId(rows[vi - 1].id) : undefined}
          onNext={vi < rows.length - 1 ? () => setViewId(rows[vi + 1].id) : undefined}
        >
          {(view.voice || []).length ? <div className="voice-list" style={{ marginBottom: 12 }}>{view.voice.map((c: VoiceClip) => <VoicePlayer key={c.id} clip={c} />)}</div> : null}
          {view.kind === 'sheet'
            // 📊 a sheet is edited right here; changes are saved as you go
            ? <SheetEditor key={view.id} sheet={view.sheet} name={view.title || 'sheet'} onChange={(sh) => patch('note', view.id, { sheet: sh, edited: new Date().toISOString() })} />
            : <div className="rt" style={{ fontFamily: noteFontFamily(view.font) }} title="Double-click to edit" onClick={(e) => { tick(view)(e); }} onDoubleClick={() => { setEditing(view); setEditFull(view.id); setViewId(null); }} dangerouslySetInnerHTML={{ __html: linkHtml(cleanHtml(view.html || '') || ((view.voice || []).length ? '' : '<p class="mu">This note is empty.</p>')) }} />}
        </FullView>
      ) : null}
      {editing ? (
        <div className={'modal-bg' + (full || editFull !== null ? ' full' : '')}>
          <div className="modal wide" role="dialog" aria-modal="true" aria-labelledby="note-edit-title">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <h3 id="note-edit-title" style={{ marginRight: 'auto' }}>✏️ Edit note</h3>
              {editFull !== null ? <button type="button" className="fclear" onClick={() => setEditFull(null)} title="Back to a pop-up">🗗 Exit full page</button> : fullBtn}
              {/* 🗑️ delete it from here too (asks first; it can be restored from Deleted items) */}
              <button type="button" className="fclear note-del" title="Delete this note" onClick={() => setPendingDel(editing)}>🗑️ Delete</button>
              <button type="button" className="x" aria-label="Close" onClick={doneEditing}>✕</button>
            </div>
            <NoteForm key={editing.id} note={editing} folders={folders} onDone={doneEditing} />
          </div>
        </div>
      ) : null}
      {pendingDel ? (
        <div className="modal-bg" onClick={() => setPendingDel(null)}>
          <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="note-del-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="note-del-title">Delete note?</h3>
            <p>Are you sure you want to delete “{pendingDel.title || 'Untitled'}”? You can restore it from Deleted items.</p>
            <div className="modal-act">
              <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} autoFocus onClick={() => setPendingDel(null)}>Cancel</button>
              <button className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={() => { del('note', pendingDel.id); if (editing?.id === pendingDel.id) { setEditing(null); setEditFull(null); } if (viewId === pendingDel.id) setViewId(null); setPendingDel(null); }}>Delete</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
