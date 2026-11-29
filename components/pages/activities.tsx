'use client';
import { FormEvent, useContext, useState, useEffect, useRef } from 'react';
import { useStore } from '@/lib/store';
import { activities, activityDetailChanges, activityNamed, Activity, actLists, applyToSchedules, Change, norm } from '@/lib/activityList';
import { ACTIVITY_USING, C, RECUR } from '@/lib/config';
import { Card, Empty, Popup, Stat, Stats, useScopedList } from '../ui';
import { AttImg, CheckPhoto, copyAtt, fmtMinsShort, Hint, linkedItems, LinksInput, RefMany } from '../Crud';
import { InlineTableCell } from '../crud/InlineTableCell';
import { NavCtx } from './home';
import { PROD_CATS_KEY, prodCatNames, prodLabel } from '@/lib/categories';

const OPEN: Record<string, [string, string]> = { sch: ['sched', 'ideal'], schi: ['sched', 'ideal'], scho: ['sched', 'ideal'], scha: ['sched', 'ideal'], schs: ['sched', 'ideal'], schos: ['sched', 'ideal'], hab: ['habits', 'x'] };
const placesField = C.sch.f.find((field) => field.n === 'plc')!;
const businessField = { ...C.role.f.find((field) => field.n === 'biz')!, search: true };

/**
 * 🧩 Lists › Activity list: every activity and sub-activity of the Current and Ideal schedules and every habit and
 * sub-habit, once each, with where it's used.
 */
export function ActivityList() {
  const { list, add, patch, transaction, S, readOnly } = useStore();
  const listNow = useRef(list);
  listNow.current = list;
  const scoped = useScopedList();
  const cats = S[PROD_CATS_KEY] || [];
  const nav = useContext(NavCtx);
  const lists = actLists(scoped);
  const all = activities(lists);
  const [q, setQ] = useState('');
  const [where, setWhere] = useState<'' | 'schedule' | 'hab' | 'many'>('');
  const [level, setLevel] = useState<'' | 'main' | 'sub'>('');
  const [view, setViewState] = useState<'gallery' | 'table' | 'list'>('list');
  const [edit, setEdit] = useState<Activity | null>(null);
  const openEdit = (a: Activity) => setEdit({ ...a, uses: activityNamed(actLists(list), a.name)?.uses ?? a.uses });
  const usedIn = (a: Activity, source: 'schedule' | 'hab') =>
    a.uses.some((u) => source === 'schedule' ? u.k !== 'hab' : u.k === 'hab');
  const shown = all.filter((a) => (!q.trim() || a.name.toLowerCase().includes(q.trim().toLowerCase()))
    && (!where || (where === 'many' ? a.uses.length > 1 : usedIn(a, where)))
    && (!level || a.uses.some((u) => u.main === (level === 'main'))));
  const count = (source: 'schedule' | 'hab') => all.filter((a) => usedIn(a, source)).length;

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

  const saveActivity = async (key: string, ch: Change, inBudget?: boolean, recurring?: string) => {
    const activity = activityNamed(actLists(scoped), key) ?? activityNamed(actLists(listNow.current), key);
    if (!activity) return;
    const budgets = listNow.current('bud');
    const linked = budgets.find((budget) => budget.activityKey === key);
    const syncBudget = inBudget ?? Boolean(linked && linked.activitySync !== false);
    const nextKey = norm(ch.name ?? activity.name);
    if ((syncBudget || linked) && budgets.some((budget) => budget !== linked && budget.activityKey === nextKey)) {
      throw new Error('That activity already has a budget item.');
    }
    const habitIds = new Set(activity.uses.filter((use) => use.k === 'hab').map((use) => String(use.id)));
    const habitBudget = syncBudget && !linked
      ? budgets.find((budget) => !budget.activityKey && habitIds.has(String(budget.hab)))
      : undefined;
    const budget = linked || habitBudget;
    const budgetId = budget?.id ?? Date.now();
    const startSync = syncBudget && (!linked || linked.activitySync === false);
    const fields = startSync ? { ...activity, ...Object.fromEntries(Object.entries(ch).filter(([, value]) => value !== undefined)) } : ch;
    const share = fields.share || (fields.biz?.length ? 'Work' : 'Personal');
    const copyCover = syncBudget && ((ch.photo !== undefined && ch.photo !== activity.photo) || (startSync && fields.photo));
    const cover = copyCover ? await copyAtt(fields.photo, `bud-${budgetId}-photo`, budget?.photo) : undefined;
    const saveBudget = () => {
      if (!syncBudget) {
        if (linked && (inBudget === false || nextKey !== key)) patch('bud', linked.id, { activityKey: nextKey, activitySync: false });
        return;
      }
      const changes = {
        activityKey: nextKey,
        activitySync: true,
        ...(recurring ? { rec: recurring } : {}),
        ...(fields.name !== undefined ? { name: fields.name } : {}),
        ...(fields.cat !== undefined ? { area: fields.cat } : {}),
        ...(fields.notes !== undefined ? { notes: fields.notes } : {}),
        ...(fields.plc !== undefined ? { plc: fields.plc[0] || '' } : {}),
        ...(fields.share !== undefined || startSync ? { share } : {}),
        ...(fields.biz !== undefined || startSync ? { biz: share === 'Personal' ? [] : fields.biz || [] } : {}),
        ...(cover !== undefined ? { photo: cover } : {}),
      };
      if (!budget) {
        add('bud', { id: budgetId, kind: 'Service', nw: 'Need', qty: '1', ...changes, created: new Date().toISOString() });
        return;
      }
      const changed = Object.fromEntries(Object.entries(changes).filter(([field, value]) => JSON.stringify(budget[field]) !== JSON.stringify(value)));
      if (Object.keys(changed).length) patch('bud', budgetId, { ...changed, edited: new Date().toISOString() });
    };

    // each activity / habit gets its own copy of the photo (so replacing one later doesn't take the others' with it);
    // Sub items share one, as linked sub-activities do
    const own = async (k: string, r: any) => (!ch.photo ? null : r.photo?.id && r.photo.id === ch.photo.id ? r.photo : await copyAtt(ch.photo, `${k}-${r.id}-photo`, r.photo));
    const photos = new Map<string, any>();
    const originals = actLists(list);
    if (ch.photo !== undefined) for (const [k, rows] of Object.entries(originals)) {
      if (k === 'hab') continue;
      for (const r of rows.filter((x) => norm(x.title) === key)) {
        photos.set(`${k}|${r.id}`, await own(k, r));
      }
    }
    const itemPhoto = !ch.photo ? null : ch.photo.url || String(ch.photo.id || '').startsWith('chk-') ? ch.photo : await copyAtt(ch.photo, `chk-${Date.now()}`);
    const habits = await Promise.all(listNow.current('hab').filter((h) => !h.arch && norm(h.name) === key)
      .map(async (h) => ({ id: h.id, photo: ch.photo === undefined ? undefined : await own('hab', h) })));
    const current = actLists(listNow.current);
    const lists = applyToSchedules(current, key, ch, (k, r) => photos.has(`${k}|${r.id}`) ? photos.get(`${k}|${r.id}`) : r.photo, itemPhoto);
    const save = () => {
      saveBudget();
      Object.entries(lists).forEach(([k, rows]) => rows.forEach((row, index) => {
        const before = current[k as keyof typeof current]?.[index];
        if (before && row !== before) patch(k, row.id, Object.fromEntries(Object.entries(row).filter(([field, value]) => value !== before[field])));
      }));
      for (const { id, photo } of habits) {
        patch('hab', id, { ...activityDetailChanges(ch), ...(ch.delegatable !== undefined ? { delegatable: ch.delegatable } : {}), ...(ch.name !== undefined ? { name: ch.name } : {}), ...(ch.mins !== undefined ? { minDur: ch.mins ?? '' } : {}), ...(ch.photo !== undefined ? { photo } : {}), ...(ch.notes !== undefined ? { notes: ch.notes } : {}), ...(ch.cat !== undefined ? { cat: ch.cat } : {}), edited: new Date().toISOString() });
      }
    };
    if (transaction) transaction(save); else save();
  };
  const tableCell = (activity: Activity, field: 'name' | 'delegatable' | 'cat' | 'mins' | 'why' | 'notes', label: string, content: React.ReactNode) => {
    const value = activity[field];
    const choose = (current: string, options: [string, string][]) => <select name="value" aria-label={label} defaultValue={current} autoFocus>
      {options.map(([key, title]) => <option key={key} value={key}>{title}</option>)}
    </select>;
    const editor = field === 'delegatable' ? choose(value ? 'yes' : 'no', [['yes', 'Delegatable'], ['no', 'Non-delegatable']])
      : field === 'cat' ? choose(String(value || ''), [['', '—'], ...[...new Set([...prodCatNames(cats), ...(activity.cat ? [activity.cat] : [])])].map((name): [string, string] => [name, prodLabel(cats, name)])])
      : field === 'notes' ? <textarea name="value" aria-label={label} defaultValue={String(value ?? '')} autoFocus rows={3} />
      : <input name="value" aria-label={label} type={field === 'mins' ? 'number' : 'text'} min={field === 'mins' ? 0.01 : undefined}
          step={field === 'mins' ? 'any' : undefined} required={field === 'name'} defaultValue={String(value ?? '')} autoFocus />;
    return <InlineTableCell label={label} editor={editor} save={readOnly ? undefined : async (form) => {
      const raw = String(new FormData(form).get('value') || '').trim();
      if (field === 'name' && !raw) return 'Enter a name.';
      const next = field === 'mins' ? raw ? Number(raw) : null : field === 'delegatable' ? raw === 'yes' : raw;
      if (next !== (value ?? (field === 'mins' ? null : ''))) await saveActivity(activity.key, { [field]: next });
    }}>{content}</InlineTableCell>;
  };

  const editedBudget = edit ? list('bud').find((budget) => budget.activityKey === edit.key)
    || list('bud').find((budget) => !budget.activityKey && edit.uses.some((use) => use.k === 'hab' && String(use.id) === String(budget.hab)))
    : undefined;

  return (
    <>
      <Hint>Every activity and sub-activity from your schedules and habits, once each. Use ✏️ Edit to update its details everywhere it’s used.</Hint>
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
          {([['', `All (${all.length})`], ['schedule', `🗓️ Schedule (${count('schedule')})`], ['hab', `🎯 Habits (${count('hab')})`], ['many', '🔗 In several']] as const).map(([k, l]) => (
            <button key={k} type="button" className={where === k ? 'on' : ''} aria-pressed={where === k} onClick={() => setWhere(k)}>{l}</button>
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
            <div className="cgrid" data-k="activity">
              {shown.map((a) => (
                <div key={a.key} className="card ccard" data-rid={a.key}>
                  {a.photo ? <AttImg att={a.photo} alt="" className="cph fit" /> : <div className="cph" aria-hidden="true">🧩</div>}
                  <div className="ccard-body">
                    <b>{a.name}</b><span className="tag">{a.delegatable ? 'Delegatable' : 'Non-delegatable'}</span>{' '}<LevelBadge a={a} />{a.cat ? <span className="tag" title="Life area"> {prodLabel(cats, a.cat)}</span> : null}{a.mins != null ? <span className="mu"> · ⏱️ {fmtMinsShort(a.mins)}</span> : null}
                    {a.why ? <span className="act-notes mu">💭 {a.why}</span> : null}
                    {a.notes ? <span className="act-notes mu">🗒️ {a.notes}</span> : null}
                    <span className="act-uses">
                      {a.uses.map((u) => <button key={`${u.k}-${u.id}-${u.main}`} type="button" className={'tag' + (u.main ? ' act-main-use' : '')} title={u.main ? 'The activity itself — open it' : 'A sub-activity of it — open it'} onClick={() => nav(...OPEN[u.k])}>{u.main ? '' : '↳ '}{u.where}</button>)}
                    </span>
                  </div>
                  <button type="button" className="x" title="Edit everywhere" aria-label={`Edit ${a.name}`} onClick={() => openEdit(a)}>✏️</button>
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
                    <th>💭 Why</th>
                    <th>🗒️ Notes</th>
                    <th>🔗 Used in</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {shown.map((a) => (
                    <tr key={a.key}>
                      {tableCell(a, 'name', 'Activity', <>
                        <span className="act-pic">{a.photo ? <AttImg att={a.photo} alt="" className="logo" /> : <span aria-hidden="true">🧩</span>}</span>
                        <b>{a.name}</b>
                        {!readOnly ? <button type="button" className="x name-edit" title="Edit everywhere" aria-label={`Edit ${a.name}`} onClick={() => openEdit(a)}>✏️</button> : null}
                      </>)}
                      {tableCell(a, 'delegatable', 'Delegatable', <span className="tag">{a.delegatable ? 'Delegatable' : 'Non-delegatable'}</span>)}
                      <td><LevelBadge a={a} /></td>
                      {tableCell(a, 'cat', 'Life area', a.cat ? <span className="tag">{prodLabel(cats, a.cat)}</span> : '—')}
                      {tableCell(a, 'mins', 'Duration', a.mins != null ? <span className="mu">⏱️ {fmtMinsShort(a.mins)}</span> : '—')}
                      {tableCell(a, 'why', 'Why', a.why ? <span className="act-notes mu">{a.why}</span> : '—')}
                      {tableCell(a, 'notes', 'Notes', a.notes ? <span className="act-notes mu">🗒️ {a.notes}</span> : '—')}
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
                    {a.why ? <span className="act-notes mu">💭 {a.why}</span> : null}
                    {a.notes ? <span className="act-notes mu">🗒️ {a.notes}</span> : null}
                    <span className="act-uses">
                      {a.uses.map((u) => <button key={`${u.k}-${u.id}-${u.main}`} type="button" className={'tag' + (u.main ? ' act-main-use' : '')} title={u.main ? 'The activity itself — open it' : 'A sub-activity of it — open it'} onClick={() => nav(...OPEN[u.k])}>{u.main ? '' : '↳ '}{u.where}</button>)}
                    </span>
                  </span>
                  <button type="button" className="x" title="Edit everywhere" aria-label={`Edit ${a.name}`} onClick={() => openEdit(a)}>✏️</button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      {edit ? <EditActivity a={edit} cats={prodCatNames(cats)} catLabel={(c) => prodLabel(cats, c)} inBudget={editedBudget?.activityKey === edit.key && editedBudget?.activitySync !== false} recurring={editedBudget?.rec || ''} onClose={() => setEdit(null)} onSave={async (ch, inBudget, recurring) => { await saveActivity(edit.key, ch, inBudget, recurring); setEdit(null); }} /> : null}
    </>
  );
}

/** 🧩 Main activity, ↳ Sub-activity, or both (used as an activity somewhere and as a sub-activity elsewhere). */
export function LevelBadge({ a }: { a: Activity }) {
  const main = a.uses.some((u) => u.main), sub = a.uses.some((u) => !u.main);
  const [cls, label] = main && sub ? ['both', '🧩 Main + ↳ Sub'] : main ? ['main', '🧩 Main activity'] : ['sub', '↳ Sub-activity'];
  return <span className={`act-level ${cls}`} title={main && sub ? 'An activity in one place, a sub-activity in another' : main ? 'An activity in its own right' : 'A sub-activity of another activity or habit'}>{label}</span>;
}

function EditActivity({ a, cats, catLabel, inBudget, recurring, onClose, onSave }: { a: Activity; cats: string[]; catLabel: (c: string) => string; inBudget: boolean; recurring: string; onClose: () => void; onSave: (ch: Change, inBudget?: boolean, recurring?: string) => Promise<void> }) {
  const { list } = useStore();
  const [name, setName] = useState(a.name);
  const [addToBudget, setAddToBudget] = useState(inBudget);
  const [paymentRecurring, setPaymentRecurring] = useState(recurring);
  const [mins, setMins] = useState(a.mins == null ? '' : String(a.mins));
  const [photo, setPhoto] = useState<any>(a.photo);
  const [notes, setNotes] = useState(a.notes || '');
  const [why, setWhy] = useState(a.why || '');
  const [delegatable, setDelegatable] = useState(a.delegatable);
  const [cat, setCat] = useState(a.cat || '');
  const initialShare = a.share || (a.biz?.length ? 'Work' : 'Personal');
  const [share, setShare] = useState(initialShare);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    // Why and notes only sync when changed here, so each use can keep its own value.
    const data = new FormData(e.currentTarget);
    const relatedChanged = share !== initialShare;
    if (addToBudget && !RECUR.includes(paymentRecurring)) return;
    const diff = (field: string, initial?: string[]) => {
      const values = data.getAll(field).map(String).filter(Boolean);
      return JSON.stringify(values) === JSON.stringify(initial || []) ? undefined : values;
    };
    setSaving(true);
    setError(false);
    try {
      await onSave({
        delegatable, name: name.trim(), mins: mins.trim() && +mins > 0 ? +mins : null, photo,
        why: why.trim() !== (a.why || '') ? why.trim() : undefined,
        notes: notes.trim() !== a.notes ? notes.trim() : undefined,
        cat: cat !== (a.cat || '') ? cat : undefined,
        share: relatedChanged ? share : undefined,
        biz: relatedChanged ? (share === 'Personal' ? [] : data.getAll('biz').map(String)) : share !== 'Personal' ? diff('biz', a.biz) : undefined,
        plc: diff('plc', a.plc),
        using: diff('uses', linkedItems(ACTIVITY_USING, a.using, list).map((item) => item.key)),
      }, addToBudget !== inBudget ? addToBudget : undefined,
      addToBudget && paymentRecurring !== recurring ? paymentRecurring : undefined);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };
  return (
    <Popup title={`✏️ ${a.name}`} onClose={onClose}>
      <form onSubmit={submit} className="act-edit">
        <label>🧩 Name<input value={name} onChange={(e) => setName(e.target.value)} required autoFocus /></label>
        <label>👥 Related to<select value={share} onChange={(e) => setShare(e.target.value)}>{['Personal', 'Work', 'Both'].map((side) => <option key={side}>{side}</option>)}</select></label>
        {share !== 'Personal' ? <div className="mf"><span>🏢 Business or job</span><RefMany f={businessField} initial={a.biz || []} /></div> : null}
        <label><span>🤝 Is delegatable?</span><input type="checkbox" checked={delegatable} onChange={(e) => setDelegatable(e.target.checked)} /></label>
        <label><span>💰 Is it a budget also?</span><input name="inBudget" type="checkbox" checked={addToBudget} onChange={(e) => setAddToBudget(e.target.checked)} /></label>
        {addToBudget ? <label>🔁 Payment recurring <span aria-hidden="true">*</span>
          <select name="paymentRecurring" required value={paymentRecurring} onChange={(e) => setPaymentRecurring(e.target.value)}>
            <option value="">Select payment frequency…</option>
            {RECUR.map((period) => <option key={period}>{period}</option>)}
          </select>
        </label> : null}
        <label>⏱️ Duration (min)<input type="text" inputMode="decimal" value={mins} onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value)) setMins(e.target.value); }} placeholder="e.g. 3" /></label>
        <label>🧩 Life area<select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">—</option>{[...new Set([...cats, ...(a.cat ? [a.cat] : [])])].map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}</select></label>
        <div className="mf"><span>🖼️ Photo</span> <CheckPhoto p={photo} onSet={setPhoto} /></div>
        <div className="mf"><span>📍 Places</span><RefMany f={placesField} initial={a.plc || []} /></div>
        <div className="mf"><span>🧰 Using <span className="mu">(optional)</span></span><LinksInput f={ACTIVITY_USING} initial={a.using || []} /></div>
        <label className="fnotes"><span>💭 Why <span className="mu">(optional)</span></span><input name="why" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="To… e.g. start the day early" /></label>
        <label className="fnotes">🗒️ Notes <span className="mu">(optional)</span><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="How you do it, what you need, tips…" /></label>
        <p className="mu" style={{ margin: 0 }}>Changes it in all {a.uses.length} place{a.uses.length === 1 ? '' : 's'}: {a.uses.map((u) => (u.main ? '' : '↳ ') + u.where).join(', ')}.{a.uses.some((u) => u.main && u.k === 'sch') ? ' A 🗓️ Current schedule activity keeps its start and end time.' : ''}</p>
        {error ? <p role="alert">Could not save activity changes. Try again.</p> : null}
        <div className="modal-act">
          <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={onClose}>Cancel</button>
          <button className="btn" disabled={saving}>{saving ? 'Saving…' : 'Save everywhere'}</button>
        </div>
      </form>
    </Popup>
  );
}
