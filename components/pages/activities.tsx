'use client';
import { FormEvent, useContext, useState, useEffect, useRef } from 'react';
import { useStore } from '@/lib/store';
import { useScope } from '@/lib/scope';
import { activities, activityDetailChanges, activityNamed, Activity, actLists, applyToSchedules, Change, norm, roleActivityNames, updateRoleActivityNames } from '@/lib/activityList';
import { ACTIVITY_USING, ASSIGNED_TO, C, RECUR } from '@/lib/config';
import { Card, Empty, FullView, Popup, Stat, Stats, useScopedList } from '../ui';
import { AttImg, CheckPhoto, copyAtt, findInList, fmtMinsShort, Hint, linkedItems, LinksInput, RefMany, takeFindInList } from '../Crud';
import { InlineTableCell } from '../crud/InlineTableCell';
import { NavCtx } from './home';
import { PROD_CATS_KEY, prodCatNames, prodLabel } from '@/lib/categories';
import { habLink, RUN_KEY, scheduleMainTimerMatches, scheduleTimerMatches, schLink, schPlanMins, schSubLink, startTimerFor, startTimerForHabit } from '@/lib/timerCore';
import { notesFromTemplate } from '@/lib/notesTemplate';
import { cleanHtml, runTool, stampOnAt, TOOLBAR } from './planner';
import { activityMinutes, activitySpendingLinks } from '@/lib/activitySpending';
import { fmtDate, moneyFine } from '@/lib/util';
import { budFamily, budgetOf } from './finance';

const OPEN: Record<string, [string, string]> = { sch: ['sched', 'ideal'], schi: ['sched', 'ideal'], scho: ['sched', 'ideal'], scha: ['sched', 'ideal'], schs: ['sched', 'ideal'], schos: ['sched', 'ideal'], hab: ['habits', 'x'], sk: ['study', 'sk'] };
const placesField = C.sch.f.find((field) => field.n === 'plc')!;
const businessField = { ...C.role.f.find((field) => field.n === 'biz')!, search: true };
const rolesField = { ...C.role.f.find((field) => field.n === 'reportsTo')!, n: 'roles', l: 'Roles / designations', many: true, none: 'No roles yet', rimg: 'photo' };
type RoleChanges = { added: string[]; removed: string[] };
type ActivityChanges = Change & { inWords?: boolean };

const linkedActivityWord = (words: any[], key: string) =>
  key ? words.find((word) => norm(word.activityKey) === key) : undefined;

/**
 * 🧩 Lists › Activity list: saved activities and activities from schedules and habits, grouped by name.
 */
export function ActivityList() {
  const { list, add, patch, setKey, transaction, S, readOnly } = useStore();
  const listNow = useRef(list);
  listNow.current = list;
  const scoped = useScopedList();
  const scope = useScope();
  const cats = S[PROD_CATS_KEY] || [];
  const nav = useContext(NavCtx);
  const lists = actLists(scoped);
  const all = activities(lists);
  const rolesByActivity = new Map<string, { id: string; name: string }[]>();
  for (const role of list('role')) {
    for (const key of new Set(roleActivityNames(role.activities).map(norm))) {
      const roles = rolesByActivity.get(key) || [];
      roles.push({ id: String(role.id), name: role.name });
      rolesByActivity.set(key, roles);
    }
  }
  const roleBadges = (a: Activity) => rolesByActivity.get(a.key)?.map((role) =>
    <button type="button" className="tag" key={role.id} title={`Find ${role.name} in Roles`} onClick={() => {
      findInList('role', role.name);
      nav('lists', 'role');
    }}>🧑‍💼 {role.name}</button>);
  const rowsById = new Map(Object.entries(lists).map(([k, rows]) =>
    [k, new Map(rows.map((row) => [String(row.id), row]))] as const));
  const habitsBySchedule = new Map<string, any>();
  for (const habit of list('hab')) {
    if (habit.sch != null && !habit.arch && !habitsBySchedule.has(String(habit.sch))) {
      habitsBySchedule.set(String(habit.sch), habit);
    }
  }
  const run = S[RUN_KEY];
  const activityTimer = (a: Activity) => {
    let start: (() => void) | undefined;
    for (const { k, id, main } of a.uses) {
      const row = rowsById.get(k)?.get(String(id));
      if (!row) continue;
      const habit = k === 'hab' ? row : k !== 'act' && k !== 'sk' && main ? habitsBySchedule.get(String(id)) : undefined;
      if (habit && run?.todoId === habLink(habit)) {
        return <span className="mu" style={{ fontSize: 12 }}>⏺ Running</span>;
      }
      if (k === 'act') {
        const link = `act:${id}`;
        if (run?.todoId === link) return <span className="mu" style={{ fontSize: 12 }}>⏺ Running</span>;
        start ??= () => startTimerFor(row.name, row.cat, link, run, add, setKey, a.mins ?? 0);
      } else if (k === 'sk') {
        const link = `sk:${id}`;
        if (run?.todoId === link) return <span className="mu" style={{ fontSize: 12 }}>⏺ Running</span>;
        start ??= () => startTimerFor(row.title, 'Study', link, run, add, setKey, a.mins ?? 0);
      } else if (k === 'hab') {
        start ??= () => startTimerForHabit(row, run, add, setKey);
      } else if (main) {
        const link = schLink(k, row);
        if (scheduleMainTimerMatches(run, k, row)) {
          return <span className="mu" style={{ fontSize: 12 }}>⏺ Running</span>;
        }
        start ??= habit
          ? () => startTimerForHabit(habit, run, add, setKey)
          : () => startTimerFor(row.title, row.cat, link, run, add, setKey, schPlanMins(row));
      } else {
        const sub = row.sub.find((item: { t?: string } | null) => norm(item?.t) === a.key);
        if (!sub) continue;
        if (scheduleTimerMatches(run, k, row, sub.t)) {
          return <span className="mu" style={{ fontSize: 12 }}>⏺ Running</span>;
        }
        start ??= () => startTimerFor(`${String(row.title || '').trim()} › ${sub.t.trim()}`,
          sub.c || row.cat, schSubLink(k, row, sub.t), run, add, setKey);
      }
    }
    return start && !readOnly ? <button type="button" className="ttplay act-timer-button"
      title={`Start the timer on “${a.name}”`} aria-label={`Start the timer on ${a.name}`}
      onClick={(e) => { e.stopPropagation(); start(); }}>▶</button> : null;
  };
  const [q, setQ] = useState('');
  const [where, setWhere] = useState<'' | 'schedule' | 'hab' | 'many'>('');
  const [level, setLevel] = useState<'' | 'main' | 'sub'>('');
  const [view, setViewState] = useState<'gallery' | 'table' | 'list'>('list');
  const [edit, setEdit] = useState<Activity | null>(null);
  const [creating, setCreating] = useState(false);
  const [notesActivity, setNotesActivity] = useState<Activity | null>(null);
  const [openKey, setOpenKey] = useState('');
  const openActivity = all.find((activity) => activity.key === openKey);
  const activityName = (a: Activity) => <b><button className="lk act-page-link" type="button"
    aria-label={`Open ${a.name}`} onClick={() => setOpenKey(a.key)}>{a.name}</button></b>;
  const notesButton = (activity: Activity) => !readOnly || activity.notesHtml ? (
    <button type="button" className="x" title="Rebirth Notes" aria-label={`Rebirth Notes for ${activity.name}`}
      onClick={() => setNotesActivity(activity)}>📄</button>
  ) : null;
  const openEdit = (a: Activity) => setEdit({ ...a, uses: activityNamed(actLists(list), a.name)?.uses ?? a.uses });
  const usedIn = (a: Activity, source: 'schedule' | 'hab') =>
    a.uses.some((u) => source === 'schedule' ? u.k !== 'hab' && u.k !== 'act' && u.k !== 'sk' : u.k === 'hab');
  const actualUses = (a: Activity) => a.uses.filter((u) => u.k !== 'act');
  const shown = all.filter((a) => (!q.trim() || a.name.toLowerCase().includes(q.trim().toLowerCase()))
    && (!where || (where === 'many' ? actualUses(a).length > 1 : usedIn(a, where)))
    && (!level || a.uses.some((u) => u.main === (level === 'main'))));
  const count = (source: 'schedule' | 'hab') => all.filter((a) => usedIn(a, source)).length;

  useEffect(() => {
    try {
      const v = localStorage.getItem('lifemgr-view-activity');
      if (v === 'table' || v === 'gallery' || v === 'list') setViewState(v);
    } catch {}
  }, []);
  useEffect(() => {
    const take = () => {
      const target = takeFindInList('act');
      if (!target) return;
      setQ(target.text);
      setWhere('');
      setLevel('');
    };
    take();
    window.addEventListener('lm-find', take);
    return () => window.removeEventListener('lm-find', take);
  }, []);

  const setView = (v: 'gallery' | 'table' | 'list') => {
    setViewState(v);
    try { localStorage.setItem('lifemgr-view-activity', v); } catch {}
  };

  const saveRoles = (key: string, name: string, changes?: RoleChanges, renamed = false) => {
    for (const role of listNow.current('role')) {
      const id = String(role.id);
      const linked = changes?.added.includes(id) ? true : changes?.removed.includes(id) ? false : undefined;
      if (linked === undefined && !renamed) continue;
      const activities = updateRoleActivityNames(role.activities, key, name, linked);
      if (activities) patch('role', role.id, { activities, edited: new Date().toISOString() });
    }
  };
  const prepareWord = async (key: string, name: string, ch: ActivityChanges, activity?: Activity) => {
    const words = listNow.current('word');
    const linked = linkedActivityWord(words, key);
    if (ch.inWords === false) return linked ? {
      save: () => patch('word', linked.id, { activityKey: '', edited: new Date().toISOString() }),
    } : {};
    if (!linked && !ch.inWords) return {};

    const nextKey = norm(name);
    const starting = !linked;
    const renamed = !!activity && name !== activity.name;
    const word = linked || words.find((row) => norm(row.word) === nextKey);
    if ((word?.activityKey && word !== linked) || words.some((row) => row !== word
      && (norm(row.activityKey) === nextKey || ((starting || renamed) && norm(row.word) === nextKey)))) {
      return { error: `“${name}” already belongs to a different word or activity link.` };
    }

    const changes: Record<string, unknown> = {};
    if (starting || nextKey !== key) changes.activityKey = nextKey;
    if (starting || renamed) changes.word = name;
    for (const [field, target] of [['cat', 'area'], ['notes', 'notes'], ['why', 'why'], ['notesHtml', 'html'], ['notesTemplate', 'tpl']] as const) {
      if (ch[field] !== undefined) changes[target] = ch[field];
      else if (starting && !word?.[target] && activity?.[field]) changes[target] = activity[field];
    }
    if (changes.tpl && String(changes.tpl) !== String(word?.tpl ?? '') && (!word?.status || word.status === 'Not started')) {
      changes.status = 'Learning';
    }
    if (starting && word?.arch) changes.arch = false;

    const id = word?.id ?? Date.now();
    const photoChanged = ch.photo !== undefined && ch.photo !== (activity?.photo ?? null);
    const cover = ch.photo === undefined ? activity?.photo : ch.photo;
    if (photoChanged || (starting && cover)) {
      changes.photo = await copyAtt(cover, `word-${id}-photo`, word?.photo);
      changes.picTried = true;
    } else if (starting && !word?.photo) changes.picTried = true;
    const fields = Object.fromEntries(Object.entries(changes).filter(([field, value]) => word?.[field] !== value));
    return {
      save: () => {
        const stamp = new Date().toISOString();
        if (!word) add('word', { id, status: 'Not started', ...fields, created: stamp });
        else if (Object.keys(fields).length) patch('word', id, { ...fields, edited: stamp });
      },
    };
  };
  const saveActivity = async (key: string, ch: ActivityChanges, inBudget?: boolean, recurring?: string, roles?: RoleChanges) => {
    const activity = activityNamed(actLists(scoped), key) ?? activityNamed(actLists(listNow.current), key);
    if (!activity) return;
    const budgets = listNow.current('bud');
    const linked = budgets.find((budget) => budget.activityKey === key);
    const syncBudget = inBudget ?? Boolean(linked && linked.activitySync !== false);
    const nextKey = norm(ch.name ?? activity.name);
    if ((syncBudget || linked) && budgets.some((budget) => budget !== linked && budget.activityKey === nextKey)) {
      throw new Error('That activity already has a budget item.');
    }
    const word = await prepareWord(key, ch.name ?? activity.name, ch, activity);
    if (word.error) return word.error;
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
      if (k === 'hab' || k === 'act' || k === 'sk') continue;
      for (const r of rows.filter((x) => norm(x.title) === key)) {
        photos.set(`${k}|${r.id}`, await own(k, r));
      }
    }
    const itemPhoto = !ch.photo ? null : ch.photo.url || String(ch.photo.id || '').startsWith('chk-') ? ch.photo : await copyAtt(ch.photo, `chk-${Date.now()}`);
    const habits = await Promise.all(listNow.current('hab').filter((h) => !h.arch && norm(h.name) === key)
      .map(async (h) => ({ id: h.id, photo: ch.photo === undefined ? undefined : await own('hab', h) })));
    const saved = await Promise.all(listNow.current('act').filter((row) => norm(row.name) === key)
      .map(async (row) => ({ id: row.id, photo: ch.photo === undefined ? undefined : await own('act', row) })));
    const skills = await Promise.all(listNow.current('sk').filter((row) => !row.arch && norm(row.title) === key)
      .map(async (row) => ({ id: row.id, photo: ch.photo === undefined ? undefined : await own('sk', row) })));
    const current = actLists(listNow.current);
    const lists = applyToSchedules(current, key, ch, (k, r) => photos.has(`${k}|${r.id}`) ? photos.get(`${k}|${r.id}`) : r.photo, itemPhoto);
    const save = () => {
      saveBudget();
      word.save?.();
      const renamed = ch.name !== undefined && ch.name !== activity.name;
      if (renamed || roles) saveRoles(key, ch.name ?? activity.name, roles, renamed);
      Object.entries(lists).forEach(([k, rows]) => rows.forEach((row, index) => {
        const before = current[k as keyof typeof current]?.[index];
        if (before && row !== before) patch(k, row.id, Object.fromEntries(Object.entries(row).filter(([field, value]) => value !== before[field])));
      }));
      for (const { id, photo } of habits) {
        patch('hab', id, { ...activityDetailChanges(ch), ...(ch.delegatable !== undefined ? { delegatable: ch.delegatable } : {}), ...(ch.name !== undefined ? { name: ch.name } : {}), ...(ch.mins !== undefined ? { minDur: ch.mins ?? '' } : {}), ...(ch.photo !== undefined ? { photo } : {}), ...(ch.notes !== undefined ? { notes: ch.notes } : {}), ...(ch.cat !== undefined ? { cat: ch.cat } : {}), edited: new Date().toISOString() });
      }
      for (const { id, photo } of saved) {
        patch('act', id, { ...activityDetailChanges(ch), ...(ch.delegatable !== undefined ? { delegatable: ch.delegatable } : {}), ...(ch.name !== undefined ? { name: ch.name } : {}), ...(ch.mins !== undefined ? { minDur: ch.mins ?? '' } : {}), ...(ch.photo !== undefined ? { photo } : {}), ...(ch.notes !== undefined ? { notes: ch.notes } : {}), ...(ch.cat !== undefined ? { cat: ch.cat } : {}), edited: new Date().toISOString() });
      }
      for (const { id, photo } of skills) {
        patch('sk', id, { ...activityDetailChanges(ch), ...(ch.delegatable !== undefined ? { delegatable: ch.delegatable } : {}), ...(ch.name !== undefined ? { title: ch.name } : {}), ...(ch.mins !== undefined ? { minDur: ch.mins ?? '' } : {}), ...(ch.photo !== undefined ? { photo } : {}), ...(ch.notes !== undefined ? { notes: ch.notes } : {}), ...(ch.cat !== undefined ? { cat: ch.cat } : {}), edited: new Date().toISOString() });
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
      if (next !== (value ?? (field === 'mins' ? null : ''))) return saveActivity(activity.key, { [field]: next });
    }}>{content}</InlineTableCell>;
  };

  const editedBudget = edit ? list('bud').find((budget) => budget.activityKey === edit.key)
    || list('bud').find((budget) => !budget.activityKey && edit.uses.some((use) => use.k === 'hab' && String(use.id) === String(budget.hab)))
    : undefined;

  return (
    <>
      <Hint>Save activities here or find them from your schedules, habits, and skills. Use ✏️ Edit to update an activity everywhere it’s used.</Hint>
      <Stats>
        <Stat l="🧩 Activities" v={all.filter((a) => a.uses.some((u) => u.main)).length} />
        <Stat l="↳ Sub-activities" v={all.filter((a) => a.uses.some((u) => !u.main)).length} />
        <Stat l="🔗 Used in more than one" v={all.filter((a) => actualUses(a).length > 1).length} />
        <Stat l="⏱️ With a duration" v={all.filter((a) => a.mins != null).length} />
        <Stat l="🖼️ With a photo" v={all.filter((a) => a.photo).length} />
      </Stats>
      <div className="filters" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '12px 0' }}>
        {!readOnly ? <button type="button" className="btn" onClick={() => setCreating(true)}>＋ New activity</button> : null}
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
      {!all.length ? <Empty>No activities yet.</Empty>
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
                <div key={a.key} className="card ccard act-timer-row" data-rid={a.key}>
                  {a.photo ? <AttImg att={a.photo} alt="" className="cph fit" /> : <div className="cph" aria-hidden="true">🧩</div>}
                  <div className="ccard-body">
                    {activityName(a)}<span className="tag">{a.delegatable ? 'Delegatable' : 'Non-delegatable'}</span>{' '}<LevelBadge a={a} />{a.cat ? <span className="tag" title="Life area"> {prodLabel(cats, a.cat)}</span> : null}{a.mins != null ? <span className="mu"> · ⏱️ {fmtMinsShort(a.mins)}</span> : null}
                    {' '}{activityTimer(a)}
                    {notesButton(a)}
                    {roleBadges(a)}
                    {a.why ? <span className="act-notes mu">💭 {a.why}</span> : null}
                    {a.notes ? <span className="act-notes mu">🗒️ {a.notes}</span> : null}
                    <span className="act-uses">
                      {actualUses(a).map((u) => <button key={`${u.k}-${u.id}-${u.main}`} type="button" className={'tag' + (u.main ? ' act-main-use' : '')} title={u.main ? 'The activity itself — open it' : 'A sub-activity of it — open it'} onClick={() => nav(...OPEN[u.k])}>{u.main ? '' : '↳ '}{u.where}</button>)}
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
                    <th>▶️ Timer</th>
                    <th>🧑‍💼 Roles</th>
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
                    <tr key={a.key} className="act-timer-row">
                      {tableCell(a, 'name', 'Activity', <>
                        <span className="act-pic">{a.photo ? <AttImg att={a.photo} alt="" className="logo" /> : <span aria-hidden="true">🧩</span>}</span>
                        {activityName(a)}
                        {!readOnly ? <button type="button" className="x name-edit" title="Edit everywhere" aria-label={`Edit ${a.name}`} onClick={() => openEdit(a)}>✏️</button> : null}
                      </>)}
                      <td>{activityTimer(a)}</td>
                      <td>{roleBadges(a) || '—'}</td>
                      {tableCell(a, 'delegatable', 'Delegatable', <span className="tag">{a.delegatable ? 'Delegatable' : 'Non-delegatable'}</span>)}
                      <td><LevelBadge a={a} /></td>
                      {tableCell(a, 'cat', 'Life area', a.cat ? <span className="tag">{prodLabel(cats, a.cat)}</span> : '—')}
                      {tableCell(a, 'mins', 'Duration', a.mins != null ? <span className="mu">⏱️ {fmtMinsShort(a.mins)}</span> : '—')}
                      {tableCell(a, 'why', 'Why', a.why ? <span className="act-notes mu">{a.why}</span> : '—')}
                      {tableCell(a, 'notes', 'Notes', a.notes ? <span className="act-notes mu">🗒️ {a.notes}</span> : '—')}
                      <td>
                        <span className="act-uses">
                          {actualUses(a).map((u) => <button key={`${u.k}-${u.id}-${u.main}`} type="button" className={'tag' + (u.main ? ' act-main-use' : '')} title={u.main ? 'The activity itself — open it' : 'A sub-activity of it — open it'} onClick={() => nav(...OPEN[u.k])}>{u.main ? '' : '↳ '}{u.where}</button>)}
                        </span>
                      </td>
                      <td className="ract" style={{ whiteSpace: 'nowrap' }}>{notesButton(a)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <ul className="actlist">
              {shown.map((a) => (
                <li key={a.key} className="act-timer-row">
                  <span className="act-pic">{a.photo ? <AttImg att={a.photo} alt="" className="logo" /> : <span aria-hidden="true">🧩</span>}</span>
                  <span className="act-main">
                    {activityName(a)}<span className="tag">{a.delegatable ? 'Delegatable' : 'Non-delegatable'}</span>{' '}<LevelBadge a={a} />{a.cat ? <span className="tag" title="Life area"> {prodLabel(cats, a.cat)}</span> : null}{a.mins != null ? <span className="mu"> · ⏱️ {fmtMinsShort(a.mins)}</span> : null}
                    {' '}{activityTimer(a)}
                    {notesButton(a)}
                    {roleBadges(a)}
                    {a.why ? <span className="act-notes mu">💭 {a.why}</span> : null}
                    {a.notes ? <span className="act-notes mu">🗒️ {a.notes}</span> : null}
                    <span className="act-uses">
                      {actualUses(a).map((u) => <button key={`${u.k}-${u.id}-${u.main}`} type="button" className={'tag' + (u.main ? ' act-main-use' : '')} title={u.main ? 'The activity itself — open it' : 'A sub-activity of it — open it'} onClick={() => nav(...OPEN[u.k])}>{u.main ? '' : '↳ '}{u.where}</button>)}
                    </span>
                  </span>
                  <button type="button" className="x" title="Edit everywhere" aria-label={`Edit ${a.name}`} onClick={() => openEdit(a)}>✏️</button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      {openActivity ? <ActivityPage activity={openActivity} onClose={() => setOpenKey('')} /> : null}
      {notesActivity ? <ActivityNotes activity={notesActivity} onClose={() => setNotesActivity(null)} onSave={async (notesHtml, notesTemplate) => {
        const error = await saveActivity(notesActivity.key, { notesHtml, notesTemplate });
        if (error) throw new Error(error);
        setNotesActivity(null);
      }} /> : null}
      {edit ? <EditActivity a={edit} roleIds={rolesByActivity.get(edit.key)?.map((role) => role.id)} cats={prodCatNames(cats)}
        catLabel={(c) => prodLabel(cats, c)} inWords={!!linkedActivityWord(list('word'), edit.key)}
        inBudget={editedBudget?.activityKey === edit.key && editedBudget?.activitySync !== false} recurring={editedBudget?.rec || ''} onClose={() => setEdit(null)}
        onSave={async (ch, inBudget, recurring, roles) => {
          const error = await saveActivity(edit.key, ch, inBudget, recurring, roles);
          if (error) return error;
          setEdit(null);
        }} /> : null}
      {creating ? <EditActivity create a={{ key: '', name: '', photo: null, mins: null, notes: '', delegatable: false, uses: [], share: scope === 'work' ? 'Work' : 'Personal' }}
        cats={prodCatNames(cats)} catLabel={(c) => prodLabel(cats, c)} inBudget={false} recurring="" onClose={() => setCreating(false)} onSave={async (ch, _budget, _recurring, roles) => {
          const name = ch.name!;
          if (activityNamed(actLists(listNow.current), name)) return 'An activity with that name already exists.';
          const id = Date.now();
          const word = await prepareWord('', name, ch);
          if (word.error) return word.error;
          const photo = ch.photo ? await copyAtt(ch.photo, `act-${id}-photo`) : null;
          if (activityNamed(actLists(listNow.current), name)) return 'An activity with that name already exists.';
          const save = () => {
            add('act', { id, name, minDur: ch.mins, photo, notes: ch.notes || '', cat: ch.cat || '',
              delegatable: ch.delegatable, ...activityDetailChanges(ch), share: ch.share || (scope === 'work' ? 'Work' : 'Personal'), created: new Date().toISOString() });
            if (roles) saveRoles(norm(name), name, roles);
            word.save?.();
          };
          if (transaction) transaction(save); else save();
          setQ(''); setWhere(''); setLevel(''); setCreating(false);
        }} /> : null}
    </>
  );
}

function ActivityPage({ activity, onClose }: { activity: Activity; onClose: () => void }) {
  const { list } = useStore();
  const nav = useContext(NavCtx);
  const scoped = useScopedList();
  const word = linkedActivityWord(list('word'), activity.key);
  const { matchesTime, habitIds, budgetIds } = activitySpendingLinks(activity, actLists(scoped));
  const budgets = list('bud');
  const linkedBudgets = budgets.filter((budget) => norm(budget.activityKey) === activity.key
    || habitIds.has(String(budget.hab)) || budgetIds.has(String(budget.id)));
  const expenseBudgetIds = new Set(linkedBudgets.flatMap((budget) => budFamily(budget, budgets)));
  const newestFirst = (a: any, b: any) => String(b.date || '').localeCompare(String(a.date || ''));
  const time = scoped('tt').filter(matchesTime).sort(newestFirst);
  const expenses = expenseBudgetIds.size ? scoped('exp')
    .filter((row) => expenseBudgetIds.has(String(budgetOf(row, budgets)?.id ?? ''))).sort(newestFirst) : [];
  return (
    <FullView title={activity.name} onClose={onClose} meta={word ? <button type="button" className="lk" onClick={() => {
      findInList('word', word.word);
      onClose();
      nav('study', 'word');
    }}>🔤 {word.word} in Words</button> : undefined}>
      {activity.photo ? <AttImg att={activity.photo} alt="" className="prj-cover" /> : null}
      <Stats>
        <Stat l="⏱️ Time spent" v={fmtMinsShort(time.reduce((total, row) => total + activityMinutes(row), 0))} s="Recorded time" />
        <Stat l="💸 Money spent" v={moneyFine(expenses.reduce((total, row) => total + (Number(row.amt) || 0), 0))} s="Expenses from linked budgets" />
      </Stats>
      <Card title="⏱️ Time entries">
        {time.length ? <div className="tw"><table>
          <thead><tr><th>Date</th><th>Entry</th><th>Duration</th></tr></thead>
          <tbody>{time.map((row) => <tr key={row.id}><td>{row.date ? fmtDate(row.date) : '—'}</td><td>{row.task}</td><td>{fmtMinsShort(activityMinutes(row))}</td></tr>)}</tbody>
        </table></div> : <Empty>No time recorded for this activity.</Empty>}
      </Card>
      <Card title="💸 Expenses">
        {expenses.length ? <div className="tw"><table>
          <thead><tr><th>Date</th><th>Expense</th><th>Amount</th></tr></thead>
          <tbody>{expenses.map((row) => <tr key={row.id}><td>{row.date ? fmtDate(row.date) : '—'}</td><td>{row.desc || budgetOf(row, budgets)?.name || 'Expense'}</td><td>{moneyFine(row.amt)}</td></tr>)}</tbody>
        </table></div> : <Empty>{linkedBudgets.length ? 'No expenses recorded for the linked budgets.' : 'Link a budget item to see expenses here.'}</Empty>}
      </Card>
    </FullView>
  );
}

function ActivityNotes({ activity, onClose, onSave }: { activity: Activity; onClose: () => void; onSave: (html: string, template: string) => Promise<void> }) {
  const { S, list, readOnly } = useStore();
  const templates = list('wtpl');
  const rebirth = templates.find((template) => norm(template.name) === 'rebirth notes')
    || templates.find((template) => norm(template.name) === 'rebirth');
  const defaultTemplate = templates.find((template) => template.def) || templates[0];
  const rebirthId = rebirth ? String(rebirth.id) : '';
  const initialTemplate = templates.some((template) => String(template.id) === activity.notesTemplate)
    ? activity.notesTemplate! : rebirthId;
  const [selected, setSelected] = useState(initialTemplate);
  const [applied, setApplied] = useState(initialTemplate);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const editor = useRef<HTMLDivElement>(null);
  const fromTemplate = (id: string) => {
    const template = templates.find((item) => String(item.id) === id);
    return cleanHtml(notesFromTemplate({ name: activity.name }, template?.html || defaultTemplate?.html || S.wordTemplate));
  };
  return (
    <Popup title={`📄 Rebirth Notes · ${activity.name}`} onClose={() => { if (!saving) onClose(); }} expandable>
      {!readOnly ? <div className="tb">
        {TOOLBAR.map(([command, label, title, arg]) => (
          <button key={title} type="button" className="tbb" data-tip={title} aria-label={title}
            onMouseDown={(event) => { event.preventDefault(); runTool(command, arg); }}>{label}</button>
        ))}
      </div> : null}
      <div className="ed rt" role="textbox" aria-label="Rebirth Notes" aria-multiline="true" aria-readonly={!!readOnly}
        contentEditable={!readOnly} suppressContentEditableWarning data-ph="Write about this activity…"
        ref={(element) => {
          editor.current = element;
          if (element && !element.dataset.init) {
            element.dataset.init = '1';
            element.innerHTML = activity.notesHtml === undefined ? fromTemplate(initialTemplate) : cleanHtml(activity.notesHtml);
          }
        }} onKeyDown={(event) => { if (!readOnly && editor.current) stampOnAt(event, editor.current); }} />
      {!readOnly ? <div className="modal-act">
        <select aria-label="Notes template" value={selected} onChange={(event) => setSelected(event.target.value)} style={{ width: 'auto' }}>
          {!rebirth ? <option value="">Rebirth Notes</option> : null}
          {templates.map((template) => <option key={template.id} value={String(template.id)}>{template.name}</option>)}
        </select>
        <button type="button" className="fclear" onClick={() => {
          if (editor.current) editor.current.innerHTML = fromTemplate(selected);
          setApplied(selected);
        }}>↺ Start from template</button>
        <button type="button" className="btn" disabled={saving} onClick={async () => {
          if (!editor.current || saving) return;
          setSaving(true);
          setError(false);
          try { await onSave(cleanHtml(editor.current.innerHTML), applied); }
          catch { setError(true); }
          finally { setSaving(false); }
        }}>{saving ? 'Saving…' : 'Save notes'}</button>
      </div> : null}
      {error ? <p role="alert">Could not save Rebirth Notes. Try again.</p> : null}
    </Popup>
  );
}

/** 🧩 Main activity, ↳ Sub-activity, or both (used as an activity somewhere and as a sub-activity elsewhere). */
export function LevelBadge({ a }: { a: Activity }) {
  const main = a.uses.some((u) => u.main), sub = a.uses.some((u) => !u.main);
  const [cls, label] = main && sub ? ['both', '🧩 Main + ↳ Sub'] : main ? ['main', '🧩 Main activity'] : ['sub', '↳ Sub-activity'];
  return <span className={`act-level ${cls}`} title={main && sub ? 'An activity in one place, a sub-activity in another' : main ? 'An activity in its own right' : 'A sub-activity of another activity or habit'}>{label}</span>;
}

function EditActivity({ a, cats, catLabel, inBudget, recurring, roleIds, inWords = false, onClose, onSave, create = false }: { a: Activity; cats: string[]; catLabel: (c: string) => string; inBudget: boolean; recurring: string; roleIds?: string[]; inWords?: boolean; onClose: () => void; onSave: (ch: ActivityChanges, inBudget?: boolean, recurring?: string, roles?: RoleChanges) => Promise<void | string>; create?: boolean }) {
  const { list } = useStore();
  const [name, setName] = useState(a.name);
  const [addToBudget, setAddToBudget] = useState(inBudget);
  const [addToWords, setAddToWords] = useState(inWords);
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
  const [error, setError] = useState('');
  const [initialRoles] = useState(() => roleIds || []);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    // Why and notes only sync when changed here, so each use can keep its own value.
    const data = new FormData(e.currentTarget);
    const selectedRoles = data.getAll('roles').map(String);
    const added = selectedRoles.filter((id) => !initialRoles.includes(id));
    const removed = initialRoles.filter((id) => !selectedRoles.includes(id));
    const relatedChanged = share !== initialShare;
    if (addToBudget && !RECUR.includes(paymentRecurring)) return;
    const diff = (field: string, initial?: string[]) => {
      const values = data.getAll(field).map(String).filter(Boolean);
      return JSON.stringify(values) === JSON.stringify(initial || []) ? undefined : values;
    };
    setSaving(true);
    setError('');
    try {
      const message = await onSave({
        delegatable, name: name.trim(), mins: mins.trim() && +mins > 0 ? +mins : null, photo,
        inWords: addToWords !== inWords ? addToWords : undefined,
        why: why.trim() !== (a.why || '') ? why.trim() : undefined,
        notes: notes.trim() !== a.notes ? notes.trim() : undefined,
        cat: cat !== (a.cat || '') ? cat : undefined,
        share: relatedChanged ? share : undefined,
        biz: relatedChanged ? (share === 'Personal' ? [] : data.getAll('biz').map(String)) : share !== 'Personal' ? diff('biz', a.biz) : undefined,
        plc: diff('plc', a.plc),
        deleg: diff('deleg', a.deleg),
        using: diff('uses', linkedItems(ACTIVITY_USING, a.using, list).map((item) => item.key)),
      }, addToBudget !== inBudget ? addToBudget : undefined,
      addToBudget && paymentRecurring !== recurring ? paymentRecurring : undefined,
      added.length || removed.length ? { added, removed } : undefined);
      if (message) setError(message);
    } catch {
      setError('Could not save activity. Try again.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <Popup title={create ? 'New activity' : `✏️ ${a.name}`} onClose={onClose}>
      <form onSubmit={submit} className="act-edit">
        <label>🧩 Name<input value={name} onChange={(e) => setName(e.target.value)} required autoFocus /></label>
        <label>👥 Related to<select value={share} onChange={(e) => setShare(e.target.value)}>{['Personal', 'Work', 'Both'].map((side) => <option key={side}>{side}</option>)}</select></label>
        {share !== 'Personal' ? <div className="mf"><span>🏢 Business or job</span><RefMany f={businessField} initial={a.biz || []} /></div> : null}
        <div className="mf"><span>🧑‍💼 Roles / designations</span><RefMany f={rolesField} initial={initialRoles} /></div>
        <div className="mf"><span>🤝 Assigned to <span className="field-mark required" aria-hidden="true">*</span></span><RefMany f={ASSIGNED_TO} initial={a.deleg || []} /></div>
        <label><span>🤝 Is delegatable?</span><input type="checkbox" checked={delegatable} onChange={(e) => setDelegatable(e.target.checked)} /></label>
        <label><span>🔤 Is it a word also?</span><input type="checkbox" name="inWords" checked={addToWords} onChange={(e) => setAddToWords(e.target.checked)} /></label>
        {!create ? <label><span>💰 Is it a budget also?</span><input name="inBudget" type="checkbox" checked={addToBudget} onChange={(e) => setAddToBudget(e.target.checked)} /></label> : null}
        {addToBudget ? <label>🔁 Payment recurring <span aria-hidden="true">*</span>
          <select name="paymentRecurring" required value={paymentRecurring} onChange={(e) => setPaymentRecurring(e.target.value)}>
            <option value="">Select payment frequency…</option>
            {RECUR.map((period) => <option key={period}>{period}</option>)}
          </select>
        </label> : null}
        <label>⏱️ Duration (min)<input type="text" inputMode="decimal" value={mins} onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value)) setMins(e.target.value); }} placeholder="e.g. 3" /></label>
        <label>🧩 Life area<select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">—</option>{[...new Set([...cats, ...(a.cat ? [a.cat] : [])])].map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}</select></label>
        <div className="mf"><span>🖼️ Photo</span> <CheckPhoto p={photo} onSet={(value) => setPhoto(value ?? null)} /></div>
        <div className="mf"><span>📍 Places</span><RefMany f={placesField} initial={a.plc || []} /></div>
        <div className="mf"><span>🧰 Using <span className="mu">(optional)</span></span><LinksInput f={ACTIVITY_USING} initial={a.using || []} /></div>
        <label className="fnotes"><span>💭 Why <span className="mu">(optional)</span></span><input name="why" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="To… e.g. start the day early" /></label>
        <label className="fnotes">🗒️ Notes <span className="mu">(optional)</span><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="How you do it, what you need, tips…" /></label>
        {a.uses.some((u) => u.k !== 'act') ? <p className="mu" style={{ margin: 0 }}>Updates {a.uses.filter((u) => u.k !== 'act').map((u) => (u.main ? '' : '↳ ') + u.where).join(', ')}.{a.uses.some((u) => u.main && u.k === 'sch') ? ' A 🗓️ Current schedule activity keeps its start and end time.' : ''}</p> : null}
        {error ? <p role="alert">{error}</p> : null}
        <div className="modal-act">
          <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={onClose}>Cancel</button>
          <button className="btn" disabled={saving}>{saving ? 'Saving…' : create ? 'Create activity' : 'Save changes'}</button>
        </div>
      </form>
    </Popup>
  );
}
