'use client';
import { FormEvent, type ReactNode, useContext, useState, useEffect, useRef } from 'react';
import { useStore } from '@/lib/store';
import { useScope } from '@/lib/scope';
import { useLocalPreference } from '@/lib/useLocalPreference';
import { activities, activityDetailChanges, activityNamed, activityRepeat, activityRepeatTargets, ACTIVITY_REPEATS, Activity, actLists, applyToSchedules, Change, norm, REMOVED_ACTIVITY_KEYS, roleActivityNames, updateRoleActivityNames, validActivityColor, withBudgetActivityDetails } from '@/lib/activityList';
import { ACTIVITY_USING, ASSIGNED_TO, C, delegIds, delegName, MONTH_WD, placeTitle, NTH, RECUR, REPEAT, type Field } from '@/lib/config';
import { ActivityColorDot } from '../ScheduleSentence';
import { TxCurve } from '../TxCurve';
import { ActivityDetailView, Card, Empty, Popup, Stat, Stats, useScopedList } from '../ui';
import { AttImg, CheckPhoto, checkItems, copyAtt, findInList, fmtMinsShort, Hint, linkedItems, LinksInput, RefMany, RichText, takeFindInList } from '../Crud';
import { InlineTableCell } from '../crud/InlineTableCell';
import { applyFilters, FilterBar, filterCount, refLabel } from '../crud/listTools';
import { NavCtx } from './home';
import { PROD_CATS_KEY, prodCatNames, prodLabel } from '@/lib/categories';
import { habLink, RUN_KEY, scheduleMainTimerMatches, scheduleTimerMatches, schLink, schPlanMins, schSubLink, startTimerFor, startTimerForHabit } from '@/lib/timerCore';
import { notesFromTemplate } from '@/lib/notesTemplate';
import { cleanHtml, runTool, stampOnAt, TOOLBAR } from './planner';
import { activityMinutes, activitySpendingLinks } from '@/lib/activitySpending';
import { fmtDate, moneyFine, weekDays } from '@/lib/util';
import { budFamily, budgetOf, periodRange } from './finance';

const OPEN: Record<string, [string, string]> = { sch: ['sched', 'ideal'], schi: ['sched', 'ideal'], scho: ['sched', 'ideal'], scha: ['sched', 'ideal'], schs: ['sched', 'ideal'], schos: ['sched', 'ideal'], schsn: ['sched', 'ideal'], scht: ['sched', 'ideal'], workScheduleActivity: ['sched', 'ideal'], hab: ['habits', 'x'], sk: ['study', 'sk'] };
const placesField = C.sch.f.find((field) => field.n === 'plc')!;
const businessField = { ...C.role.f.find((field) => field.n === 'biz')!, search: true };
const rolesField = { ...C.role.f.find((field) => field.n === 'reportsTo')!, n: 'roles', l: 'Roles / designations', many: true, none: 'No roles yet', rimg: 'photo' };
const ACTIVITY_FILTERS: Field[] = [
  { ...C.act.f.find((field) => field.n === 'cat')!, l: 'Life area', filter: true, split: 'Sub-area' },
  { ...rolesField, l: 'Role', ic: '🧑‍💼', filter: true },
  { ...ASSIGNED_TO, filter: true },
  { n: 'delegatable', l: 'Delegatable', ic: '🤝', t: 'checkbox' },
  { n: 'mins', l: 'Has duration', ic: '⏱️', t: 'checkbox' },
  { n: 'photo', l: 'Has photo', ic: '🖼️', t: 'checkbox' },
];
type RoleChanges = { added: string[]; removed: string[] };
type ActivityChanges = Change & { inWords?: boolean };

const linkedActivityWord = (words: any[], key: string) =>
  key ? words.find((word) => norm(word.activityKey) === key) : undefined;
const budgetForActivity = (budgets: any[], key: string) =>
  budgets.find((budget) => budget.activityKey === key && budget.activitySync !== false)
    ?? budgets.find((budget) => budget.activityKey === key);

function useActivityEdits(scoped: ReturnType<typeof useScopedList>) {
  const { list, add, patch, transaction } = useStore();
  const listNow = useRef(list);
  listNow.current = list;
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
    const found = activityNamed(actLists(scoped), key) ?? activityNamed(actLists(listNow.current), key);
    if (!found) return;
    const budgets = listNow.current('bud');
    const linked = budgetForActivity(budgets, key);
    const activity = withBudgetActivityDetails(found, linked);
    const syncBudget = inBudget ?? Boolean(linked && linked.activitySync !== false);
    const nextKey = norm(ch.name ?? activity.name);
    if (syncBudget && budgets.some((budget) => budget !== linked && budget.activitySync !== false && budget.activityKey === nextKey)) {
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
        ...(fields.name !== undefined && (startSync || fields.name !== activity.name) ? { name: fields.name } : {}),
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
    const repeat = ch.repeat;
    const repeatTargets = repeat ? activityRepeatTargets(current, key, repeat) : [];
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
      if (repeat) for (const { k, row } of repeatTargets) patch(k, row.id, { ...repeat, edited: new Date().toISOString() });
    };
    if (transaction) transaction(save); else save();
  };
  return { saveActivity, saveRoles, prepareWord };
}

const rolesForActivity = (roles: any[], key: string) =>
  roles.filter((role) => roleActivityNames(role.activities).some((name) => norm(name) === key));

function ExistingActivityEditor({ activity, onClose, save }: {
  activity: Activity; onClose: () => void; save: ReturnType<typeof useActivityEdits>['saveActivity'];
}) {
  const { S, list } = useStore();
  const cats = S[PROD_CATS_KEY] || [];
  const budget = budgetForActivity(list('bud'), activity.key)
    || list('bud').find((row) => !row.activityKey && activity.uses.some((use) => use.k === 'hab' && String(use.id) === String(row.hab)));
  const roles = rolesForActivity(list('role'), activity.key);
  return <EditActivity a={activity} roleIds={roles.map((role) => String(role.id))} cats={prodCatNames(cats)}
    catLabel={(category) => prodLabel(cats, category)} inWords={!!linkedActivityWord(list('word'), activity.key)}
    inBudget={budget?.activityKey === activity.key && budget?.activitySync !== false} recurring={budget?.rec || ''} onClose={onClose}
    onSave={async (changes, inBudget, recurring, roleChanges) => {
      const error = await save(activity.key, changes, inBudget, recurring, roleChanges);
      if (error) return error;
      onClose();
    }} />;
}

export function ActivityListEditPopup({ name, onClose }: { name: string; onClose: () => void }) {
  const { list, readOnly } = useStore();
  const scoped = useScopedList();
  const { saveActivity } = useActivityEdits(scoped);
  const [activity] = useState(() => {
    const all = activityNamed(actLists(list), name);
    const visible = activityNamed(actLists(scoped), name) ?? all;
    return visible ? withBudgetActivityDetails({ ...visible, uses: all?.uses ?? visible.uses },
      budgetForActivity(list('bud'), visible.key)) : null;
  });
  if (readOnly) return null;
  if (!activity) return <Popup title="Edit activity" onClose={onClose}><p>This activity is no longer available.</p></Popup>;
  return <ExistingActivityEditor activity={activity} onClose={onClose} save={saveActivity} />;
}

/**
 * 🧩 Lists › Activity list: saved activities and activities from schedules and habits, grouped by name.
 */
export function ActivityList() {
  const { list, add, del, setKey, transaction, S, readOnly } = useStore();
  const listNow = useRef(list);
  listNow.current = list;
  const scoped = useScopedList();
  const { saveActivity, saveRoles, prepareWord } = useActivityEdits(scoped);
  const scope = useScope();
  const cats = S[PROD_CATS_KEY] || [];
  const nav = useContext(NavCtx);
  const lists = actLists(scoped);
  const activityBudgets = new Map(scoped('bud').filter((budget) => budget.activityKey && budget.activitySync !== false)
    .map((budget) => [norm(budget.activityKey), budget]));
  const known = activities(lists).map((activity) => withBudgetActivityDetails(activity, activityBudgets.get(activity.key)));
  const removedKeys = new Set<string>(S[REMOVED_ACTIVITY_KEYS] || []);
  const all = known.filter((activity) => !removedKeys.has(activity.key));
  const removed = known.filter((activity) => removedKeys.has(activity.key));
  const rolesByActivity = new Map<string, { id: string; name: string }[]>();
  const rolesByAssignment = new Map<string, string>();
  for (const role of list('role')) {
    rolesByAssignment.set(`role:${role.id}`, norm(role.name));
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
    return start && !readOnly ? <button type="button" className="ttplay act-timer-button act-row-action"
      title={`Start the timer on “${a.name}”`} aria-label={`Start the timer on ${a.name}`}
      onClick={(e) => { e.stopPropagation(); start(); }}>▶</button> : null;
  };
  const [q, setQ] = useState('');
  const [where, setWhere] = useState<'' | 'schedule' | 'hab' | 'sk' | 'many'>('');
  const [level, setLevel] = useState<'' | 'main' | 'sub'>('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const activeFilters = filterCount(filters);
  const [view, setViewState] = useState<'gallery' | 'table' | 'list'>('list');
  const [noInfo, setNoInfo] = useLocalPreference('lifemgr-activity-noinfo', false);
  const [edit, setEdit] = useState<Activity | null>(null);
  const [creating, setCreating] = useState(false);
  const [notesActivity, setNotesActivity] = useState<Activity | null>(null);
  const [pendingRemoval, setPendingRemoval] = useState<Activity | null>(null);
  const [openKey, setOpenKey] = useState('');
  const [pendingDatabaseActivity, setPendingDatabaseActivity] = useState('');
  useEffect(() => {
    const receive = () => {
      const target = takeFindInList('act');
      if (target) setPendingDatabaseActivity(target.text);
    };
    receive();
    window.addEventListener('lm-find', receive);
    return () => window.removeEventListener('lm-find', receive);
  }, []);
  useEffect(() => {
    if (!pendingDatabaseActivity) return;
    const activity = all.find((entry) => entry.key === norm(pendingDatabaseActivity));
    if (activity) {
      setOpenKey(activity.key);
      setPendingDatabaseActivity('');
    }
  }, [all, pendingDatabaseActivity]);
  const openActivity = all.find((activity) => activity.key === openKey);
  const activityName = (a: Activity) => <b><button className="lk act-page-link" type="button"
    aria-label={`Open ${a.name}`} onClick={() => setOpenKey(a.key)}><ActivityColorDot value={a.activityColor} />{a.name}</button></b>;
  const notesButton = (activity: Activity) => !readOnly || activity.notesHtml ? (
    <button type="button" className="x" title="Rebirth Notes" aria-label={`Rebirth Notes for ${activity.name}`}
      onClick={() => setNotesActivity(activity)}>📄</button>
  ) : null;
  const openEdit = (a: Activity) => setEdit({ ...a, uses: activityNamed(actLists(list), a.name)?.uses ?? a.uses });
  const editFromSearch = useRef<(name: string) => void>(() => {});
  editFromSearch.current = (name) => {
    const activity = all.find((entry) => entry.key === norm(name));
    if (activity && !readOnly) openEdit(activity);
  };
  const usedIn = (a: Activity, source: 'schedule' | 'hab' | 'sk') =>
    a.uses.some((u) => source === 'schedule' ? u.k !== 'hab' && u.k !== 'act' && u.k !== 'sk' : u.k === source);
  const actualUses = (a: Activity) => a.uses.filter((u) => u.k !== 'act');
  const linkedOutsideList = (activity: Activity) => Boolean(
    activityNamed(actLists(listNow.current), activity.key)?.uses.some((use) => use.k !== 'act'),
  );
  const archiveActivity = (activity: Activity) => {
    setKey(REMOVED_ACTIVITY_KEYS, (keys: string[] = []) => [...new Set([...keys, activity.key])]);
  };
  const removeActivity = (activity: Activity) => {
    if (readOnly) return;
    if (linkedOutsideList(activity)) {
      archiveActivity(activity);
    } else {
      const removeSaved = () => activity.uses.forEach((use) => {
        if (use.k === 'act') del('act', use.id);
      });
      if (transaction) transaction(removeSaved); else removeSaved();
    }
    setPendingRemoval(null);
  };
  const editButton = (activity: Activity, table = false) => !readOnly ? (
    <button type="button" className={`x act-row-action${table ? ' name-edit' : ''}`} title="Edit everywhere"
      aria-label={`Edit ${activity.name}`} onClick={() => openEdit(activity)}>✏️</button>
  ) : null;
  const removalButtons = (activity: Activity) => !readOnly ? <>
    <button type="button" className="x act-row-action" title="Archive in Activity list" aria-label={`Archive ${activity.name}`}
      onClick={() => archiveActivity(activity)}>🗄️</button>
    <button type="button" className="x act-row-action" title="Delete from Activity list" aria-label={`Delete ${activity.name} from Activity list`}
      onClick={() => setPendingRemoval(activity)}>🗑️</button>
  </> : null;
  const usageLinks = (a: Activity) => (
    <span className="act-uses">
      {actualUses(a).map((u) => <button key={`${u.k}-${u.id}-${u.main}`} type="button" className={'tag' + (u.main ? ' act-main-use' : '')} title={u.main ? 'The activity itself — open it' : 'A sub-activity of it — open it'} onClick={() => nav(...OPEN[u.k])}>{u.main ? '' : '↳ '}{u.where}</button>)}
    </span>
  );
  const activityDetails = (a: Activity) => <>
    <span className="tag">{a.delegatable ? 'Delegatable' : 'Non-delegatable'}</span>{' '}
    <LevelBadge a={a} />
    {a.cat ? <span className="tag" title="Life area">{prodLabel(cats, a.cat)}</span> : null}
    {a.repeat || a.inheritedRepeat ? <span className="tag" title="Repeats">🔁 {(a.repeat || a.inheritedRepeat)?.rec}</span> : null}
    {a.mins != null ? <span className="mu"> · ⏱️ {fmtMinsShort(a.mins)}</span> : null}
  </>;
  const activityNotesAndLinks = (a: Activity) => <>
    {roleBadges(a)}
    {a.why ? <span className="act-notes mu">💭 {a.why}</span> : null}
    {a.notes ? <span className="act-notes mu">🗒️ {a.notes}</span> : null}
    {usageLinks(a)}
  </>;
  const needle = norm(q);
  // A single Activity list entry can have different assignees in each place it is used.
  const assigneesByActivity = new Map<string, string[]>();
  if (filtersOpen || activeFilters || needle) {
    for (const activity of all) {
      const assignees = activity.uses.flatMap(({ k, id, main }) => {
        const row = rowsById.get(k)?.get(String(id));
        if (main || k === 'hab') return delegIds(row?.deleg);
        if (!Array.isArray(row?.sub)) return [];
        return row.sub.flatMap((sub: any) => norm(sub?.t) === activity.key ? delegIds(sub.deleg ?? sub.g) : []);
      });
      assigneesByActivity.set(activity.key, [...new Set(assignees)]);
    }
  }
  const matchesSearch = (a: Activity) => !needle || a.key.includes(needle)
    || norm((a.repeat || a.inheritedRepeat)?.rec).includes(needle)
    || rolesByActivity.get(a.key)?.some(({ name }) => norm(name).includes(needle))
    || assigneesByActivity.get(a.key)?.some((id) => rolesByAssignment.get(id)?.includes(needle));
  const matching = all.filter((a) => matchesSearch(a)
    && (!where || (where === 'many' ? actualUses(a).length > 1 : usedIn(a, where)))
    && (!level || a.uses.some((u) => u.main === (level === 'main'))));
  const filterRows = (filtersOpen || activeFilters) ? all.map((activity) => ({
    ...activity, roles: rolesByActivity.get(activity.key)?.map(({ id }) => id) || [], deleg: assigneesByActivity.get(activity.key) || [],
  })) : [];
  const matchingKeys = activeFilters ? new Set(applyFilters(ACTIVITY_FILTERS, filterRows, filters, list, false).map((a) => a.key)) : null;
  const shown = matchingKeys ? matching.filter((a) => matchingKeys.has(a.key)) : matching;
  const count = (source: 'schedule' | 'hab' | 'sk') => all.filter((a) => usedIn(a, source)).length;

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
      setFilters({});
      if (target.intent === 'edit') editFromSearch.current(target.text);
    };
    take();
    window.addEventListener('lm-find', take);
    return () => window.removeEventListener('lm-find', take);
  }, []);

  const setView = (v: 'gallery' | 'table' | 'list') => {
    setViewState(v);
    try { localStorage.setItem('lifemgr-view-activity', v); } catch {}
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
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 Search activities, roles, or repeats…" aria-label="Search activities" style={{ flex: '1 1 220px' }} />
        <button type="button" className={'fclear' + (activeFilters ? ' set' : '')} aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>
          🔎 Filter{activeFilters ? ` (${activeFilters})` : ''}
        </button>
        <div className="sub" role="group" aria-label="Where it's used">
          {([['', `All (${all.length})`], ['schedule', `🗓️ Schedule (${count('schedule')})`], ['hab', `🎯 Habits (${count('hab')})`], ['sk', `🛠️ Skills (${count('sk')})`], ['many', '🔗 In several']] as const).map(([k, l]) => (
            <button key={k} type="button" className={where === k ? 'on' : ''} aria-pressed={where === k} onClick={() => setWhere(k)}>{l}</button>
          ))}
        </div>
        <div className="sub" role="group" aria-label="Activities or sub-activities">
          {([['', 'Both'], ['main', '🧩 Activities'], ['sub', '↳ Sub-activities']] as const).map(([k, l]) => (
            <button key={k} type="button" className={level === k ? 'on' : ''} onClick={() => setLevel(k)}>{l}</button>
          ))}
        </div>
      </div>
      {filtersOpen ? <FilterBar fields={ACTIVITY_FILTERS} rows={filterRows} flt={filters} setFlt={setFilters} shown={shown.length} done={false} /> : null}
      {!all.length ? <Empty>No activities yet.</Empty>
      : !shown.length ? <Empty>Nothing matches.</Empty>
      : (
        <Card>
          <div className="lctl">
            <button type="button" className={'fclear info-tog' + (noInfo ? '' : ' set')} aria-pressed={!noInfo}
              onClick={() => setNoInfo(!noInfo)} title={noInfo ? 'Show activity details' : 'Hide activity details'}>
              {noInfo ? 'ℹ️ Info off' : 'ℹ️ Info on'}
            </button>
            <div className="vtog" role="group" aria-label="View">
              {([['gallery', '▦', 'Gallery'], ['table', '☰', 'Table'], ['list', '¶', 'List']] as const).map(([value, icon, label]) => (
                <button key={value} type="button" className={view === value ? 'on' : ''} aria-pressed={view === value} onClick={() => setView(value)}>{icon} {label}</button>
              ))}
            </div>
          </div>
          {view === 'gallery' ? (
            <div className="cgrid" data-k="activity">
              {shown.map((a) => (
                <div key={a.key} className="card ccard act-timer-row" data-rid={a.key}>
                  {a.photo ? <AttImg att={a.photo} alt="" className="cph fit" /> : <div className="cph" aria-hidden="true">🧩</div>}
                  <div className="ccard-body">
                    {activityName(a)}
                    {!noInfo ? activityDetails(a) : null}
                    {' '}{activityTimer(a)}
                    {notesButton(a)}
                    {!noInfo ? activityNotesAndLinks(a) : null}
                  </div>
                  {!readOnly ? <div className="act-row-actions">{editButton(a)}{removalButtons(a)}</div> : null}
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
                    {!noInfo ? <>
                      <th>🧑‍💼 Roles</th>
                      <th>🤝 Delegatable</th>
                      <th>🧭 Level</th>
                      <th>📂 Life area</th>
                      <th>🔁 Repeats</th>
                      <th>⏱️ Duration</th>
                      <th>💭 Why</th>
                      <th>🗒️ Notes</th>
                      <th>🔗 Used in</th>
                    </> : null}
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {shown.map((a) => (
                    <tr key={a.key} className="act-timer-row">
                      {tableCell(a, 'name', 'Activity', <>
                        <span className="act-pic">{a.photo ? <AttImg att={a.photo} alt="" className="logo" /> : <span aria-hidden="true">🧩</span>}</span>
                        {activityName(a)}
                        {editButton(a, true)}
                      </>)}
                      <td>{activityTimer(a)}</td>
                      {!noInfo ? <>
                        <td>{roleBadges(a) || '—'}</td>
                        {tableCell(a, 'delegatable', 'Delegatable', <span className="tag">{a.delegatable ? 'Delegatable' : 'Non-delegatable'}</span>)}
                        <td><LevelBadge a={a} /></td>
                        {tableCell(a, 'cat', 'Life area', a.cat ? <span className="tag">{prodLabel(cats, a.cat)}</span> : '—')}
                        <td>{(a.repeat || a.inheritedRepeat)?.rec || '—'}</td>
                        {tableCell(a, 'mins', 'Duration', a.mins != null ? <span className="mu">⏱️ {fmtMinsShort(a.mins)}</span> : '—')}
                        {tableCell(a, 'why', 'Why', a.why ? <span className="act-notes mu">{a.why}</span> : '—')}
                        {tableCell(a, 'notes', 'Notes', a.notes ? <span className="act-notes mu">🗒️ {a.notes}</span> : '—')}
                        <td>{usageLinks(a)}</td>
                      </> : null}
                      <td className="ract" style={{ whiteSpace: 'nowrap' }}>{notesButton(a)}{removalButtons(a)}</td>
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
                    {activityName(a)}
                    {!noInfo ? activityDetails(a) : null}
                    {' '}{activityTimer(a)}
                    {notesButton(a)}
                    {!noInfo ? activityNotesAndLinks(a) : null}
                  </span>
                  {!readOnly ? <span className="act-row-actions">{editButton(a)}{removalButtons(a)}</span> : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      {!readOnly && removed.length ? <details className="card">
        <summary>Archived or removed from Activity list ({removed.length})</summary>
        {removed.map((activity) => <div className="row" key={activity.key}>
          <span>{activity.name}</span>
          <button type="button" className="fclear" aria-label={`Restore ${activity.name} to Activity list`}
            onClick={() => setKey(REMOVED_ACTIVITY_KEYS, (keys: string[] = []) => keys.filter((key) => key !== activity.key))}>Restore</button>
        </div>)}
      </details> : null}
      {pendingRemoval && !readOnly ? <Popup title={`Delete “${pendingRemoval.name}” from Activity list?`} onClose={() => setPendingRemoval(null)}>
        <p>{linkedOutsideList(pendingRemoval)
          ? 'This removes the entry from Activity list. Its schedules, habits, and skills keep their entries. You can restore it from this page.'
          : 'This moves the activity to Settings → Deleted items, where you can restore it.'}</p>
        <div className="modal-act" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="fclear" autoFocus onClick={() => setPendingRemoval(null)}>Cancel</button>
          <button type="button" className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={() => removeActivity(pendingRemoval)}>Delete from Activity list</button>
        </div>
      </Popup> : null}
      {openActivity ? <ActivityPage key={openActivity.key} activity={openActivity}
        activityKeys={new Set(all.map((activity) => activity.key))} onOpenActivity={setOpenKey} onClose={() => setOpenKey('')} /> : null}
      {notesActivity ? <ActivityNotes activity={notesActivity} onClose={() => setNotesActivity(null)} onSave={async (notesHtml, notesTemplate) => {
        const error = await saveActivity(notesActivity.key, { notesHtml, notesTemplate });
        if (error) throw new Error(error);
        setNotesActivity(null);
      }} /> : null}
      {edit ? <ExistingActivityEditor activity={edit} onClose={() => setEdit(null)} save={saveActivity} /> : null}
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
              delegatable: ch.delegatable, ...activityDetailChanges(ch), ...ch.repeat, share: ch.share || (scope === 'work' ? 'Work' : 'Personal'), created: new Date().toISOString() });
            if (removedKeys.has(norm(name))) setKey(REMOVED_ACTIVITY_KEYS, (keys: string[] = []) => keys.filter((key) => key !== norm(name)));
            if (roles) saveRoles(norm(name), name, roles);
            word.save?.();
          };
          if (transaction) transaction(save); else save();
          setQ(''); setWhere(''); setLevel(''); setCreating(false);
        }} /> : null}
    </>
  );
}

function ActivityPage({ activity, activityKeys, onOpenActivity, onClose }: {
  activity: Activity; activityKeys: Set<string>; onOpenActivity: (key: string) => void; onClose: () => void;
}) {
  const { list } = useStore();
  const [period, setPeriod] = useState('all');
  const nav = useContext(NavCtx);
  const scoped = useScopedList();
  const word = linkedActivityWord(list('word'), activity.key);
  const lists = actLists(scoped);
  const { matchesTime, habitIds, budgetIds } = activitySpendingLinks(activity, lists);
  const subActivities = new Map<string, string>();
  const assignedTo = new Set(delegIds(activity.deleg));
  const addSubActivity = (name: string) => {
    const key = norm(name);
    if (key && key !== activity.key && !subActivities.has(key)) subActivities.set(key, name.trim());
  };
  for (const { k, id, main } of activity.uses) {
    const row = lists[k]?.find((item) => String(item.id) === String(id));
    if (main || k === 'hab') delegIds(row?.deleg).forEach((value) => assignedTo.add(value));
    if (k === 'hab') {
      for (const habit of lists.hab || []) {
        if (!habit.arch && String(habit.parent) === String(id)) addSubActivity(habit.name);
      }
    } else if (k !== 'act' && k !== 'sk') {
      const steps = checkItems(row?.sub);
      if (main) steps.forEach((step) => { if (!step.s) addSubActivity(step.t); });
      else {
        let underActivity = false;
        for (const step of steps) {
          const matches = norm(step.t) === activity.key;
          if (matches) delegIds(step.deleg ?? step.g).forEach((value) => assignedTo.add(value));
          if (!step.s) underActivity = matches;
          else if (underActivity) addSubActivity(step.t);
        }
      }
    }
  }
  const relatedItems = linkedItems(ACTIVITY_USING, activity.using, list);
  const budgets = list('bud');
  const linkedBudgets = budgets.filter((budget) => norm(budget.activityKey) === activity.key
    || habitIds.has(String(budget.hab)) || budgetIds.has(String(budget.id)));
  const budget = budgetForActivity(budgets, activity.key);
  const repeat = activity.repeat ?? activity.inheritedRepeat;
  const businesses = (activity.biz || []).map((id) => refLabel(businessField, list, id.replace(/^biz:/, ''))).filter(Boolean);
  const roles = rolesForActivity(list('role'), activity.key);
  const usedIn = [...new Set(activity.uses.filter((use) => use.k !== 'act').map((use) => use.where))];
  const repeatDetail = [
    repeat?.rec,
    repeat?.rec === 'Weekly' ? weekDays().filter((day) => repeat.days.includes(day)).join(', ') : '',
    repeat?.rec === 'Monthly' && repeat.mby ? [repeat.mnth, repeat.mwd].filter(Boolean).join(' ') : '',
    !activity.repeat && activity.inheritedRepeat ? 'from parent' : '',
  ].filter(Boolean).join(' · ');
  const facts: [string, ReactNode][] = [
    ['Activity level', <LevelBadge a={activity} />],
    ['Life area', activity.cat ? prodLabel(list(PROD_CATS_KEY), activity.cat) : ''],
    ['Related to', activity.share || (businesses.length ? 'Work' : 'Personal')],
    ['Business or job', businesses.join(', ')],
    ['Roles / designations', roles.map((role) => role.name).filter(Boolean).join(', ')],
    ['Assigned to', delegName(list, [...assignedTo])],
    ['Delegatable', activity.delegatable ? 'Yes' : 'No'],
    ['Repeats', repeatDetail],
    ['Starts on', repeat?.start ? fmtDate(repeat.start) : ''],
    ['Planned duration', activity.mins != null ? fmtMinsShort(activity.mins) : ''],
    ['Places', placeTitle(list, activity.plc)],
    ['Why', activity.why],
    ['Used in', usedIn.join(', ')],
    ['Linked budget items', linkedBudgets.map((item) => item.name).filter(Boolean).join(', ')],
    ['Payment frequency', budget?.activitySync !== false ? budget?.rec : undefined],
  ];
  const rebirthNotes = activity.notesHtml ? cleanHtml(activity.notesHtml).trim() : '';
  const expenseBudgetIds = new Set(linkedBudgets.flatMap((budget) => budFamily(budget, budgets)));
  const newestFirst = (a: any, b: any) => String(b.date || '').localeCompare(String(a.date || ''));
  const [from, to] = periodRange(period);
  const withinPeriod = (row: { date?: string }) =>
    (!from || !!row.date && row.date >= from) && (!to || !!row.date && row.date <= to);
  const time = scoped('tt').filter((row) => withinPeriod(row) && matchesTime(row)).sort(newestFirst);
  const expenses = expenseBudgetIds.size ? scoped('exp')
    .filter((row) => withinPeriod(row) && expenseBudgetIds.has(String(budgetOf(row, budgets)?.id ?? ''))).sort(newestFirst) : [];
  const totalMinutes = time.reduce((total, row) => total + activityMinutes(row), 0);
  const totalSpent = expenses.reduce((total, row) => total + (Number(row.amt) || 0), 0);
  const datedTime = time.filter((row) => row.date && activityMinutes(row) > 0);
  const activeDays = new Set(datedTime.map((row) => row.date)).size;
  const dailyAverage = activeDays ? datedTime.reduce((total, row) => total + activityMinutes(row), 0) / activeDays : 0;
  return (
    <ActivityDetailView title={<><ActivityColorDot value={activity.activityColor} />{activity.name}</>} onClose={onClose} facts={facts}
      cover={activity.photo ? <AttImg att={activity.photo} alt="" className="prj-cover" /> : null} meta={word ? <button type="button" className="lk" onClick={() => {
      findInList('word', word.word);
      onClose();
      nav('study', 'word');
    }}>🔤 {word.word} in Words</button> : undefined}>
      {activity.notes ? <Card title="📝 Description / notes"><RichText text={activity.notes} /></Card> : null}
      {rebirthNotes ? <Card title="📄 Rebirth Notes"><div className="rt" dangerouslySetInnerHTML={{ __html: rebirthNotes }} /></Card> : null}
      <Card title="📊 Activity analytics">
        <label style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
          Period
          <select aria-label="Activity analytics period" style={{ width: 'auto' }} value={period} onChange={(event) => setPeriod(event.target.value)}>
            <option value="all">All time</option>
            <option value="today">Today</option>
            <option value="week">This week</option>
            <option value="month">This month</option>
            <option value="last">Last month</option>
            <option value="year">This year</option>
          </select>
        </label>
        <Stats>
          <Stat l="⏱️ Time spent" v={fmtMinsShort(totalMinutes)} s={`${time.length} time ${time.length === 1 ? 'entry' : 'entries'}`} />
          <Stat l="💸 Money spent" v={moneyFine(totalSpent)} s={`${expenses.length} linked ${expenses.length === 1 ? 'expense' : 'expenses'}`} />
          {activeDays ? <Stat l="Average per active day" v={fmtMinsShort(Math.round(dailyAverage))} s={`${activeDays} ${activeDays === 1 ? 'day' : 'days'} with recorded time`} /> : null}
        </Stats>
      </Card>
      {time.length ? <TxCurve rows={time} what="Time Logger" amount={activityMinutes} format={fmtMinsShort} duration /> : null}
      {expenses.length ? <TxCurve rows={expenses} what="Money Logger expenses" format={moneyFine} /> : null}
      {subActivities.size ? <Card title="↳ Sub-activities">
        <ul>{[...subActivities].map(([key, name]) => <li key={key}>{activityKeys.has(key)
          ? <button type="button" className="lk act-page-link" onClick={() => onOpenActivity(key)}>{name}</button>
          : name}</li>)}</ul>
      </Card> : null}
      {relatedItems.length ? <Card title="🧰 Related items">
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {relatedItems.map((item) => <li key={item.key} className="row">
            <span className="withpic">
              {item.img ? <AttImg att={item.img} alt="" className="logo" /> : null}
              {item.name}
            </span>
            <small className="mu">{item.label}</small>
          </li>)}
        </ul>
      </Card> : null}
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
    </ActivityDetailView>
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
  const [activityColor, setActivityColor] = useState(validActivityColor(a.activityColor));
  const [addToBudget, setAddToBudget] = useState(inBudget);
  const [addToWords, setAddToWords] = useState(inWords);
  const [paymentRecurring, setPaymentRecurring] = useState(recurring);
  const inheritedRepeat = !create && !a.uses.some((use) => use.main);
  const hasHabit = a.uses.some((use) => use.k === 'hab' && use.main);
  const repeatOptions = hasHabit ? REPEAT : ACTIVITY_REPEATS;
  const [repeat, setRepeat] = useState(() => {
    const saved = a.repeat || a.inheritedRepeat;
    const savedRec = Array.isArray(saved?.rec) ? saved.rec[0] : saved?.rec;
    return activityRepeat(saved && repeatOptions.includes(savedRec) ? { ...saved, rec: savedRec } : undefined);
  });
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
    const rule = activityRepeat(repeat);
    const repeatChanged = !inheritedRepeat && (create || JSON.stringify(rule) !== JSON.stringify(a.repeat));
    const ruleRec = Array.isArray(rule.rec) ? (rule.rec[0] || '') : rule.rec;
    if (repeatChanged && (!repeatOptions.includes(ruleRec) || (ruleRec === 'Once' && !rule.start)
      || (!hasHabit && ruleRec === 'Weekly' && !rule.days.length && !rule.start)
      || (rule.mby && (!rule.mnth || !rule.mwd)))) {
      setError('Complete the repeat schedule before saving.');
      return;
    }
    const diff = (field: string, initial?: string[]) => {
      const values = data.getAll(field).map(String).filter(Boolean);
      return JSON.stringify(values) === JSON.stringify(initial || []) ? undefined : values;
    };
    setSaving(true);
    setError('');
    try {
      const message = await onSave({
        delegatable, name: name.trim(), mins: mins.trim() && +mins > 0 ? +mins : null, photo,
        activityColor: activityColor !== validActivityColor(a.activityColor) ? activityColor : undefined,
        inWords: addToWords !== inWords ? addToWords : undefined,
        repeat: repeatChanged ? rule : undefined,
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
        <div className="mf">
          <label>🎨 Activity color<input type="color" value={activityColor || '#5b8ff9'} onChange={event => setActivityColor(event.target.value)} /></label>
          {activityColor ? <button type="button" className="fclear" onClick={() => setActivityColor('')}>Use default color</button> : null}
        </div>
        <small className="mu">Used in Schedule Day view and activity charts.</small>
        <label>👥 Related to<select value={share} onChange={(e) => setShare(e.target.value)}>{['Personal', 'Work', 'Both'].map((side) => <option key={side}>{side}</option>)}</select></label>
        {share !== 'Personal' ? <div className="mf"><span>🏢 Business or job</span><RefMany f={businessField} initial={a.biz || []} /></div> : null}
        <div className="mf"><span>🧑‍💼 Roles / designations</span><RefMany f={rolesField} initial={initialRoles} /></div>
        <div className="mf"><span>🤝 Assigned to <span className="field-mark required" aria-hidden="true">*</span></span><RefMany f={ASSIGNED_TO} initial={a.deleg || []} /></div>
        <label><span>🤝 Is delegatable?</span><input type="checkbox" checked={delegatable} onChange={(e) => setDelegatable(e.target.checked)} /></label>
        <label>🔁 Repeats <span aria-hidden="true">*</span>
          <select name="rec" required disabled={inheritedRepeat} value={repeat.rec}
            onChange={(e) => setRepeat(activityRepeat({ ...repeat, rec: e.target.value }))}>
            {repeatOptions.map((period) => <option key={period}>{period}</option>)}
          </select>
          {inheritedRepeat ? <small className="mu">Repeats with its parent activity or habit.</small> : null}
        </label>
        {!inheritedRepeat && repeat.rec === 'Weekly' ? <fieldset>
          <legend>Days (for weekly)</legend>
          <div className="ms">
            {weekDays().map((day) => <label key={day} style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" checked={repeat.days.includes(day)}
              onChange={(e) => setRepeat(activityRepeat({ ...repeat, days: e.target.checked ? [...repeat.days, day] : repeat.days.filter((value) => value !== day) }))} /> {day}</label>)}
          </div>
        </fieldset> : null}
        {!inheritedRepeat && repeat.rec === 'Monthly' ? <label>Monthly on
          <select value={repeat.mby} onChange={(e) => setRepeat(activityRepeat({ ...repeat, mby: e.target.value }))}>
            <option value="">Same date each month</option><option>{MONTH_WD}</option>
          </select>
        </label> : null}
        {!inheritedRepeat && repeat.mby ? <>
          <label>Which week<select required value={repeat.mnth} onChange={(e) => setRepeat({ ...repeat, mnth: e.target.value })}>
            <option value="">Choose a week</option>{NTH.map((week) => <option key={week}>{week}</option>)}
          </select></label>
          <label>Day<select required value={repeat.mwd} onChange={(e) => setRepeat({ ...repeat, mwd: e.target.value })}>
            <option value="">Choose a day</option>{weekDays().map((day) => <option key={day}>{day}</option>)}
          </select></label>
        </> : null}
        {!inheritedRepeat ? <label>Starts on
          <input type="date" required={repeat.rec === 'Once'} value={repeat.start} onChange={(e) => setRepeat({ ...repeat, start: e.target.value })} />
        </label> : null}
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
