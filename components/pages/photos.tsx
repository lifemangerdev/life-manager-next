'use client';
import { FormEvent, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { fullPhoto, photoDB, shrinkImage, useFullSrc, usePhotos, useStore } from '@/lib/store';
import { fmtDate, ld, today } from '@/lib/util';
import { AddPopup, Card, CopyBtn, Empty, Popup, SelBar, UploadOverlay, useSelection } from '../ui';
import { Chips, Combo, isUrl, LinkText, PickField, SearchPick, workPickOptions } from '../Crud';
import { NavCtx } from '@/lib/navigation';
import { captureAccount } from '@/lib/accountSession';
import { photoColorTerm, usePhotoColors } from '@/lib/photoColors';
import { useScope } from '@/lib/scope';
import { bizIds, jobLabel, inBiz, type Field } from '@/lib/config';
import { placeManyIn, usePointerSort } from '../PointerSort';

/** 👤 / 💼 which side a photo is on: Work (or a business's / job's), Both, else personal (older photos with nothing set). */
export const photoSide = (x: any): 'life' | 'work' | 'both' => (x?.share === 'Both' ? 'both' : x?.share === 'Work' || bizIds(x).length ? 'work' : 'life');
/** Shown in this Personal / Work mode? */
export const photoInScope = (x: any, scope: string) => scope === 'all' || photoSide(x) === 'both' || photoSide(x) === scope;
/** 📌 pinned photos first, then newest first. */
const photoOrder = (a: any, b: any) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.date).localeCompare(String(a.date)) || b.id - a.id;

const ALBUM_ORDER_KEY = 'albumPhotoOrder';
type AlbumPhotoOrders = Record<string, number[]>;

const PHOTO_SORTS = [
  ['az', 'A to Z'],
  ['custom', 'Custom'],
  ['created-asc', 'Date created (ascending)'],
  ['created-desc', 'Date created (descending)'],
  ['edited-asc', 'Last edited/updated (ascending)'],
  ['edited-desc', 'Last edited/updated (descending)'],
] as const;
type PhotoSort = typeof PHOTO_SORTS[number][0];

function photoCreated(photo: any) {
  const epoch = Number(photo.id);
  return Date.parse(photo.created) || (epoch >= 946684800000 ? epoch : 0) || Date.parse(photo.date) || 0;
}

function photoUpdated(photo: any, updated: Record<string, string>) {
  return Math.max(Date.parse(photo.edited) || 0, Date.parse(updated[String(photo.id)]) || 0) || photoCreated(photo);
}

const photoSortName = (photo: any) => String(photo.caption || '').trim() || String(photo.name || '').trim();

function albumPhotoOrder(photos: any[], order: readonly number[]) {
  const rank = new Map(order.map((id, index) => [id, index]));
  return photos.slice().sort((a, b) =>
    Number(!!b.pinned) - Number(!!a.pinned)
    || (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity)
    || photoOrder(a, b));
}

function AlbumPhotoReorder({ album, photos, onMove, onClose }: {
  album: string; photos: any[]; onMove: (id: number, index: number) => void; onClose: () => void;
}) {
  const groups = [{ key: 'pinned', rows: photos.filter((photo) => photo.pinned) }, { key: 'photos', rows: photos.filter((photo) => !photo.pinned) }];
  const sort = usePointerSort((id, group, index) => {
    const target = groups.find((entry) => entry.key === group);
    if (!target?.rows.some((photo) => String(photo.id) === id)) return;
    onMove(Number(id), index);
  });
  return (
    <Popup title={`Rearrange photos · ${album}`} onClose={onClose}>
      <p className="mu">Drag photos or use the arrows. Changes save as you go.</p>
      {groups.filter((group) => group.rows.length).map(({ key, rows }) => {
        const ids = rows.map((row) => String(row.id));
        return (
          <section key={key} aria-label={key === 'pinned' ? 'Pinned photos' : 'Album photos'}>
            {key === 'pinned' ? <h4>📌 Pinned</h4> : null}
            <div {...sort.zone(key, rows.length)}>
              {rows.map((photo, index) => {
                const name = photo.caption || `Photo from ${fmtDate(photo.date)}`;
                return (
                  <div key={photo.id}>
                    {sort.showsAt(key, index, ids) ? <div className="goal-drop-ph" aria-hidden="true">Drop here</div> : null}
                    <div className="row album-sort-row" {...sort.item(String(photo.id), key, index)}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img className="logo" src={photo.th || photo.data || photo.url} alt="" draggable={false} referrerPolicy="no-referrer" />
                      <span>{name}</span>
                      <div className="acts" onPointerDown={(event) => event.stopPropagation()}>
                        <button type="button" className="fclear" aria-label={`Move ${name} earlier`} disabled={index === 0} onClick={() => onMove(photo.id, index - 1)}>↑</button>
                        <button type="button" className="fclear" aria-label={`Move ${name} later`} disabled={index === rows.length - 1} onClick={() => onMove(photo.id, index + 2)}>↓</button>
                      </div>
                    </div>
                  </div>
                );
              })}
              {sort.showsAt(key, rows.length, ids) ? <div className="goal-drop-ph" aria-hidden="true">Drop here</div> : null}
            </div>
          </section>
        );
      })}
      <div className="modal-act"><button type="button" className="btn" onClick={onClose}>Done</button></div>
    </Popup>
  );
}

/** 🏷️ A photo's tags read from its form: each picked tag (and any typed with commas), without a leading #. */
const tagsFrom = (fd: FormData) => [...new Set(fd.getAll('tags').flatMap((v) => String(v).split(',')).map((t) => t.trim().replace(/^#+/, '')).filter(Boolean))];
/** 🏷️ Tags box: as many as you like, picked from a searchable list of the tags already on your photos (and contacts' names), or typed new. */
function TagPick({ tags, initial = [] }: { tags: string[]; initial?: string[] }) {
  const f = { n: 'tags', l: 'Tags', t: 'chips', o: tags, oHint: '🏷️ Tag', from: [['con', 'name', '👤 Contact']], ph: 'Search or type a tag…', create: 'tag' } as unknown as Field;
  return <Chips f={f} k="photoTags" initial={initial} />;
}

/** 📣 A post's platforms, status, date to post and link (once posted). */
function SocialFields({ photo }: { photo?: any }) {
  const on = new Set<string>(([] as any[]).concat(photo?.platforms || []));
  return (
    <div className="psocial">
      <div className="psocial-plat"><span>📱 Platforms</span>{PLATFORMS.map((p) => <label key={p}><input type="checkbox" name="platforms" value={p} defaultChecked={on.has(p)} /> {p}</label>)}</div>
      <label>🚦 Status<select name="pstatus" defaultValue={photo?.pstatus || 'Idea'}>{POST_STATUS.map((x) => <option key={x} value={x}>{POST_IC[x]} {x}</option>)}</select></label>
      <label>📅 Post on<input type="date" name="postOn" defaultValue={photo?.postOn || ''} /></label>
      {photo ? <label>🔗 Post link<input type="url" name="postLink" defaultValue={photo?.postLink || ''} placeholder="Once it’s posted" /></label> : null}
    </div>
  );
}

/** ✏️ A photo's details (date, caption, tags, Personal / Work, business or job), changed and then 💾 saved. */
function PhotoEdit({ photo, onSave, social, tags = [] }: { photo: any; onSave: (ch: Record<string, any>) => Promise<void>; social?: boolean; tags?: string[] }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const [side, setSide] = useState<[string, string]>([photo.share || 'Personal', String(bizIds(photo)[0] || '')]);
  if (!open) return <p style={{ margin: '6px 0' }}><button type="button" className="fclear" onClick={() => { setOpen(true); setMsg(''); }}>✏️ Edit details</button>{msg ? <span className="mu" role="status" style={{ marginLeft: 8 }}>{msg}</span> : null}</p>;
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await onSave({
      date: String(fd.get('date') || photo.date),
      caption: String(fd.get('caption') || ''),
      notes: String(fd.get('notes') || '').trim(),
      tags: tagsFrom(fd),
      share: side[0], biz: side[1] ? [side[1]] : [],
      ...(social ? { pstatus: String(fd.get('pstatus') || 'Idea'), platforms: fd.getAll('platforms').map(String), postOn: String(fd.get('postOn') || ''), postLink: String(fd.get('postLink') || '').trim() } : {}),
    });
    setOpen(false); setMsg('Saved ✓');
  };
  return (
    // opened: brought into view (a tall photo pushes it down); 💾 Save stays pinned at the bottom while you scroll
    <form className="pedit" onSubmit={save} ref={(el) => { if (el && !el.dataset.shown) { el.dataset.shown = '1'; el.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); } }}>
      <label>📅 Date<input type="date" name="date" defaultValue={photo.date} /></label>
      <label>💬 Caption<input name="caption" defaultValue={photo.caption || ''} /></label>
      <label>🗒️ Notes<textarea name="notes" rows={3} defaultValue={photo.notes || ''} placeholder="Anything about this photo: who, where, the story…" /></label>
      <div className="ptags" role="group" aria-label="Tags"><span>🏷️ Tags</span><TagPick tags={tags} initial={photo.tags || []} /></div>
      <PhotoSide share={side[0]} biz={side[1]} onChange={(a, b) => setSide([a, b])} />
      {social ? <SocialFields photo={photo} /> : null}
      <div className="modal-act" style={{ justifyContent: 'flex-start' }}>
        <button className="btn">💾 Save</button>
        <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}

/** 👥 Related to (Personal / Work / Both) and which business or job: on adding a photo, and in its details. */
function PhotoSide({ share, biz, onChange, names }: { share: string; biz: string; onChange?: (share: string, biz: string) => void; names?: boolean }) {
  const { list } = useStore();
  const owners: [string, string][] = [...list('biz').map((b: any) => [String(b.id), `🏢 ${b.name || 'Business'}`] as [string, string]), ...list('wk').map((j: any) => [`wk:${j.id}`, `💼 ${jobLabel(j)}`] as [string, string])];
  return (
    <span className="pside">
      <label>👥 Related to
        <select name={names ? 'share' : undefined} defaultValue={onChange ? undefined : share} value={onChange ? share : undefined} onChange={(e) => onChange?.(e.target.value, e.target.value === 'Personal' ? '' : biz)}>
          {['Personal', 'Work', 'Both'].map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      </label>
      {owners.length ? (
        <label>🏢 Which business or job
          {onChange
            ? <SearchPick opts={workPickOptions(list, owners)} value={biz} none="—" label="Which business or job" showSelectedLogo
                onPick={(id) => onChange(id && share === 'Personal' ? 'Work' : share, id)} />
            : <PickField name={names ? 'biz' : ''} opts={workPickOptions(list, owners)} initial={biz}
                none="—" label="Which business or job" showSelectedLogo />}
        </label>
      ) : null}
    </span>
  );
}

export const PASSPORT_ALBUM = 'Passport-size photographs';
// album name → id of its cover photo (albums without one use their newest photo)
const COVERS_KEY = 'albumCovers';
// albums made from the Albums tab, so they exist before they have photos
const ALBUMS_KEY = 'albumList';

type Use = { ic: string; l: string; go?: [string, string]; origin?: boolean };
// copies made by schedules and habits: [icon, what, page, name field]
const FROM: Record<string, [string, string, [string, string], string]> = {
  sch: ['🗓️', 'Schedule', ['sched', 'ideal'], 'title'], schi: ['🗓️', 'Schedule', ['sched', 'ideal'], 'title'], hab: ['🔁', 'Habit', ['habits', 'x'], 'name'],
};
const FROM_TAG: Record<string, string> = { Schedule: 'sch', 'Ideal schedule': 'schi', Habit: 'hab' };
/**
 * 📍 Where a photo came from (the contact, journal entry, schedule activity, habit, page cover, progress photo or Google
 * Takeout it was copied from, else uploaded here) and the contacts tagged in it by name.
 */
export function photoUses(x: any, list: (k: string) => any[]): Use[] {
  const out: Use[] = [];
  const row = (k: string, id: any) => list(k).find((r: any) => String(r.id) === String(id));
  if (x.con) out.push({ ic: '👤', l: `Contact · ${row('con', x.con)?.name || x.caption || 'deleted'}`, go: ['rel', 'contacts'], origin: true });
  if (x.jr) { const e = row('jr', x.jr); out.push({ ic: '📓', l: `Journal · ${e ? fmtDate(e.date) : x.caption || 'deleted entry'}`, go: ['jr', 'x'], origin: true }); }
  // copies made before they said where from: the Productivity album's second tag ("Schedule", "Habit"…) or "Cover"
  const from = x.from || (x.album === 'Productivity' ? FROM_TAG[(x.tags || [])[1]] : '');
  if (from && FROM[from]) { const [ic, what, go, nf] = FROM[from]; out.push({ ic, l: `${what} · ${(x.fromId && row(from, x.fromId)?.[nf]) || x.caption || (x.tags || [])[0] || ''}`, go, origin: true }); }
  else if (x.album === 'Productivity' && (x.tags || []).includes('Cover')) out.push({ ic: '🖼️', l: `Page cover · ${(x.tags || [])[0] || x.caption}`, origin: true });
  if (x.pose) out.push({ ic: '🏃', l: 'Physical progress photo', go: ['health', 'log'], origin: true });
  if (x.gp) out.push({ ic: '📦', l: 'Imported from Google Takeout', origin: true });
  if (!out.length) out.push({ ic: '🖼️', l: 'Uploaded in Photos', origin: true });
  // contacts tagged by their name
  const byName = new Map(list('con').map((c: any) => [String(c.name || '').trim().toLowerCase(), c]));
  [...new Set<string>(x.tags || [])].forEach((t) => { const c = byName.get(String(t).trim().toLowerCase()); if (c && String(c.id) !== String(x.con)) out.push({ ic: '🏷️', l: `Tagged · ${c.name}`, go: ['rel', 'contacts'] }); });
  return out;
}

/**
 * 📦 Import a Google Takeout export of Google Photos: pick its zip(s); each photo is added (shrunk like any upload) to its
 * album, with the date taken, description and tagged people from Google's sidecar files. Photos already imported are
 * skipped, so an import can be stopped and run again.
 */
function TakeoutImport({ photos, onDone }: { photos: any[]; onDone: () => Promise<void> | void }) {
  const [open, setOpen] = useState(false);
  const [st, setSt] = useState<{ busy: boolean; total: number; done: number; added: number; had: number; bad: number; videos: number; msg: string } | null>(null);
  const stop = useRef(false);
  const run = async (files: File[]) => {
    if (!files.length) return;
    stop.current = false;
    setSt({ busy: true, total: 0, done: 0, added: 0, had: 0, bad: 0, videos: 0, msg: 'Reading the zip…' });
    const { readTakeout, readMeta, photoFile } = await import('@/lib/takeout');
    let z: Awaited<ReturnType<typeof readTakeout>> | null = null;
    try {
      z = await readTakeout(files);
      const have = new Set(photos.map((x: any) => x.gp).filter(Boolean));
      const todo = z.photos.filter((p) => !have.has(p.key));
      const c = { total: z.photos.length, done: z.photos.length - todo.length, added: 0, had: z.photos.length - todo.length, bad: 0, videos: z.videos };
      if (!z.photos.length) return setSt({ busy: false, ...c, msg: 'No photos found — pick the zip(s) Google Takeout made for Google Photos.' });
      setSt({ busy: true, ...c, msg: '' });
      const base = Date.now();
      for (const [i, p] of todo.entries()) {
        if (stop.current) break;
        try {
          const [meta, file] = await Promise.all([readMeta(p), photoFile(p)]);
          const sh = await shrinkImage(file);
          await photoDB.put({ id: base + i, date: meta.date || today(), album: p.album, caption: meta.caption, tags: meta.tags, data: sh.data, th: sh.th, gp: p.key });
          c.added++;
        } catch {
          c.bad++; // e.g. a HEIC photo this browser can't open
        }
        c.done++;
        setSt({ busy: true, ...c, msg: '' });
      }
      setSt({ busy: false, ...c, msg: stop.current ? 'Stopped — import the same zip(s) again to carry on.' : '✓ Done' });
    } catch (e) {
      console.error('Could not read the Takeout zip.', e);
      setSt((x) => ({ ...(x || { total: 0, done: 0, added: 0, had: 0, bad: 0, videos: 0 }), busy: false, msg: 'Couldn’t read this file — is it a .zip from Google Takeout?' }));
    } finally {
      await z?.close();
      await onDone();
    }
  };
  const close = () => { if (st?.busy) return; setOpen(false); setSt(null); };
  const pct = st?.total ? Math.round((st.done / st.total) * 100) : 0;
  return (
    <>
      <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)', marginLeft: 8 }} onClick={() => setOpen(true)}>📦 Import Google Takeout</button>
      {open ? (
        <Popup title="📦 Import from Google Photos (Takeout)" onClose={close}>
          <ol className="mu" style={{ marginTop: 0, fontSize: 13, paddingLeft: 18 }}>
            <li>At <a href="https://takeout.google.com" target="_blank" rel="noreferrer">takeout.google.com</a>, pick only <b>Google Photos</b> and export as <b>.zip</b>.</li>
            <li>Download the zip(s) and pick them all here — a big export comes in parts (takeout-001.zip, -002.zip…).</li>
          </ol>
          <p className="mu" style={{ fontSize: 13 }}>Each album becomes an album here (Google’s “Photos from 2019”-style folders go into <b>Google Photos</b>), with the date taken, description and tagged people. Photos are shrunk like any upload; videos are skipped. Keep this page open while it runs.</p>
          {st?.busy ? null : <input type="file" accept=".zip,application/zip" multiple onChange={(e) => { void run([...(e.target.files || [])]); e.target.value = ''; }} />}
          {st ? (
            <div role="status" style={{ marginTop: 10 }}>
              {st.total ? <progress value={st.done} max={st.total} style={{ width: '100%' }} /> : null}
              <p style={{ fontSize: 13, margin: '6px 0' }}>
                {st.msg ? <b style={{ color: st.msg.startsWith('✓') ? 'var(--ac)' : st.msg.startsWith('Couldn') || st.msg.startsWith('No photos') ? 'var(--rd)' : undefined }}>{st.msg} </b> : null}
                {st.total ? `${st.done} / ${st.total} (${pct}%) · ${st.added} added` : null}
                {st.had ? ` · ${st.had} already here` : ''}{st.bad ? ` · ${st.bad} couldn’t be opened (e.g. HEIC)` : ''}{st.videos ? ` · ${st.videos} video${st.videos === 1 ? '' : 's'} skipped` : ''}
              </p>
              {st.busy ? <button type="button" className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={() => { stop.current = true; }}>Stop</button> : null}
            </div>
          ) : null}
        </Popup>
      ) : null}
    </>
  );
}

/** Move a photo to another album, or to a new one. */
function AlbumMove({ photo, albums, onMove }: { photo: any; albums: string[]; onMove: (album: string) => Promise<void> }) {
  const [pick, setPick] = useState(photo.album);
  const [name, setName] = useState('');
  const [done, setDone] = useState('');
  const target = (pick === '__new' ? name : pick).trim();
  const go = async () => {
    if (!target || target === photo.album) return;
    await onMove(target);
    setDone(`Moved to “${target}” ✓`);
    setPick(target);
    setName('');
  };
  return (
    <div className="albm">
      <label>
        📁 Album
        <select value={pick} onChange={(e) => { setPick(e.target.value); setDone(''); }}>
          {[...new Set([photo.album, ...albums])].sort().map((a) => <option key={a} value={a}>{a}</option>)}
          <option value="__new">+ New album…</option>
        </select>
      </label>
      {pick === '__new' ? (
        <input autoFocus placeholder="New album name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} aria-label="New album name" />
      ) : null}
      <button type="button" className="btn" disabled={!target || target === photo.album} onClick={go}>Move</button>
      {done ? <span style={{ color: 'var(--ac)', fontSize: 13 }} role="status">{done}</span> : null}
    </div>
  );
}

/** 📣 Work's social media content: photos for marketing posts, each with its platforms, status, post date and link. */
export const SOCIAL_ALBUM = 'Social media';
export const POST_STATUS = ['Idea', 'Ready', 'Scheduled', 'Posted'];
const POST_IC: Record<string, string> = { Idea: '💡', Ready: '✅', Scheduled: '📅', Posted: '🚀' };
export const PLATFORMS = ['Instagram', 'Facebook', 'LinkedIn', 'X', 'YouTube', 'WhatsApp', 'Google Business', 'Pinterest'];

/** `biz`: one business's / job's photos only ("<id>" or "wk:<id>"), new ones filed under it. */
/**
 * ▶ Slideshow: the photos shown (the album, search and tag filter you're on), one at a time on a dark screen, moving on
 * by itself every few seconds. ⏸ pauses, ‹ › (or the arrow keys, or a swipe) step through, Esc or ✕ closes.
 */
const SLIDE_SECS = [3, 5, 10];
export function Slideshow({ photos, start = 0, onClose }: { photos: any[]; start?: number; onClose: () => void }) {
  const [i, setI] = useState(Math.min(Math.max(0, start), Math.max(0, photos.length - 1)));
  const [playing, setPlaying] = useState(true);
  const [secs, setSecs] = useState(() => { try { const v = +(localStorage.getItem('lifemgr-slide-secs') || 0); return SLIDE_SECS.includes(v) ? v : 5; } catch { return 5; } });
  const cur = photos[i];
  const src = useFullSrc(cur || null);
  const go = (d: number) => setI((x) => (x + d + photos.length) % photos.length);
  useEffect(() => {
    if (!playing || photos.length < 2) return;
    const t = setTimeout(() => go(1), secs * 1000);
    return () => clearTimeout(t);
  }, [playing, secs, i, photos.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === ' ') { e.preventDefault(); setPlaying((p) => !p); }
    };
    window.addEventListener('keydown', onKey);
    document.documentElement.requestFullscreen?.().catch(() => {});
    return () => { window.removeEventListener('keydown', onKey); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const touch = useRef<number | null>(null);
  const setSpeed = (v: number) => { setSecs(v); try { localStorage.setItem('lifemgr-slide-secs', String(v)); } catch {} };
  if (!cur) return null;
  return (
    <div className="slideshow" role="dialog" aria-modal="true" aria-label="Slideshow"
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const x0 = touch.current; touch.current = null; if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={cur.id} className="slide-img" src={src || cur.th || cur.data || cur.url} alt={cur.caption || ''} referrerPolicy="no-referrer" />
      <div className="slide-cap">{cur.caption ? <b>{cur.caption}</b> : null}<span>{fmtDate(cur.date)}{cur.album ? ` · 📁 ${cur.album}` : ''}</span></div>
      <button type="button" className="slide-nav prev" aria-label="Previous photo" onClick={() => go(-1)}>‹</button>
      <button type="button" className="slide-nav next" aria-label="Next photo" onClick={() => go(1)}>›</button>
      <div className="slide-bar">
        <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause' : 'Play'}>{playing ? '⏸' : '▶'}</button>
        <span className="slide-n">{i + 1} / {photos.length}</span>
        <select value={secs} onChange={(e) => setSpeed(+e.target.value)} aria-label="Seconds per photo">{SLIDE_SECS.map((v) => <option key={v} value={v}>{v} s</option>)}</select>
        <button type="button" onClick={onClose} aria-label="Close slideshow">✕</button>
      </div>
      {playing && photos.length > 1 ? <i key={`${cur.id}-${secs}`} className="slide-prog" style={{ animationDuration: `${secs}s` }} /> : null}
    </div>
  );
}

function Gallery({ fixedAlbum: fixed0, startAlbum = '', onCover, social, biz }: { fixedAlbum?: string; startAlbum?: string; onCover?: (photo: any) => void; social?: boolean; biz?: string }) {
  // 📣 social media content lives in its own album; unlike passport photos it's work, with a business or job
  const fixedAlbum = social ? SOCIAL_ALBUM : fixed0;
  const passport = !!fixedAlbum && !social;
  const [postSt, setPostSt] = useState('');
  const { photos, reload, updatePhoto } = usePhotos();
  const { S, list: listOf, setKey, readOnly } = useStore();
  const nav = useContext(NavCtx);
  const [album, setAlbum] = useState(startAlbum);
  const [rearranging, setRearranging] = useState(false);
  const [photoSort, setPhotoSort] = useState<PhotoSort>(() => {
    try {
      const saved = localStorage.getItem('lifemgr-photo-sort');
      return PHOTO_SORTS.find(([key]) => key === saved)?.[0] || 'custom';
    } catch { return 'custom'; }
  });
  const changeSort = (sort: PhotoSort) => {
    setPhotoSort(sort);
    try { localStorage.setItem('lifemgr-photo-sort', sort); } catch {}
  };
  const [updatedDates, setUpdatedDates] = useState<Record<string, string>>({});
  const sortByEdited = photoSort.startsWith('edited-');
  useEffect(() => {
    if (!sortByEdited || !photos?.length) return;
    let current = true;
    photoDB.updatedAt().then((dates) => { if (current) setUpdatedDates(dates); }).catch(() => {});
    return () => { current = false; };
  }, [sortByEdited, photos]);
  const [tag, setTag] = useState('');
  const [q, setQ] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  // 📋 the photo just copied (✓ on its tile for a moment)
  const [copied, setCopied] = useState<number | null>(null);
  const copyOne = async (x: any) => {
    const how = await copyPhoto(x);
    if (!how) { alert('Couldn’t copy this photo here. Try ⬇️ Download instead.'); return; }
    setCopied(x.id); setTimeout(() => setCopied((c) => (c === x.id ? null : c)), 1500);
  };
  const [show, setShow] = useState<number | null>(null); // ▶ the slideshow, from this photo (index in the list shown)
  const [msg, setMsg] = useState('');
  const [uploading, setUploading] = useState(false);
  const [askDel, setAskDel] = useState(false);
  const replacementInput = useRef<HTMLInputElement>(null);
  const [replacement, setReplacement] = useState<{ id: number; status: 'saving' | 'saved' | 'error' } | null>(null);
  const replacing = replacement?.status === 'saving';
  const replacePhoto = async (photo: any, file: File) => {
    const account = captureAccount();
    setReplacement({ id: photo.id, status: 'saving' });
    try {
      const image = await shrinkImage(file);
      account.assert();
      const { url, _lite, ...details } = photo;
      const updated = { ...details, ...image, edited: new Date().toISOString() };
      await photoDB.put(updated);
      account.assert();
      updatePhoto(updated);
      setReplacement({ id: photo.id, status: 'saved' });
    } catch {
      setReplacement({ id: photo.id, status: 'error' });
    }
  };
  // ✂️ the open photo's background removed, on this device: saved as a new photo next to it (the original stays)
  const [bg, setBg] = useState('');
  const scope = useScope();
  const cutOut = async (cur: any) => {
    try {
      setBg('Getting the photo…');
      const { removeBg } = await import('@/lib/bgremove');
      const whole = await fullPhoto(cur);
      const png = await removeBg(whole.data || whole.url, setBg);
      const s = await shrinkImage(new File([png], 'cutout.png', { type: 'image/png' }));
      const id = Date.now();
      const { url, _lite, created, edited, ...rest } = cur;
      await photoDB.put({ ...rest, id, date: today(), caption: cur.caption ? `${cur.caption} (no background)` : 'No background', data: s.data, th: s.th });
      await reload();
      setOpen(id);
      setBg('✓ Saved as a new photo; the original is kept.');
    } catch (e) {
      console.error('Could not remove the background.', e);
      setBg('Couldn’t remove the background' + (cur.url ? ' (this photo link may not allow it).' : '.'));
    }
  };
  const bgBusy = !!bg && !bg.startsWith('✓') && !bg.startsWith('Couldn');
  // thumbnail size, remembered in this browser
  const [size, setSizeState] = useState<'sm' | 'md' | 'lg'>('md');
  // 🖼️ how the photos are shown: the justified gallery, a table, or a plain list
  const [photoView, setPhotoViewState] = useState<'gallery' | 'table' | 'list'>('gallery');
  useEffect(() => { try { const v = localStorage.getItem('lifemgr-view-photos') || localStorage.getItem('lifemgr-photo-view'); if (v === 'gallery' || v === 'table' || v === 'list') setPhotoViewState(v); } catch {} }, []);
  const setPhotoView = (v: 'gallery' | 'table' | 'list') => { setPhotoViewState(v); try { localStorage.setItem('lifemgr-view-photos', v); localStorage.setItem('lifemgr-photo-view', v); } catch {} };
  // each photo's shape (width ÷ height), learned as its thumbnail loads, for the rows
  const [ratios, setRatios] = useState<Record<string, number>>({});
  useEffect(() => { try { const v = localStorage.getItem('lifemgr-photo-size'); if (v === 'sm' || v === 'lg') setSizeState(v); } catch {} }, []);
  const setSize = (v: 'sm' | 'md' | 'lg') => { setSizeState(v); try { localStorage.setItem('lifemgr-photo-size', v); } catch {} };

  const pick = useSelection((photos || []).map((x) => x.id));
  const pastePhotos = useCallback(async (files: File[]) => {
    setMsg('Uploading…');
    setUploading(true);
    try {
      const albumName = fixedAlbum || album || 'General';
      let i = 0;
      for (const file of files) {
        const s = await shrinkImage(file);
        await photoDB.put({ id: Date.now() + i++, date: today(), album: albumName, name: file.name, caption: '', tags: [], data: s.data, th: s.th });
      }
      setMsg(`${i} photo${i > 1 ? 's' : ''} added ✓`);
      await reload();
    } catch {
      setMsg('Upload failed — the file may not be a supported image, or browser storage is full.');
    } finally {
      setUploading(false);
    }
  }, [album, fixedAlbum, reload]);

  // ← / → : the previous / next photo as listed (set below, once the list is known)
  const stepRef = useRef<(d: number) => void>(() => {});
  // Esc closes the "Delete photo?" question first, then the photo; ← / → move between photos (not while typing in a box)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (replacing) return;
      if (e.key === 'Escape') { if (askDel) setAskDel(false); else setOpen(null); return; }
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !askDel && !e.altKey && !e.metaKey && !e.ctrlKey) {
        const t = e.target as HTMLElement | null;
        if (t?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
        e.preventDefault();
        stepRef.current(e.key === 'ArrowLeft' ? -1 : 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [askDel, replacing]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (open !== null || askDel) return;
      const active = document.activeElement as HTMLElement | null;
      if (active?.isContentEditable || active?.tagName === 'TEXTAREA' || (active?.tagName === 'INPUT' && (active as HTMLInputElement).type !== 'file')) return;
      const files = [...(e.clipboardData?.files || [])].filter((file) => file.type.startsWith('image/'));
      if (!files.length) return;
      e.preventDefault();
      e.stopPropagation();
      void pastePhotos(files);
    };
    document.addEventListener('paste', onPaste, true);
    return () => document.removeEventListener('paste', onPaste, true);
  }, [album, askDel, fixedAlbum, open, pastePhotos]);

  // 👤 / 💼 the switch: only this side's photos (passport photos are always yours)
  const sided = useMemo(() => (photos || []).filter((photo) => fixedAlbum || (biz ? inBiz(photo, biz) : photoInScope(photo, scope))), [photos, fixedAlbum, biz, scope]);
  const pool = fixedAlbum ? sided.filter((photo) => photo.album === fixedAlbum) : sided;
  const candidates = useMemo(() => sided.filter((photo) =>
    (!(fixedAlbum || album) || photo.album === (fixedAlbum || album))
    && (!tag || (photo.tags || []).includes(tag))
    && (!social || !postSt || (photo.pstatus || 'Idea') === postSt)),
  [sided, fixedAlbum, album, tag, social, postSt]);
  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean).map((word) => ({ word, color: photoColorTerm(word) }));
  const { scanning, hasColor } = usePhotoColors(candidates, terms.some((term) => !!term.color));
  const curSrc = useFullSrc(open && photos ? photos.find((x) => x.id === open && (!fixedAlbum || x.album === fixedAlbum)) || null : null);
  if (photos === null) return <Empty>Loading photos…</Empty>;

  const albums = [...new Set([...sided.map((x) => x.album), ...(scope === 'work' ? [] : S[ALBUMS_KEY] || [])])].sort();
  const tags = [...new Set(pool.flatMap((x) => x.tags || []))].sort();
  // 🏷️ suggested when tagging: every tag on your photos
  const allTags = [...new Set(photos.flatMap((x) => x.tags || []))].map(String).sort((a, b) => a.localeCompare(b));
  const albumName = fixedAlbum || album;
  const orderKey = albumName ? `album:${albumName}` : 'all-photos';
  const savedOrder = (S[ALBUM_ORDER_KEY] as AlbumPhotoOrders | undefined)?.[orderKey];
  const reorderablePhotos = albumName ? pool.filter((photo) => photo.album === albumName) : pool;
  const timestamp = sortByEdited ? (photo: any) => photoUpdated(photo, updatedDates) : photoCreated;
  const orderPhotos = (rows: any[]) => {
    if (photoSort === 'custom') return albumPhotoOrder(rows, savedOrder || []);
    const dir = photoSort.endsWith('-desc') ? -1 : 1;
    return rows.slice().sort((a, b) => {
      const pins = Number(!!b.pinned) - Number(!!a.pinned);
      if (pins) return pins;
      if (photoSort === 'az') {
        const left = photoSortName(a), right = photoSortName(b);
        return Number(!left) - Number(!right) || left.localeCompare(right, undefined, { sensitivity: 'base', numeric: true }) || photoOrder(a, b);
      }
      return dir * (timestamp(a) - timestamp(b)) || photoOrder(a, b);
    });
  };
  const moveInAlbum = (id: number, index: number) => {
    if (readOnly) return;
    const chosen = reorderablePhotos.find((photo) => photo.id === id);
    if (!chosen) return;
    setKey(ALBUM_ORDER_KEY, (all: AlbumPhotoOrders = {}) => {
      const current = all[orderKey] || [];
      const group = reorderablePhotos.filter((photo) => !!photo.pinned === !!chosen.pinned);
      const sorted = albumPhotoOrder(group, current);
      const moved = placeManyIn(sorted, [chosen], index);
      if (moved.every((photo, at) => photo.id === sorted[at].id)) return all;
      const active = new Set(group.map((photo) => photo.id));
      const present = new Set(current);
      const remaining = [...current, ...albumPhotoOrder(reorderablePhotos, current).map((photo) => photo.id).filter((id) => !present.has(id))];
      let next = 0;
      return { ...all, [orderKey]: remaining.map((id) => active.has(id) ? moved[next++].id : id) };
    });
  };
  const list = orderPhotos(candidates.filter((photo) => {
    if (!terms.length) return true;
    const text = [photo.caption, photo.notes, photo.album, ...(photo.tags || []), photo.name, photo.date, photo.date ? fmtDate(photo.date) : '', photo.pstatus].filter(Boolean).join(' ').toLowerCase();
    return terms.every(({ word, color }) => text.includes(word) || (color && hasColor(photo, color)));
  }));
  const cur = open ? pool.find((x) => x.id === open) : null;
  const at = cur ? list.findIndex((x) => x.id === cur.id) : -1;
  stepRef.current = (d: number) => { if (at < 0) return; const next = list[at + d]; if (next) setOpen(next.id); };

  const upload = async (e: FormEvent<HTMLFormElement>, done: () => void) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const files = (form.querySelector('input[type=file]') as HTMLInputElement).files;
    const link = String(fd.get('url') || '').trim();
    if ((!files || !files.length) && !link) { setMsg('Choose at least one photo, or paste a photo link.'); return; }
    if (link && !isUrl(link)) { setMsg('The photo link must start with http:// or https://'); return; }
    const meta = () => ({
      date: (fd.get('date') as string) || today(),
      album: fixedAlbum || String(fd.get('album') || '').trim() || 'General',
      caption: String(fd.get('caption') || ''),
      notes: String(fd.get('notes') || '').trim(),
      tags: tagsFrom(fd),
      // 👥 Personal / Work / Both, and a business or job
      ...(passport ? {} : { share: String(fd.get('share') || 'Personal'), ...(String(fd.get('biz') || '') ? { biz: [String(fd.get('biz'))] } : {}) }),
      ...(social ? { pstatus: String(fd.get('pstatus') || 'Idea'), platforms: fd.getAll('platforms').map(String), ...(String(fd.get('postOn') || '') ? { postOn: String(fd.get('postOn')) } : {}) } : {}),
    });
    setMsg('Uploading…');
    setUploading(true);
    try {
      let i = 0;
      // linked photos are shown straight from their URL, nothing is downloaded
      if (link) await photoDB.put({ id: Date.now() + i++, ...meta(), url: link });
      // each photo on its own: one that can't be read doesn't stop the rest
      const failed: string[] = [];
      for (const file of Array.from(files || [])) {
        try {
          const s = await shrinkImage(file);
          await photoDB.put({ id: Date.now() + i++, ...meta(), name: file.name, data: s.data, th: s.th });
        } catch (err: any) { failed.push(err?.message || `${file.name}: couldn’t be added`); }
      }
      await reload();
      if (failed.length) { setMsg(`${i ? `${i} added ✓ · ` : ''}${failed.length} not added: ${failed.join(' · ')}`); return; }
      setMsg(`${i} photo${i > 1 ? 's' : ''} added ✓`);
      done();
    } catch (err: any) {
      setMsg(`Upload failed: ${err?.message || 'check your internet connection and try again.'}`);
    } finally {
      setUploading(false);
    }
  };

  const move = async (photo: any, album: string) => {
    await photoDB.put({ ...photo, album, edited: new Date().toISOString() });
    await reload();
  };
  // a photo's details changed (pinned, Personal / Work…), saved as it is otherwise
  const savePhoto = async (photo: any, ch: Record<string, any>) => { await photoDB.put({ ...photo, ...ch, edited: new Date().toISOString() }); await reload(); };

  const removeMany = async () => {
    for (const x of list.filter((x) => pick.has(x.id))) await photoDB.remove(x.id);
    pick.clear();
    await reload();
  };

  const remove = async (id: number) => {
    await photoDB.remove(id);
    setAskDel(false);
    setOpen(null);
    await reload();
  };

  return (
    <>
      {uploading ? <UploadOverlay /> : null}
      {msg ? <Card style={{ color: msg.endsWith('✓') ? 'var(--ac)' : msg === 'Uploading…' ? 'var(--mu)' : 'var(--rd)' }}>{msg}</Card> : null}
      <AddPopup label={social ? 'Add content' : fixedAlbum ? 'Add passport photo' : 'Add photos'} busy={uploading}>
        {(done) => (
        <>
        <form onSubmit={(e) => upload(e, done)}>
          <label>
            🖼️ Photos
            <input type="file" accept="image/*" multiple />
            <input name="url" type="url" inputMode="url" placeholder="…or paste a photo link · Ctrl+V copied photos" style={{ fontSize: 12, padding: '5px 8px' }} />
          </label>
          <label>📅 Date<input type="date" name="date" defaultValue={today()} /></label>
          {fixedAlbum ? null : (
            <label>
              📁 Album
              <Combo k="photos" initial={album}
                f={{ n: 'album', l: 'Album', ic: '📁', t: 'combo', o: albums, from: [], opt: true, ph: 'Search albums or type a new name' }} />
            </label>
          )}
          <label>💬 {social ? 'Post copy / caption' : fixedAlbum ? 'Size / purpose' : 'Caption'}<input name="caption" placeholder={passport ? 'e.g. 35×45 mm, white background' : ''} /></label>
          {passport ? null : <label>🗒️ Notes (optional)<textarea name="notes" rows={2} placeholder="Anything about this photo: who, where, the story…" /></label>}
          {passport ? null : <PhotoSide names share={biz || social || scope === 'work' ? 'Work' : 'Personal'} biz={biz || ''} />}
          {social ? <SocialFields /> : null}
          <div className="ptags" role="group" aria-label="Tags"><span>🏷️ Tags</span><TagPick tags={allTags} /></div>
          <button className="btn">Upload</button>
        </form>
        <div className="mu" style={{ fontSize: 12, marginTop: 8 }}>
          Uploaded photos are resized and stored privately in this browser. Linked photos are loaded from their link each time.{fixedAlbum ? ` They are also kept in the Photos tab, in the “${fixedAlbum}” album.` : ''}
        </div>
        </>
        )}
      </AddPopup>
      {fixedAlbum ? null : <TakeoutImport photos={photos} onDone={reload} />}
      <p className="mu" style={{ fontSize: 12, margin: '0 0 12px' }}>Copy a photo, then press Ctrl+V or ⌘+V here to add it{album ? ` to “${album}”` : ' to General'}.</p>

      {/* 📣 content by where it is: an idea, ready, scheduled or posted */}
      {social && pool.length ? (
        <div className="sub" role="tablist" aria-label="Post status">
          {[['', 'All'], ...POST_STATUS.map((x) => [x, `${POST_IC[x]} ${x}`])].map(([k, l]) => <button key={k || 'all'} type="button" role="tab" aria-selected={postSt === k} className={postSt === k ? 'on' : ''} onClick={() => setPostSt(k)}>{l} ({pool.filter((x) => !k || (x.pstatus || 'Idea') === k).length})</button>)}
        </div>
      ) : null}
      {!fixedAlbum && photos.length ? (
        <div className="sub">
          <button className={!album ? 'on' : ''} onClick={() => setAlbum('')}>All ({photos.length})</button>
          {albums.map((a) => <button key={a} className={album === a ? 'on' : ''} onClick={() => setAlbum(a)}>{a}</button>)}
        </div>
      ) : null}
      {pool.length ? (
        <div className="lbar" style={{ flexWrap: 'wrap' }}>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Search photos, including colors…" aria-label="Search photos" style={{ flex: '1 1 200px', maxWidth: 340 }} />
          {tags.length ? <button type="button" className={'fclear' + (tag ? ' set' : '')} aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}>🔎 Filter{tag ? ' (active)' : ''}</button> : null}
          <div style={{ flex: 1 }} />
          <select aria-label="Sort photos" value={photoSort} onChange={(e) => changeSort(e.target.value as PhotoSort)} style={{ width: 'auto', maxWidth: '100%' }}>
            {PHOTO_SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          {!readOnly && reorderablePhotos.length > 1 ? <button type="button" className="fclear" onClick={() => { changeSort('custom'); setRearranging(true); }}>Rearrange photos</button> : null}
          {list.length ? <button type="button" className="fclear slide-btn" onClick={() => setShow(0)} title="Play the photos shown, one after another">▶ Slideshow</button> : null}
          <div className="vtog" role="group" aria-label="Photo size" style={{ marginLeft: 'auto' }}>
            {([['sm', 'Small'], ['md', 'Medium'], ['lg', 'Large']] as const).map(([v, l]) => (
              <button key={v} className={size === v ? 'on' : ''} aria-pressed={size === v} onClick={() => setSize(v)}>{l}</button>
            ))}
          </div>
          <div className="vtog" role="group" aria-label="View" style={{ marginLeft: 'auto' }}>
            {(['gallery', 'table', 'list'] as const).map((v) => (
              <button key={v} type="button" className={photoView === v ? 'on' : ''} aria-pressed={photoView === v} onClick={() => setPhotoView(v)}>{v === 'gallery' ? '▦ Gallery' : v === 'table' ? '☰ Table' : '¶ List'}</button>
            ))}
          </div>
        </div>
      ) : null}
      {pool.length && tags.length && filtersOpen ? (
        <div className="fbar" role="search">
          {tags.length ? (
            <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Filter by tag" className={tag ? 'set' : ''}>
              <option value="">🏷️ Tag: All</option>
              {tags.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          ) : null}
          {tag ? <button type="button" className="fclear" onClick={() => setTag('')}>✕ Clear filters</button> : null}
        </div>
      ) : null}

      {scanning ? <p className="mu" role="status">Checking photo colors…</p> : null}
      {pick.some ? <div className="lbar" style={{ justifyContent: 'flex-end', margin: '0 0 6px' }}><button type="button" className="fclear" onClick={async () => { for (const x of list.filter((p) => pick.has(p.id))) { await downloadPhoto(x); await new Promise((r) => setTimeout(r, 350)); } }}>⬇️ Download {list.filter((x) => pick.has(x.id)).length}</button></div> : null}
      <SelBar n={list.filter((x) => pick.has(x.id)).length} total={list.length} noun="photo" onAll={() => list.forEach((x) => { if (!pick.has(x.id)) pick.toggle(x.id); })} onClear={pick.clear} onDelete={removeMany} />
      {list.length ? (
        photoView === 'gallery' ? (
        // 🖼️ like Google Photos / Apple Photos: by day, each photo whole (its own shape) in rows that fill the width
        <div className={`jg-wrap ${size}` + (pick.some ? ' selmode' : '')}>
          {(photoSort === 'az' || (photoSort === 'custom' && savedOrder?.length)
            ? [['📌 Pinned', list.filter((photo) => photo.pinned)], [albumName || 'All photos', list.filter((photo) => !photo.pinned)]] as [string, any[]][]
            : dayGroups(list, photoSort === 'custom' ? undefined : (photo) => {
                const stamp = timestamp(photo);
                return stamp ? ld(new Date(stamp)) : '';
              })).filter(([, photos]) => photos.length).map(([label, xs]) => (
            <section key={label} className="jg-day">
              <h4>{label} <span className="mu">· {xs.length}</span></h4>
              <div className="jg">
                {xs.map((x) => { const ratio = ratios[x.id] || 4 / 3; return (
                  // once something is ticked, clicking a photo ticks it instead of opening it
                  <button key={x.id} className={'th jgi' + (pick.has(x.id) ? ' on' : '')} title={x.caption || fmtDate(x.date)} style={{ flexGrow: ratio * 100, flexBasis: `${ratio * ROW_H[size]}px` }} onClick={() => (pick.some ? pick.toggle(x.id) : setOpen(x.id))}>
                    <i className="jg-box" style={{ paddingBottom: `${100 / ratio}%` }} aria-hidden="true" />
                    <input type="checkbox" className="selck psel" aria-label="Select photo" checked={pick.has(x.id)} onClick={(e) => e.stopPropagation()} onChange={() => pick.toggle(x.id)} />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={x.th || x.data || x.url} alt={x.caption} loading="lazy" decoding="async" referrerPolicy="no-referrer"
                      onLoad={(e) => { const im = e.currentTarget; if (im.naturalWidth && im.naturalHeight) { const r = im.naturalWidth / im.naturalHeight; if (Math.abs((ratios[x.id] || 0) - r) > 0.01) setRatios((m) => ({ ...m, [x.id]: r })); } }} />
                    {(() => { const u = photoUses(x, listOf)[0]; return u && u.ic !== '🖼️' ? <i className="puse" title={u.l} aria-label={u.l}>{u.ic}</i> : null; })()}
                    {/* 📋 on hover: the photo itself, copied to paste anywhere */}
                    <i role="button" tabIndex={0} className="pcopy" title="Copy photo" aria-label="Copy photo" onClick={(e) => { e.stopPropagation(); copyOne(x); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); copyOne(x); } }}>{copied === x.id ? '✓' : '📋'}</i>
                    {x.pinned ? <i className="ppin" title="Pinned to the top" aria-label="Pinned">📌</i> : null}
                    {social ? <i className="pstat" title={`${x.pstatus || 'Idea'}${x.postOn ? ` · ${fmtDate(x.postOn)}` : ''}`}>{POST_IC[x.pstatus || 'Idea']} {x.pstatus || 'Idea'}</i> : null}
                    {x.caption ? <span className="jg-cap">{x.caption}</span> : null}
                  </button>
                ); })}
                <span className="jg-end" aria-hidden="true" />
              </div>
            </section>
          ))}
        </div>
        ) : photoView === 'table' ? (
          <div className="card tw">
            <table>
              <thead>
                <tr>
                  <th>🖼️ Photo</th>
                  <th>📅 Date</th>
                  <th>📁 Album</th>
                  <th>💬 Caption</th>
                  <th>🏷️ Tags</th>
                </tr>
              </thead>
              <tbody>
                {list.map((x) => (
                  <tr key={x.id} onClick={() => setOpen(x.id)} style={{ cursor: 'pointer' }}>
                    <td>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={x.th || x.data || x.url} alt={x.caption} style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6 }} loading="lazy" /></td>
                    <td>{fmtDate(x.date)}</td>
                    <td>{x.album}</td>
                    <td>{x.caption}</td>
                    <td>{(x.tags || []).join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div>
            {list.map((x) => (
              <div key={x.id} className="card" style={{ display: 'flex', gap: 10, alignItems: 'center', cursor: 'pointer' }} onClick={() => setOpen(x.id)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={x.th || x.data || x.url} alt={x.caption} style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 6 }} loading="lazy" />
                <div>
                  <b>{x.caption || fmtDate(x.date)}</b>
                  <div className="mu" style={{ fontSize: 12 }}>{fmtDate(x.date)} · 📁 {x.album}{(x.tags || []).length ? ` · ${(x.tags || []).join(', ')}` : ''}</div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        scanning ? null : <div className="card empty">{terms.length ? 'No photos match your search.' : album ? `No photos in “${album}” yet — add some with the button above.` : 'No photos yet — upload your first one above.'}</div>
      )}

      {rearranging ? <AlbumPhotoReorder album={albumName || 'All photos'} photos={albumPhotoOrder(reorderablePhotos, savedOrder || [])} onMove={moveInAlbum} onClose={() => setRearranging(false)} /> : null}
      {show != null && list.length ? <Slideshow photos={list} start={show} onClose={() => setShow(null)} /> : null}
      {cur ? (
        <div className="lbw">
          <button className="lbk" aria-label="Close" disabled={replacing} onClick={() => setOpen(null)} />
          <div className="lbp" inert={replacing}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <div className="lb-imgw">
              <img src={curSrc} alt={cur.caption} referrerPolicy="no-referrer" />
              {/* ‹ › (or the ← → keys): the previous / next photo */}
              {at > 0 ? <button type="button" className="lb-nav prev" aria-label="Previous photo" title="Previous (←)" onClick={() => stepRef.current(-1)}>‹</button> : null}
              {at >= 0 && at < list.length - 1 ? <button type="button" className="lb-nav next" aria-label="Next photo" title="Next (→)" onClick={() => stepRef.current(1)}>›</button> : null}
            </div>
            {at >= 0 && list.length > 1 ? <p className="mu" style={{ textAlign: 'center', fontSize: 12 }}>{at + 1} of {list.length} · ← → to move</p> : null}
            <p><b>{fmtDate(cur.date)}</b> · 📁 {cur.album}{cur.url ? <> · <a href={cur.url} target="_blank" rel="noopener noreferrer">🔗 Open link</a> <CopyBtn text={cur.url} /></> : null}</p>
            {cur.caption ? <p>{cur.caption}</p> : null}
            {cur.notes ? <p className="pnotes">🗒️ <LinkText text={cur.notes} /></p> : null}
            <p className="puses">📍 <span className="mu">From / used in:</span> {photoUses(cur, listOf).map((u, i) => (
              u.go ? <button key={i} type="button" className="tag" style={{ cursor: 'pointer', border: 0 }} title={`Open ${u.l}`} onClick={() => { setOpen(null); nav(...u.go!); }}>{u.ic} {u.l}</button>
                : <span key={i} className="tag">{u.ic} {u.l}</span>
            ))}</p>
            {(cur.tags || []).length ? <p>{cur.tags.map((t: string) => <button key={t} type="button" className="tag" style={{ cursor: 'pointer', border: 0 }} onClick={() => { setTag(t); setOpen(null); }}>{cur.con ? '👤' : '#'} {t}</button>)}</p> : null}
            {fixedAlbum ? null : <AlbumMove key={cur.id} photo={cur} albums={albums} onMove={(album) => move(cur, album)} />}
            {passport ? null : <PhotoEdit key={`edit-${cur.id}`} photo={cur} social={social} tags={allTags} onSave={(ch) => savePhoto(cur, ch)} />}
            <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} aria-pressed={!!cur.pinned} onClick={() => void savePhoto(cur, { pinned: cur.pinned ? undefined : Date.now() })}>{cur.pinned ? '📌 Unpin' : '📌 Pin to top'}</button>{' '}
            {onCover ? <><button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => onCover(cur)}>🖼️ Set as album cover</button>{' '}</> : null}
            <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} disabled={bgBusy} onClick={() => cutOut(cur)} title="Cut out the subject, on this device (the first time downloads a ~40 MB AI model)">✂️ {bgBusy ? 'Working…' : 'Remove background'}</button>{' '}
            <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => void downloadPhoto(cur)}>⬇️ Download</button>{' '}
            <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => void copyOne(cur)}>{copied === cur.id ? '✓ Copied' : '📋 Copy photo'}</button>{' '}
            <input ref={replacementInput} type="file" accept="image/*" hidden onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (file && !replacing && !bgBusy) void replacePhoto(cur, file);
            }} />
            <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} disabled={replacing || bgBusy} onClick={() => replacementInput.current?.click()}>{replacing ? 'Replacing photo…' : 'Replace photo'}</button>{' '}
            <button className="btn" onClick={() => { setOpen(null); setBg(''); }}>Close</button>{' '}
            <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => { const at = Math.max(0, list.findIndex((x) => x.id === cur.id)); setOpen(null); setShow(at); }}>▶ Slideshow from here</button>{' '}
            <button className="btn" style={{ background: 'var(--rd)' }} onClick={() => setAskDel(true)}>Delete</button>
            {replacement?.id === cur.id && !replacing ? <p className="mu" role="status">{replacement.status === 'saved' ? 'Photo replaced.' : 'Couldn’t replace the photo. Try again or choose another image.'}</p> : null}
            {bg ? <p className="mu" role="status" style={{ fontSize: 12, marginBottom: 0 }}>{bg}</p> : null}
          </div>
          {replacing ? <span className="sr-only" role="status">Replacing photo…</span> : null}
          {askDel ? (
            <div className="modal-bg top" onClick={() => setAskDel(false)}>
              <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="pdel-title" onClick={(e) => e.stopPropagation()}>
                <h3 id="pdel-title">Delete photo?</h3>
                <p>Are you sure you want to delete {cur.caption ? `“${cur.caption}”` : 'this photo'}? This can’t be undone.</p>
                <div className="modal-act">
                  <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} autoFocus onClick={() => setAskDel(false)}>Cancel</button>
                  <button className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={() => remove(cur.id)}>Delete</button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

/** Row height for Small / Medium / Large. */
const ROW_H: Record<string, number> = { sm: 120, md: 190, lg: 280 };
/** 📅 Photos by day, newest first ("Today", "Yesterday", "Mon, 3 Nov 2026"), 📌 pinned ones first on their own. */
function dayGroups(list: any[], dateOf = (photo: any) => String(photo.date || '')): [string, any[]][] {
  const t = today(), y = new Date(Date.now() - 864e5); const yd = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  const out: [string, any[]][] = [];
  const pinned = list.filter((x) => x.pinned);
  if (pinned.length) out.push(['📌 Pinned', pinned]);
  for (const x of list.filter((p) => !p.pinned)) {
    const d = dateOf(x);
    const label = d === t ? 'Today' : d === yd ? 'Yesterday' : d ? new Date(d + 'T12:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'No date';
    const last = out[out.length - 1];
    if (last && last[0] === label) last[1].push(x); else out.push([label, [x]]);
  }
  return out;
}

/** 📋 Copies a photo (its full image) to the clipboard as a picture, with its caption as text; a linked photo the site won't hand over is copied as its caption and link. */
export async function copyPhoto(p: any): Promise<'image' | 'link' | ''> {
  const full = await fullPhoto(p);
  const src = full?.data || full?.url || full?.th || p?.th || p?.url;
  if (!src) return '';
  // the clipboard takes PNG: drawn onto a canvas (handed over as a promise, so Safari keeps the click's permission)
  const png = new Promise<Blob>((ok, no) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d')!.drawImage(im, 0, 0); c.toBlob((b) => (b ? ok(b) : no(new Error('no image'))), 'image/png'); };
    im.onerror = () => no(new Error('no image'));
    im.src = src;
  });
  // its caption goes along as text: pasted where text goes (a chat box, a doc), beside the picture where both are taken
  const caption = String(full?.caption || p?.caption || '').trim();
  try {
    await navigator.clipboard.write([new ClipboardItem(caption ? { 'image/png': png, 'text/plain': new Blob([caption], { type: 'text/plain' }) } : { 'image/png': png })]);
    return 'image';
  } catch {
    // a browser that takes one kind at a time: the picture alone
    if (caption) { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]); return 'image'; } catch {} }
    if (!src.startsWith('data:')) { try { await navigator.clipboard.writeText(caption ? `${caption}\n${src}` : src); return 'link'; } catch {} }
    return '';
  }
}

/** ⬇️ Saves a photo to this device: its full image (fetched if only the thumbnail is here), named after its caption and date. */
export async function downloadPhoto(p: any) {
  const full = await fullPhoto(p);
  const src = full?.data || full?.url || full?.th;
  if (!src) return;
  const ext = /^data:image\/(png|webp|gif)/.exec(src)?.[1] || 'jpg';
  const name = `${String(full.caption || 'photo').replace(/[^\w\- ]+/g, '').trim().slice(0, 60) || 'photo'}-${full.date || ''}.${ext}`;
  let href = src, made = false;
  // a linked photo: downloaded through the browser when its site allows it, else opened in a new tab
  if (!src.startsWith('data:')) { try { const b = await (await fetch(src)).blob(); href = URL.createObjectURL(b); made = true; } catch { window.open(src, '_blank', 'noopener'); return; } }
  const a = document.createElement('a'); a.href = href; a.download = name; document.body.append(a); a.click(); a.remove();
  if (made) setTimeout(() => URL.revokeObjectURL(href), 4000);
}

/** Photos page: all photos (by album), or the Albums tab to rename albums and pick their cover photos. */
export function Photos() {
  const { S, setKey } = useStore();
  const [tab, setTab] = useState<string>('photos');
  const pScope = useScope();
  // 🏢 each business and current job its own tab (not in 👤 Personal mode): its photos, new ones filed under it
  const { list } = useStore();
  const t0 = new Date().toISOString().slice(0, 10);
  const works: [string, string][] = pScope === 'life' ? [] : [
    ...list('biz').filter((b: any) => !['Closed', 'Sold'].includes(b.status) && !b.noTab).map((b: any) => [String(b.id), `🏢 ${b.name || 'Business'}`] as [string, string]),
    ...list('wk').filter((j: any) => !j.end || j.end >= t0).map((j: any) => [`wk:${j.id}`, `🏢 ${jobLabel(j).replace(/^💼 /, '')}`] as [string, string]),
  ];
  const bizTab = tab.startsWith('b:') && works.some(([k]) => `b:${k}` === tab) ? tab.slice(2) : '';
  const [openAlbum, setOpenAlbum] = useState('');
  const covers: Record<string, number> = S[COVERS_KEY] || {};
  const setCover = (photo: any) => setKey(COVERS_KEY, { ...covers, [photo.album]: photo.id });
  return (
    <>
      <div className="sub">
        <button className={tab === 'photos' ? 'on' : ''} onClick={() => setTab('photos')}>🖼️ Photos</button>
        <button className={tab === 'albums' ? 'on' : ''} onClick={() => setTab('albums')}>📁 Albums</button>
        {pScope === 'work' ? <button className={tab === 'social' ? 'on' : ''} onClick={() => setTab('social')}>📣 Social media</button> : null}
        {works.map(([k, l]) => <button key={k} className={tab === `b:${k}` ? 'on' : ''} onClick={() => setTab(`b:${k}`)}>{l}</button>)}
      </div>
      {bizTab ? <Gallery key={`b:${bizTab}`} biz={bizTab} /> : tab === 'social' && pScope === 'work' ? <Gallery key="social" social /> : tab === 'albums'
        ? <Albums covers={covers} setCovers={(c) => setKey(COVERS_KEY, c)} saved={S[ALBUMS_KEY] || []} setSaved={(l) => setKey(ALBUMS_KEY, l)} onOpen={(a) => { setOpenAlbum(a); setTab('photos'); }} />
        : <Gallery key={openAlbum} startAlbum={openAlbum} onCover={setCover} />}
    </>
  );
}

/** Album cards: cover, photo count and dates; rename an album or choose its cover. */
function Albums({ covers, setCovers, saved, setSaved, onOpen }: {
  covers: Record<string, number>; setCovers: (c: Record<string, number>) => void; saved: string[]; setSaved: (l: string[]) => void; onOpen: (album: string) => void;
}) {
  const { photos: everyPhoto, reload } = usePhotos();
  const { setKey } = useStore();
  const scope = useScope();
  // 👤 / 💼 the switch: only this side's photos and albums
  const photos = everyPhoto === null ? null : everyPhoto.filter((x) => photoInScope(x, scope));
  const [renaming, setRenaming] = useState('');
  const [name, setName] = useState('');
  const [picking, setPicking] = useState('');
  const [err, setErr] = useState('');
  const [newName, setNewName] = useState<string | null>(null);
  if (photos === null) return <Empty>Loading albums…</Empty>;
  const albums = [...new Set([...photos.map((x) => x.album), ...(scope === 'work' ? [] : saved)])].sort();
  const inAlbum = (a: string) => photos.filter((x) => x.album === a).sort(photoOrder);
  const coverOf = (a: string) => { const ps = inAlbum(a); return ps.find((x) => x.id === covers[a]) || ps[0]; };

  const rename = async (from: string) => {
    const to = name.trim();
    if (!to || to === from) { setRenaming(''); return; }
    if (albums.includes(to) && !confirm(`An album called “${to}” already exists. Move all photos from “${from}” into it?`)) return;
    const movingPhotos = inAlbum(from);
    const edited = new Date().toISOString();
    for (const x of movingPhotos) await photoDB.put({ ...x, album: to, edited });
    setKey(ALBUM_ORDER_KEY, (orders: AlbumPhotoOrders = {}) => {
      const sourceKey = `album:${from}`, targetKey = `album:${to}`;
      const source = orders[sourceKey] || [], target = orders[targetKey] || [];
      if (!source.length && !target.length) return orders;
      const movingIds = new Set(movingPhotos.map((photo) => photo.id));
      const remaining = source.filter((id) => !movingIds.has(id));
      const next = { ...orders, [targetKey]: [...new Set([...target, ...inAlbum(to).map((photo) => photo.id), ...albumPhotoOrder(movingPhotos, source).map((photo) => photo.id)])] };
      if (remaining.length) next[sourceKey] = remaining; else delete next[sourceKey];
      return next;
    });
    if (saved.includes(from)) setSaved([...new Set(saved.map((a) => (a === from ? to : a)))]);
    const next = { ...covers };
    if (next[from] && !next[to]) next[to] = next[from];
    delete next[from];
    setCovers(next);
    setRenaming('');
    setErr('');
    await reload();
  };
  const choose = (a: string, id?: number) => {
    const next = { ...covers };
    if (id) next[a] = id; else delete next[a];
    setCovers(next);
    setPicking('');
  };
  const pickAlbum = picking ? inAlbum(picking) : [];
  const create = () => {
    const n = (newName || '').trim();
    if (!n) return setErr('Type a name for the new album.');
    if (albums.some((a) => a.toLowerCase() === n.toLowerCase())) return setErr(`There's already an album called “${n}”.`);
    setSaved([...saved, n]);
    setNewName(null);
    setErr('');
  };

  return (
    <>
      <div className="albc-new">
        {newName === null ? (
          <button className="btn" onClick={() => { setNewName(''); setErr(''); }}>＋ New album</button>
        ) : (
          <form className="albc-ren" onSubmit={(e) => { e.preventDefault(); create(); }}>
            <input autoFocus value={newName} placeholder="Album name, e.g. Goa trip 2026" onChange={(e) => setNewName(e.target.value)} aria-label="New album name" onKeyDown={(e) => e.key === 'Escape' && setNewName(null)} />
            <button className="btn">Create</button>
            <button type="button" className="fclear" onClick={() => { setNewName(null); setErr(''); }}>Cancel</button>
          </form>
        )}
      </div>
      {err ? <p style={{ color: 'var(--rd)' }}>{err}</p> : null}
      {!albums.length ? <Empty>No albums yet — create one above, or add photos with an album name in the Photos tab.</Empty> : null}
      <div className="albg">
        {albums.map((a) => {
          const ps = inAlbum(a), c = coverOf(a), fixed = a === PASSPORT_ALBUM;
          return (
            <div key={a} className="card albc">
              <button className="albc-cov" title={`Open “${a}”`} onClick={() => onOpen(a)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {c ? <img src={c.th || c.data || c.url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : <span className="albc-empty">📁</span>}
              </button>
              {renaming === a ? (
                <form className="albc-ren" onSubmit={(e) => { e.preventDefault(); rename(a); }}>
                  <input autoFocus value={name} onChange={(e) => setName(e.target.value)} aria-label="Album name" onKeyDown={(e) => e.key === 'Escape' && setRenaming('')} />
                  <button className="btn">Save</button>
                  <button type="button" className="fclear" onClick={() => setRenaming('')}>Cancel</button>
                </form>
              ) : (
                <h4>📁 {a}</h4>
              )}
              <small className="mu">{ps.length} photo{ps.length === 1 ? '' : 's'}{ps.length ? ` · ${fmtDate(ps[ps.length - 1].date)}${ps.length > 1 ? ` – ${fmtDate(ps[0].date)}` : ''}` : ''}</small>
              <div className="albc-act">
                <button className="fclear" onClick={() => onOpen(a)}>👁️ Open</button>
                <button className="fclear" disabled={fixed} title={fixed ? 'Used by Docs › Passport-size Photos, so it keeps its name' : 'Rename album'} onClick={() => { setRenaming(a); setName(a); }}>✏️ Rename</button>
                <button className="fclear" disabled={!ps.length} title={ps.length ? 'Choose the cover photo' : 'Add photos first'} onClick={() => setPicking(a)}>🖼️ Cover</button>
                {!ps.length ? <button className="fclear" title="Delete this empty album" onClick={() => setSaved(saved.filter((x) => x !== a))}>✕ Delete</button> : null}
              </div>
            </div>
          );
        })}
      </div>
      {picking ? (
        <div className="modal-bg" onClick={() => setPicking('')}>
          <div className="modal wide" role="dialog" aria-modal="true" aria-labelledby="cov-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="cov-title">Choose a cover for “{picking}”</h3>
            <p className="mu">Click a photo to use it as the album cover.</p>
            <div className="pg">
              {pickAlbum.map((x) => (
                <button key={x.id} className={'th' + (coverOf(picking)?.id === x.id ? ' on' : '')} onClick={() => choose(picking, x.id)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={x.th || x.data || x.url} alt={x.caption} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
                  <span>{coverOf(picking)?.id === x.id ? '✓ Cover' : x.caption || fmtDate(x.date)}</span>
                </button>
              ))}
            </div>
            <div className="modal-act" style={{ marginTop: 14 }}>
              {covers[picking] ? <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => choose(picking)}>Use newest photo</button> : null}
              <button className="btn" onClick={() => setPicking('')}>Done</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
export const PassportPhotos = () => <Gallery fixedAlbum={PASSPORT_ALBUM} />;

/** 📣 Marketing › Social media (and Photos › Social media in Work mode): content saved for posting. */
export const SocialMedia = ({ biz }: { biz?: string }) => <Gallery social biz={biz} />;
