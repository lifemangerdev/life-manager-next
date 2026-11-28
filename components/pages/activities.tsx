'use client';
import { FormEvent, useContext, useState, useEffect } from 'react';
import { useStore } from '@/lib/store';
import { activities, Activity, actLists, applyToSchedules, Change } from '@/lib/activityList';
import { Card, Empty, Popup, Stat, Stats, useScopedList } from '../ui';
import { AttImg, CheckPhoto, copyAtt, fmtMinsShort, Hint } from '../Crud';
import { NavCtx } from './home';
import { PROD_CATS_KEY, prodCatNames, prodLabel } from '@/lib/categories';

const OPEN: Record<string, [string, string]> = { sch: ['sched', 'ideal'], schi: ['sched', 'ideal'], scho: ['sched', 'ideal'], scha: ['sched', 'ideal'], schs: ['sched', 'ideal'], schos: ['sched', 'ideal'], hab: ['habits', 'x'] };

/**
 * 🧩 Lists › Activity list: every activity and sub-activity of the Current and Ideal schedules and every habit and
 * sub-habit, once each, with where it's used. ✏️ changes its name, duration, photo and notes everywhere at once.
 */
export function ActivityList() {
  const { list, setKey, patch, S } = useStore();
  const scoped = useScopedList();
  const cats = S[PROD_CATS_KEY] || [];
  const nav = useContext(NavCtx);
  const lists = actLists(scoped);
  const all = activities(lists);
  const [q, setQ] = useState('');
  const [where, setWhere] = useState<'' | 'sch' | 'schi' | 'hab' | 'many'>('');
  const [level, setLevel] = useState<'' | 'main' | 'sub'>('');
  const [view, setViewState] = useState<'gallery' | 'table' | 'list'>('list');
  const [edit, setEdit] = useState<Activity | null>(null);
  const shown = all.filter((a) => (!q.trim() || a.name.toLowerCase().includes(q.trim().toLowerCase()))
    && (!where || (where === 'many' ? a.uses.length > 1 : a.uses.some((u) => (where === 'schi' ? u.k !== 'sch' && u.k !== 'hab' : u.k === where))))
    && (!level || a.uses.some((u) => u.main === (level === 'main'))));
  const count = (k: string) => all.filter((a) => a.uses.some((u) => (k === 'schi' ? u.k !== 'sch' && u.k !== 'hab' : u.k === k))).length;

  useEffect(() => {
    try {
      const v = localStorage.getItem('lifemgr-view-activity');
      if (v === 'table' || v === 'gallery' || v === 'list') setViewState(v);
    } catch {}
  }, []);

  const setView = (v: 'gallery' | 'table' | 'list') => {
    setViewState(v);
    try { localStorage.setItem('lifemgr-view-activity', v); } catch {}
  };

  return (
    <>
      <Hint>Every activity and sub-activity of your 🗓️ Current and ✨ Ideal schedules and every 🎯 habit and sub-habit, once each. ✏️ Edit changes its name, duration, photo and delegatability everywhere it’s used.</Hint>
      <Stats>
        <Stat l="🧩 Activities" v={all.filter((a) => a.uses.some((u) => u.main)).length} />
        <Stat l="↳ Sub-activities" v={all.filter((a) => a.uses.some((u) => !u.main)).length} />
        <Stat l="🔗 Used in more than one" v={all.filter((a) => a.uses.length > 1).length} />
        <Stat l="⏱️ With a duration" v={all.filter((a) => a.mins != null).length} />
        <Stat l="🖼️ With a photo" v={all.filter((a) => a.photo).length} />
      </Stats>
      <div className="filters" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '12px 0' }}>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 Search activities…" aria-label="Search activities" style={{ flex: '1 1 220px' }} />
        <div className="sub" role="group" aria-label="Where it's used">
          {([['', `All (${all.length})`], ['sch', `🗓️ Current (${count('sch')})`], ['schi', `✨ Ideal (${count('schi')})`], ['hab', `🎯 Habits (${count('hab')})`], ['many', '🔗 In several']] as const).map(([k, l]) => (
            <button key={k} type="button" className={where === k ? 'on' : ''} onClick={() => setWhere(k)}>{l}</button>
          ))}
        </div>
        <div className="sub" role="group" aria-label="Activities or sub-activities">
          {([['', 'Both'], ['main', '🧩 Activities'], ['sub', '↳ Sub-activities']] as const).map(([k, l]) => (
            <button key={k} type="button" className={level === k ? 'on' : ''} onClick={() => setLevel(k)}>{l}</button>
          ))}
        </div>
      </div>
      {!all.length ? <Empty>No sub-activities yet. Add some to a schedule activity’s ☑️ Sub, or add a sub-habit.</Empty>
      : !shown.length ? <Empty>Nothing matches.</Empty>
      : (
        <Card>
          <div className="vtog" role="group" aria-label="View">
            {([['gallery', '▦', 'Gallery'], ['table', '☰', 'Table'], ['list', '¶', 'List']] as const).map(([value, icon, label]) => (
              <button key={value} type="button" className={view === value ? 'on' : ''} aria-pressed={view === value} onClick={() => setView(value)}>{icon} {label}</button>
            ))}
          </div>
          {view === 'gallery' ? (
            <div className={'cgrid' + ' data-k=activity'}>
              {shown.map((a) => (
                <div key={a.key} className="card ccard" data-rid={a.key}>
                  <span className="act-pic">{a.photo ? <AttImg att={a.photo} alt="" className="logo" /> : <span aria-hidden="true">🧩</span>}</span>
                  <div className="ccard-body">
                    <b>{a.name}</b><span className="tag">{a.delegatable ? 'Delegatable' : 'Non-delegatable'}</span>{' '}<LevelBadge a={a} />{a.cat ? <span className="tag" title="Life area"> {prodLabel(cats, a.cat)}</span> : null}{a.mins != null ? <span className="mu"> · ⏱️ {fmtMinsShort(a.mins)}</span> : null}
                    {a.notes ? <span className="act-notes mu">🗒️ {a.notes}</span> : null}
                    <span className="act-uses">
                      {a.uses.map((u) => <button key={`${u.k}-${u.id}-${u.main}`} type="button" className={'tag' + (u.main ? ' act-main-use' : '')} title={u.main ? 'The activity itself — open it' : 'A sub-activity of it — open it'} onClick={() => nav(...OPEN[u.k])}>{u.main ? '' : '↳ '}{u.where}</button>)}
                    </span>
                  </div>
                  <button type="button" className="x" title="Edit everywhere" aria-label={`Edit ${a.name}`} onClick={() => setEdit(a)}>✏️</button>
                </div>
              ))}
            </div>
          ) : view === 'table' ? (
            <div className="card tw">
              <table>
                <thead>
                  <tr>
                    <th>🧩 Activity</th>
                    <th>🤝 Delegatable</th>
                    <th>🧭 Level</th>
                    <th>📂 Life area</th>
                    <th>⏱️ Duration</th>
                    <th>🗒️ Notes</th>
                    <th>🔗 Used in</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {shown.map((a) => (
                    <tr key={a.key}>
                      <td>
                        <span className="act-pic">{a.photo ? <AttImg att={a.photo} alt="" className="logo" /> : <span aria-hidden="true">🧩</span>}</span>
                        <b>{a.name}</b>
                        <button type="button" className="x name-edit" title="Edit everywhere" aria-label={`Edit ${a.name}`} onClick={() => setEdit(a)}>✏️</button>
                      </td>
                      <td><span className="tag">{a.delegatable ? 'Delegatable' : 'Non-delegatable'}</span></td>
                      <td><LevelBadge a={a} /></td>
                      <td>{a.cat ? <span className="tag" title="Life area"> {prodLabel(cats, a.cat)}</span> : null}</td>
                      <td>{a.mins != null ? <span className="mu"> · ⏱️ {fmtMinsShort(a.mins)}</span> : null}</td>
                      <td>{a.notes ? <span className="act-notes mu">🗒️ {a.notes}</span> : null}</td>
                      <td>
                        <span className="act-uses">
                          {a.uses.map((u) => <button key={`${u.k}-${u.id}-${u.main}`} type="button" className={'tag' + (u.main ? ' act-main-use' : '')} title={u.main ? 'The activity itself — open it' : 'A sub-activity of it — open it'} onClick={() => nav(...OPEN[u.k])}>{u.main ? '' : '↳ '}{u.where}</button>)}
                        </span>
                      </td>
                      <td className="ract" style={{ whiteSpace: 'nowrap' }} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <ul className="actlist">
              {shown.map((a) => (
                <li key={a.key}>
                  <span className="act-pic">{a.photo ? <AttImg att={a.photo} alt="" className="logo" /> : <span aria-hidden="true">🧩</span>}</span>
                  <span className="act-main">
                    <b>{a.name}</b><span className="tag">{a.delegatable ? 'Delegatable' : 'Non-delegatable'}</span>{' '}<LevelBadge a={a} />{a.cat ? <span className="tag" title="Life area"> {prodLabel(cats, a.cat)}</span> : null}{a.mins != null ? <span className="mu"> · ⏱️ {fmtMinsShort(a.mins)}</span> : null}
                    {a.notes ? <span className="act-notes mu">🗒️ {a.notes}</span> : null}
                    <span className="act-uses">
                      {a.uses.map((u) => <button key={`${u.k}-${u.id}-${u.main}`} type="button" className={'tag' + (u.main ? ' act-main-use' : '')} title={u.main ? 'The activity itself — open it' : 'A sub-activity of it — open it'} onClick={() => nav(...OPEN[u.k])}>{u.main ? '' : '↳ '}{u.where}</button>)}
                    </span>
                  </span>
                  <button type="button" className="x" title="Edit everywhere" aria-label={`Edit ${a.name}`} onClick={() => setEdit(a)}>✏️</button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      {edit ? <EditActivity a={edit} cats={prodCatNames(cats)} catLabel={(c) => prodLabel(cats, c)} onClose={() => setEdit(null)} onSave={async (ch: Change) => {
        // each activity / habit gets its own copy of the photo (so replacing one later doesn't take the others' with it);
        // Sub items share one, as linked sub-activities do
        const own = async (k: string, r: any) => (!ch.photo ? null : r.photo?.id && r.photo.id === ch.photo.id ? r.photo : await copyAtt(ch.photo, `${k}-${r.id}-photo`, r.photo));
        const photos = new Map<string, any>();
        for (const u of edit.uses.filter((x) => x.main && x.k !== 'hab')) {
          const r = list(u.k).find((x: any) => String(x.id) === String(u.id));
          if (r) photos.set(`${u.k}|${r.id}`, await own(u.k, r));
        }
        const itemPhoto = !ch.photo ? null : ch.photo.url || String(ch.photo.id || '').startsWith('chk-') ? ch.photo : await copyAtt(ch.photo, `chk-${Date.now()}`);
        const lists = applyToSchedules(actLists(list), edit.key, ch, (k, r) => photos.get(`${k}|${r.id}`) ?? r.photo, itemPhoto);
        Object.entries(lists).forEach(([k, rows]) => setKey(k, rows));
        for (const u of edit.uses.filter((x) => x.k === 'hab')) {
          const h = list('hab').find((x: any) => String(x.id) === String(u.id));
          if (h) patch('hab', h.id, { ...(ch.delegatable !== undefined ? { delegatable: ch.delegatable } : {}), name: ch.name, minDur: ch.mins ?? '', photo: await own('hab', h), ...(ch.notes !== undefined ? { notes: ch.notes } : {}), ...(ch.cat !== undefined ? { cat: ch.cat } : {}), edited: new Date().toISOString() });
        }
        setEdit(null);
      }} /> : null}
    </>
  );
}

/** 🧩 Main activity, ↳ Sub-activity, or both (used as an activity somewhere and as a sub-activity elsewhere). */
export function LevelBadge({ a }: { a: Activity }) {
  const main = a.uses.some((u) => u.main), sub = a.uses.some((u) => !u.main);
  const [cls, label] = main && sub ? ['both', '🧩 Main + ↳ Sub'] : main ? ['main', '🧩 Main activity'] : ['sub', '↳ Sub-activity'];
  return <span className={`act-level ${cls}`} title={main && sub ? 'An activity in one place, a sub-activity in another' : main ? 'An activity in its own right' : 'A sub-activity of another activity or habit'}>{label}</span>;
}

function EditActivity({ a, cats, catLabel, onClose, onSave }: { a: Activity; cats: string[]; catLabel: (c: string) => string; onClose: () => void; onSave: (ch: Change) => void }) {
  const [name, setName] = useState(a.name);
  const [mins, setMins] = useState(a.mins == null ? '' : String(a.mins));
  const [photo, setPhoto] = useState<any>(a.photo);
  const [notes, setNotes] = useState(a.notes || '');
  const [delegatable, setDelegatable] = useState(a.delegatable);
  const [cat, setCat] = useState(a.cat || '');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    // notes go everywhere only when changed here (each place keeps its own otherwise)
    onSave({ delegatable, name: name.trim(), mins: mins.trim() && +mins > 0 ? +mins : null, photo, ...(notes.trim() !== (a.notes || '') ? { notes: notes.trim() } : {}), ...(cat !== (a.cat || '') ? { cat } : {}) });
  };
  return (
    <Popup title={`✏️ ${a.name}`} onClose={onClose}>
      <form onSubmit={submit} className="act-edit">
        <label>🧩 Name<input value={name} onChange={(e) => setName(e.target.value)} required autoFocus /></label>
        <label><span>🤝 Is delegatable?</span><input type="checkbox" checked={delegatable} onChange={(e) => setDelegatable(e.target.checked)} /></label>
        <label>⏱️ Duration (min)<input type="text" inputMode="decimal" value={mins} onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value)) setMins(e.target.value); }} placeholder="e.g. 3" /></label>
        <label>🧩 Life area<select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">—</option>{[...new Set([...cats, ...(a.cat ? [a.cat] : [])])].map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}</select></label>
        <div className="mf"><span>🖼️ Photo</span> <CheckPhoto p={photo} onSet={setPhoto} /></div>
        <label className="fnotes">🗒️ Notes <span className="mu">(optional)</span><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="How you do it, what you need, tips…" /></label>
        <p className="mu" style={{ margin: 0 }}>Changes it in all {a.uses.length} place{a.uses.length === 1 ? '' : 's'}: {a.uses.map((u) => (u.main ? '' : '↳ ') + u.where).join(', ')}.{a.uses.some((u) => u.main && u.k === 'sch') ? ' A 🗓️ Current schedule activity keeps its start and end time.' : ''}</p>
        <div className="modal-act">
          <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={onClose}>Cancel</button>
          <button className="btn">Save everywhere</button>
        </div>
      </form>
    </Popup>
  );
}
