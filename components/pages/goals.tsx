'use client';
import { useEffect, useRef, useState } from 'react';
import { bizIds, jobLabel, onSide, Side, sideDefaults, wcatIcon, wcatValues } from '@/lib/config';
import { useStore } from '@/lib/store';
import { useScope } from '@/lib/scope';
import { hasStatement, PERSONAL, savedStatement, statementOf } from '@/lib/statements';
import { fmtDate, today } from '@/lib/util';
import { PROD_CATS_KEY, prodCatNames, prodLabel, SUB_SEP } from '@/lib/categories';
import { ArchivedFold, ChartModeToggle, Pie, Stat, Stats, Tabbed, useChartMode } from '../ui';
import { AttImg, checkItems, ChecklistView, Crud, Hint, KanbanView, LinkText, safeText } from '../Crud';
import { Todo } from './planner';

/** Sub tasks ticked off, as "3 / 5". */
const NO_WAREA = '__none';
/** A goal's main business area ("Kitchen › Prep" counts under Kitchen); a sub-goal goes with the goal it's part of. */
const goalArea = (rows: any[], g: any) => {
  const seen = new Set<string>();
  let top = g;
  while (top.parent && !seen.has(String(top.id))) {
    seen.add(String(top.id));
    const up = rows.find((x: any) => String(x.id) === String(top.parent));
    if (!up) break;
    top = up;
  }
  return String(top.wcat || '').split(SUB_SEP)[0] || NO_WAREA;
};

const stepsDone = (g: any) => { const s = checkItems(g.steps); return s.length ? `${s.filter((x) => x.d).length} / ${s.length}` : ''; };

/** 🌟 Vision and mission at the top of Goals: your own, and a separate one for each business and job. */
function StatementCard({ side }: { side: Side }) {
  const { S, list, setKey } = useStore();
  const work: [string, string][] = [...list('biz').map((b: any) => [String(b.id), `🏢 ${b.name}`] as [string, string]), ...list('wk').map((j: any) => [`wk:${j.id}`, jobLabel(j)] as [string, string])];
  const owners: [string, string][] = side === 'life' ? [[PERSONAL, '👤 Personal']] : side === 'work' ? work : [[PERSONAL, '👤 Personal'], ...work];
  const [picked, setPicked] = useState('');
  const [edit, setEdit] = useState(false);
  if (!owners.length) return null;
  const owner = owners.some(([o]) => o === picked) ? picked : owners[0][0];
  const name = owners.find(([o]) => o === owner)![1], mine = owner === PERSONAL;
  const st = statementOf(S, owner), empty = !hasStatement(st);
  const pick = owners.length > 1 ? (
    <select value={owner} aria-label="Whose statement" style={{ width: 'auto', marginBottom: 8 }} onChange={(e) => { setPicked(e.target.value); setEdit(false); }}>
      {owners.map(([o, l]) => <option key={o} value={o}>{l}</option>)}
    </select>
  ) : null;
  if (edit || empty) {
    return (
      <form key={owner} className="card stmt" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const [k, v] = savedStatement(S, owner, { vision: String(fd.get('vision') || '').trim(), mission: String(fd.get('mission') || '').trim() }); setKey(k, v); setEdit(false); }}>
        {pick}
        <b>🌟 {mine ? 'My personal statement' : `Statement for ${name}`}</b>
        <label>🌟 Vision — {mine ? 'where I’m headed, the life I want' : 'where it’s headed, what it will become'}
          <textarea name="vision" rows={3} defaultValue={st.vision || ''} placeholder={mine ? 'e.g. A healthy, curious life of building things that help people, with time for family and the outdoors.' : 'e.g. The most trusted name in what we do.'} />
        </label>
        <label>🧭 Mission — {mine ? 'how I’ll live and work to get there' : 'what it does each day to get there'}
          <textarea name="mission" rows={3} defaultValue={st.mission || ''} placeholder={mine ? 'e.g. Learn something every day, keep my word, move my body, and make decisions that I’ll be proud of in ten years.' : 'e.g. Serve every customer well, keep our word, and improve a little each week.'} />
        </label>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn">Save</button>
          {!empty ? <button type="button" className="fclear" onClick={() => setEdit(false)}>Cancel</button> : null}
        </div>
      </form>
    );
  }
  return (
    <div className="card stmt show">
      <button type="button" className="x" title="Edit this statement" onClick={() => setEdit(true)} style={{ float: 'right' }}>✏️</button>
      {pick}
      {!pick && !mine ? <b>{name}</b> : null}
      {st.vision ? <div><small>🌟 Vision</small><p>{st.vision}</p></div> : null}
      {st.mission ? <div><small>🧭 Mission</small><p>{st.mission}</p></div> : null}
    </div>
  );
}

const TENURES: [string, string][] = [['1 day', 'By day'], ['1 week', 'By week'], ['1 month', 'By month'], ['1 quarter', 'By quarter'], ['1 year', 'By year'], ['5 years', 'By 5 years'], ['10 years', 'By 10 years'], ['Lifetime', 'Lifetime']];
const GOAL_STATUSES = ['Not started', 'In progress', 'Completed'];

/** ✅ The tasks towards a goal, indented under it; each can be ticked right here. */
function GoalTasks({ rows }: { rows: any[] }) {
  const { patch } = useStore();
  if (!rows.length) return null;
  return (
    <ul className="goal-tasks" aria-label="Tasks towards this goal">
      {rows.map((t: any) => {
        const done = t.status === 'Completed';
        return <li key={t.id} className={done ? 'done' : ''}><label><input type="checkbox" checked={done} onChange={(e) => patch('todo', t.id, { status: e.target.checked ? 'Completed' : 'Not started', edited: new Date().toISOString() })} /> <span>{t.text}</span></label>{t.due ? <small className="mu"> · {fmtDate(t.due)}</small> : null}</li>;
      })}
    </ul>
  );
}

/**
 * Goals: anything you're aiming for or working to finish, from a lifetime dream to a piece of work with a deadline. Each can have
 * a time horizon, dates, sub tasks and a status; one can sit under another, and tasks link to it under Todo.
 */
export function Goals() {
  const { list, patch } = useStore();
  const goalApi = useRef<{ edit: (row: any) => void } | null>(null);
  const all = list('goal');
  const tasksFor = (g: any) => list('todo').filter((t: any) => String(t.goal) === String(g.id));
  const t0 = today();
  const linkedBudgetPhoto = (row: any) => {
    const links = [].concat(row.rel || []);
    const link = links.find((value: string) => String(value).startsWith('bud:'));
    return link ? list('bud').find((budget: any) => `bud:${budget.id}` === String(link))?.photo : undefined;
  };
  const card = (g: any) => {
    const done = g.status === 'Completed';
    const forWork = bizIds(g).map((id) => (id.startsWith('wk:') ? jobLabel(list('wk').find((j: any) => `wk:${j.id}` === id) || {}) : list('biz').find((b: any) => String(b.id) === id)?.name)).filter(Boolean);
    const statusChip = (
      <select
        className={'tag goal-status-chip s-' + String(g.status || 'Not started').toLowerCase().replace(/\s+/g, '-')}
        value={g.status || 'Not started'}
        aria-label={`Status for ${safeText(g.title) || 'goal'}`}
        title="Change status"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => patch('goal', g.id, { status: e.target.value, edited: new Date().toISOString() })}
      >
        {GOAL_STATUSES.map((value) => <option key={value} value={value}>{value === 'Completed' ? '🏆 ' : value === 'In progress' ? '▶️ ' : '🔖 '}{value}</option>)}
      </select>
    );
    const archiveButton = (
      <button type="button" className="x" title={g.arch ? 'Restore goal' : 'Archive goal'} aria-label={g.arch ? 'Restore goal' : 'Archive goal'} onClick={(e) => { e.stopPropagation(); patch('goal', g.id, { arch: !g.arch, edited: new Date().toISOString() }); }}>🗄️</button>
    );
    return (
      <>
        {g.photo || linkedBudgetPhoto(g) ? <AttImg att={g.photo || linkedBudgetPhoto(g)} alt={safeText(g.title)} className="cph fit" /> : <div className="cph">🏔️</div>}
        <h4>{done ? '🏆 ' : ''}{safeText(g.title)}</h4>
        <div className="mu" style={{ fontSize: 13 }}>
          {[forWork.length ? `🏢 ${forWork.join(', ')}` : '', g.horizon, g.start ? `▶️ ${fmtDate(g.start)}` : '', g.area ? prodLabel(list(PROD_CATS_KEY), g.area) : '', g.by ? `🎯 ${fmtDate(g.by)}${!done && g.by < t0 ? ' (passed)' : ''}` : ''].filter(Boolean).join(' · ')}
        </div>
        <div style={{ marginTop: 6 }}>{statusChip}{archiveButton}</div>
        {g.why ? <p style={{ margin: '4px 0', fontSize: 13, whiteSpace: 'pre-line' }}>💭 <LinkText text={g.why} /></p> : null}
        {g.measure ? <div style={{ fontSize: 13 }}>📏 Done when: <LinkText text={g.measure} /></div> : null}
        {checkItems(g.steps).length ? <div style={{ fontSize: 13 }}><span className="mu">🪜 Sub tasks {stepsDone(g)}</span><ChecklistView v={g.steps} onSet={(v) => patch('goal', g.id, { steps: v, edited: new Date().toISOString() })} /></div> : null}
        <GoalTasks rows={tasksFor(g)} />
      </>
    );
  };
  const [mode, setMode] = useChartMode('goals');
  const [view, setView] = useState<'all' | 'horizon' | 'area' | 'status' | 'related' | 'business'>('all');
  const [groupMode, setGroupMode] = useState<'table' | 'gallery' | 'list' | 'kanban'>('gallery');
  const [showDone, setShowDone] = useState(false);
  const [dragGoal, setDragGoalState] = useState<number | string | null>(null);
  // where a dragged goal would land: in this group, before the card at this place (a dashed placeholder shows it)
  const [dropAt, setDropAt] = useState<{ group: string; index: number } | null>(null);
  const setDragGoal = (v: number | string | null) => { setDragGoalState(v); if (v === null) setDropAt(null); };
  // 🏔️ Goals, ✅ Todo or 🌟 Vision (remembered in this browser); there's no tab of them all at once, which showed every list and view twice
  const [goalLevel, setGoalLevelState] = useState<'goals' | 'todo' | 'vision'>('goals');
  useEffect(() => { try { const v = localStorage.getItem('lifemgr-goal-level'); if (v === 'goals' || v === 'todo' || v === 'vision') setGoalLevelState(v); } catch {} }, []);
  const setGoalLevel = (v: 'goals' | 'todo' | 'vision') => { setGoalLevelState(v); try { localStorage.setItem('lifemgr-goal-level', v); } catch {} };
  useEffect(() => {
    try {
      const saved = localStorage.getItem('lifemgr-goals-view');
      if (['all', 'horizon', 'area', 'status', 'related', 'business'].includes(saved || '')) setView(saved as typeof view);
    } catch {}
  }, []);
  const setGoalView = (value: typeof view) => {
    setView(value);
    try { localStorage.setItem('lifemgr-goals-view', value); } catch {}
  };
  useEffect(() => {
    try {
      const saved = localStorage.getItem('lifemgr-view-goal');
      if (saved === 'table' || saved === 'gallery' || saved === 'list' || saved === 'own' || saved === 'own1') setGroupMode(saved === 'own' || saved === 'own1' ? 'kanban' : saved);
    } catch {}
  }, []);
  const setGroupModePersisted = (mode: typeof groupMode) => {
    setGroupMode(mode);
    try { localStorage.setItem('lifemgr-view-goal', mode === 'kanban' ? 'own' : mode); } catch {}
  };
  // Group filters for the Goals views.
  const [tenure, setTenure] = useState('');
  const [area, setArea] = useState('');
  const [status, setStatus] = useState('');
  // 💼 Work splits by business area; only areas that have goals get a tab
  const [warea, setWarea] = useState('');
  const workGoals = all.filter((g: any) => onSide(g, 'work'));
  const areaCount = (a: string) => workGoals.filter((g: any) => goalArea(all, g) === a).length;
  const personalAreaNames = new Set(prodCatNames(list(PROD_CATS_KEY)));
  const wNames = [...new Set([...wcatValues(list).map((v) => v.split(SUB_SEP)[0]), ...workGoals.map((g: any) => goalArea(all, g))])].filter((a) => a !== NO_WAREA && !personalAreaNames.has(a) && areaCount(a));
  const wTabs: [string, string][] = [['', `🗂️ All (${workGoals.length})`], ...wNames.map((a): [string, string] => [a, `${wcatIcon(list, a) ? wcatIcon(list, a) + ' ' : ''}${a} (${areaCount(a)})`])];
  if (areaCount(NO_WAREA)) wTabs.push([NO_WAREA, `No business area (${areaCount(NO_WAREA)})`]);
  const wOn = wTabs.some(([v]) => v === warea) ? warea : '';
  const inArea = (g: any, side: Side) => onSide(g, side) && (side !== 'work' || !wOn || goalArea(all, g) === wOn);
  const count = (rows: any[], key: (g: any) => string) => rows.reduce((a: Record<string, number>, g: any) => { const k = key(g); a[k] = (a[k] || 0) + 1; return a; }, {});
  // 🗂️ All follows the switch at the top: in 👤 Personal it's your personal goals (no work ones), in 💼 Work the work ones
  const appScope = useScope();
  const body = (tabSide: Side) => {
    const side: Side = tabSide === '*' && appScope !== 'all' ? appScope : tabSide;
    const sideGoals = all.filter((g: any) => onSide(g, side));
    const doneGoals = sideGoals.filter((g: any) => !g.arch && g.status === 'Completed').length;
    const lifeAreas = [...new Set([...prodCatNames(list(PROD_CATS_KEY)), ...sideGoals.map((g: any) => g.area)])].filter(Boolean);
    const workAreaValues = [
      ...wcatValues(list).map((value) => value.split(SUB_SEP)[0]),
      ...sideGoals.map((g: any) => goalArea(all, g)),
    ].filter((value, index, values) =>
      !!value &&
      value !== NO_WAREA &&
      !personalAreaNames.has(value) &&
      values.indexOf(value) === index
    );
    const areaCountFor = (value: string) => sideGoals.filter((g: any) => (side === 'work' ? goalArea(all, g) : g.area || '') === value).length;
    const areaTabs = side === 'work'
      ? wTabs
      : [['', `🗂️ All areas (${sideGoals.length})`], ...lifeAreas.map((a): [string, string] => [a, `${prodLabel(list(PROD_CATS_KEY), a)} (${areaCountFor(a)})`]), ...(sideGoals.some((g: any) => !g.area) ? [[NO_WAREA, `No area (${areaCountFor('')})`]] as [string, string][] : [])];
    const selectedArea = view === 'area' && areaTabs.some(([v]) => v === area) ? area : '';
    const filtered = (g: any) => view === 'all' ? inArea(g, side) : false;
    const openSideGoals = sideGoals.filter((g: any) => !g.arch && g.status !== 'Completed');
    const groupsBy = view === 'horizon'
      ? [...TENURES.map(([value, label]) => ({ value, label, rows: openSideGoals.filter((g) => !g.arch && g.horizon === value) })), ...(openSideGoals.some((g) => !g.arch && !g.horizon) ? [{ value: NO_WAREA, label: 'Not set', rows: openSideGoals.filter((g) => !g.arch && !g.horizon) }] : [])]
      : view === 'area'
        ? side === 'work'
          ? workAreaValues.map((value) => ({ value, label: `${wcatIcon(list, value) ? wcatIcon(list, value) + ' ' : ''}${value}`, rows: openSideGoals.filter((g) => goalArea(all, g) === value) }))
          : [...new Set([...prodCatNames(list(PROD_CATS_KEY)), ...sideGoals.map((g) => g.area)])].filter(Boolean).map((value) => ({ value, label: prodLabel(list(PROD_CATS_KEY), value), rows: openSideGoals.filter((g) => g.area === value) }))
        : view === 'status'
          ? GOAL_STATUSES.filter((value) => value !== 'Completed').map((value) => ({ value, label: value, rows: openSideGoals.filter((g) => (g.status || 'Not started') === value) }))
          : view === 'related'
            ? (side === 'work' ? ['Work', 'Both'] : ['Personal', 'Work', 'Both']).map((value) => ({
              value,
              label: value === 'Personal' ? '👤 Personal' : value === 'Work' ? '💼 Work' : '👥 Both',
              rows: openSideGoals.filter((g) => (g.share || 'Personal') === value),
            }))
          : view === 'business' && side === 'work'
            ? [
                ...list('biz').map((business: any) => ({
                  value: String(business.id),
                  label: `🏢 ${business.name}`,
                  rows: openSideGoals.filter((g) => bizIds(g).includes(String(business.id))),
                })),
                ...list('wk').map((job: any) => ({
                  value: `wk:${job.id}`,
                  label: jobLabel(job),
                  rows: openSideGoals.filter((g) => bizIds(g).includes(`wk:${job.id}`)),
                })),
                ...(openSideGoals.some((g) => !bizIds(g).length) ? [{
                  value: NO_WAREA,
                  label: 'No business or job selected',
                  rows: openSideGoals.filter((g) => !bizIds(g).length),
                }] : []),
              ]
          : [];
    // each group in the order its goals were dragged into
    const byOrd = (a: any, b: any) => (a.ord ?? 1e9) - (b.ord ?? 1e9);
    const groups = groupsBy.map((g: any) => ({ ...g, rows: g.rows.slice().sort(byOrd) }));
    // over a card: the placeholder goes above it (top half) or below it (bottom half)
    const overCard = (e: React.DragEvent, group: { value: string }, index: number) => {
      if (dragGoal === null) return;
      e.preventDefault();
      e.stopPropagation();
      const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const at = e.clientY > box.top + box.height / 2 ? index + 1 : index;
      if (dropAt?.group !== group.value || dropAt.index !== at) setDropAt({ group: group.value, index: at });
    };
    // the dashed placeholder, where the dragged goal would land (not where it already is)
    const placeholder = (group: { value: string; rows: any[] }, index: number) => {
      if (dragGoal === null || dropAt?.group !== group.value || dropAt.index !== index) return null;
      const from = group.rows.findIndex((row: any) => String(row.id) === String(dragGoal));
      if (from >= 0 && (index === from || index === from + 1)) return null;
      return <div key={'ph' + index} className={'goal-drop-ph' + (groupMode === 'list' ? ' in-list' : '')} aria-hidden="true">Drop here</div>;
    };
    const moveToGroup = (source: any, group: { value: string }) => {
      const changes: any = { edited: new Date().toISOString() };
      if (view === 'horizon') changes.horizon = group.value === NO_WAREA ? '' : group.value;
      else if (view === 'status') changes.status = group.value;
      else if (view === 'area') changes[side === 'work' ? 'wcat' : 'area'] = group.value === NO_WAREA ? '' : group.value;
      else if (view === 'related') changes.share = group.value;
      else if (view === 'business') changes.biz = group.value === NO_WAREA ? [] : [group.value];
      patch('goal', source.id, changes);
    };
    return (
      <>
        <Hint>Anything you’re aiming for or working to finish, from a lifetime dream to a piece of work with a deadline. Put one under another with Part of, break it into sub tasks, and link everyday tasks to it from Todo.</Hint>
        {view !== 'all' ? (
          <div hidden>
            <Crud k="goal" filter={() => false} empty="" editable controller={(api) => (goalApi.current = api)} />
          </div>
        ) : null}
        <div className="sub" role="tablist" aria-label="Goals view">
          <button type="button" role="tab" aria-selected={view === 'all'} className={view === 'all' ? 'on' : ''} onClick={() => { setGoalView('all'); setTenure(''); setArea(''); setStatus(''); }}>🗂️ All</button>
          <button type="button" role="tab" aria-selected={view === 'horizon'} className={view === 'horizon' ? 'on' : ''} onClick={() => setGoalView('horizon')}>🔭 By time horizon</button>
          <button type="button" role="tab" aria-selected={view === 'area'} className={view === 'area' ? 'on' : ''} onClick={() => setGoalView('area')}>🧩 By area</button>
          <button type="button" role="tab" aria-selected={view === 'status'} className={view === 'status' ? 'on' : ''} onClick={() => setGoalView('status')}>🔖 By status</button>
          <button type="button" role="tab" aria-selected={view === 'related'} className={view === 'related' ? 'on' : ''} onClick={() => setGoalView('related')}>{side === 'work' ? '👥 By related to which business/job' : '👥 By related to'}</button>
          {side === 'work' ? <button type="button" role="tab" aria-selected={view === 'business'} className={view === 'business' ? 'on' : ''} onClick={() => setGoalView('business')}>🏢 Which job or business (optional)</button> : null}
        </div>
        <span hidden>{TENURES.map(([, label]) => label).join(' ')}</span>
        {view !== 'all' ? (
          <>
            <div className="vtog" role="group" aria-label="View">
              <button type="button" className={groupMode === 'table' ? 'on' : ''} aria-pressed={groupMode === 'table'} onClick={() => setGroupModePersisted('table')}>☰ Table</button>
              <button type="button" className={groupMode === 'gallery' ? 'on' : ''} aria-pressed={groupMode === 'gallery'} onClick={() => setGroupModePersisted('gallery')}>▦ Gallery</button>
              <button type="button" className={groupMode === 'list' ? 'on' : ''} aria-pressed={groupMode === 'list'} onClick={() => setGroupModePersisted('list')}>¶ List</button>
              <button type="button" className={groupMode === 'kanban' ? 'on' : ''} aria-pressed={groupMode === 'kanban'} onClick={() => setGroupModePersisted('kanban')}>▥ Kanban</button>
            </div>
            {groupMode === 'kanban' ? (
              <KanbanView rows={sideGoals.filter((g) => view === 'related' || view === 'business' || view === 'status' || view === 'area' || view === 'horizon')} statuses={GOAL_STATUSES} name={(g) => safeText(g.title) || 'Untitled goal'} act={{ edit: () => {}, remove: () => {}, add: () => {} }} setStatus={(g, value) => patch('goal', g.id, { status: value, edited: new Date().toISOString() })} renderCard={(g) => card(g)} />
            ) : groupMode === 'table' ? (
              <div className="card tw">
                <table><thead><tr><th>Goal</th><th>Status</th><th>Horizon</th><th>Area</th></tr></thead><tbody>
                  {groups.flatMap((group) => group.rows.map((g: any) => <tr key={group.value + ':' + g.id}><td>{safeText(g.title)}</td><td><select className="tag" value={g.status || 'Not started'} aria-label={`Status for ${safeText(g.title)}`} onChange={(e) => patch('goal', g.id, { status: e.target.value, edited: new Date().toISOString() })}>{GOAL_STATUSES.map((value) => <option key={value}>{value}</option>)}</select></td><td>{g.horizon || '—'}</td><td>{g.area || '—'}</td></tr>))}
                </tbody></table>
              </div>
            ) : (
          <div className={`goal-group-grid${groupMode === 'list' ? ' grouped-list' : ''}`}>
            {groups.map((group) => (
              <section
                className={'goal-group' + (dropAt?.group === group.value ? ' drop-into' : '')}
                key={group.value}
                onDragOver={(e) => {
                  if (dragGoal === null) return;
                  e.preventDefault();
                  // over the group but not a card: at its end
                  if (!(e.target as HTMLElement).closest('.goal-group-card, .goal-list-row, .goal-drop-ph') && (dropAt?.group !== group.value || dropAt.index !== group.rows.length)) setDropAt({ group: group.value, index: group.rows.length });
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const sourceId = String(dragGoal ?? e.dataTransfer.getData('text/plain'));
                  const source = all.find((row: any) => String(row.id) === sourceId);
                  if (source) {
                    const at = dropAt?.group === group.value ? dropAt.index : group.rows.length;
                    const from = group.rows.findIndex((row: any) => String(row.id) === sourceId);
                    if (from < 0) moveToGroup(source, group);
                    // its place among the group's goals: everyone renumbered in the new order
                    const rest = group.rows.filter((row: any) => String(row.id) !== sourceId);
                    rest.splice(from >= 0 && from < at ? at - 1 : at, 0, source);
                    rest.forEach((row: any, i: number) => { if (row.ord !== i) patch('goal', row.id, { ord: i, edited: new Date().toISOString() }); });
                  }
                  setDragGoal(null);
                }}
              >
                <div className="goal-group-head"><h3>{group.label}</h3><span>{group.rows.length}</span></div>
                {group.rows.length ? group.rows.flatMap((g: any, index: number) => [placeholder(group, index), groupMode === 'list' ? (
                  <div
                    className={'goal-list-row' + (String(dragGoal) === String(g.id) ? ' dragging' : '')}
                    key={g.id}
                    draggable
                    onDragStart={(e) => { setDragGoal(g.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(g.id)); }}
                    onDragEnd={() => setDragGoal(null)}
                    onDragOver={(e) => overCard(e, group, index)}
                  >
                    <span className="goal-list-status">{g.status === 'Completed' ? '🏆' : '🏔️'}</span>
                    <button type="button" className="goal-list-title" onClick={() => goalApi.current?.edit(g)}>
                      <span>{safeText(g.title) || 'Untitled goal'}</span>
                      <small>{[g.area ? prodLabel(list(PROD_CATS_KEY), g.area) : '', g.wcat ? `${wcatIcon(list, g.wcat) ? wcatIcon(list, g.wcat) + ' ' : ''}${g.wcat}` : '', g.horizon].filter(Boolean).join(' · ')}</small>
                    </button>
                    <select className="tag goal-status-chip" value={g.status || 'Not started'} aria-label={`Status for ${safeText(g.title)}`} onChange={(e) => patch('goal', g.id, { status: e.target.value, edited: new Date().toISOString() })}>{GOAL_STATUSES.map((value) => <option key={value}>{value}</option>)}</select>
                    <button type="button" className="x" title="Edit goal" aria-label={`Edit ${safeText(g.title)}`} onClick={() => goalApi.current?.edit(g)}>✏️</button>
                  </div>
                ) : (
                  <article
                    className={'card goal-group-card' + (String(dragGoal) === String(g.id) ? ' dragging' : '')}
                    key={g.id}
                    draggable={groupMode === 'gallery'}
                    onDragStart={(e) => { setDragGoal(g.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(g.id)); }}
                    onDragEnd={() => setDragGoal(null)}
                    onDragOver={(e) => overCard(e, group, index)}
                  >
                    <button type="button" className="x goal-card-edit" title="Edit goal" aria-label={`Edit ${safeText(g.title)}`} onClick={() => goalApi.current?.edit(g)}>✏️</button>
                    <button type="button" className="x" title="Archive goal" aria-label={`Archive ${safeText(g.title)}`} onClick={() => patch('goal', g.id, { arch: true, edited: new Date().toISOString() })}>🗄️</button>
                    {card(g)}
                  </article>
                )]).concat(placeholder(group, group.rows.length)) : dropAt?.group === group.value ? placeholder(group, 0) : <div className="goal-group-empty">No goals</div>}
              </section>
            ))}
          </div>
            )}
          </>
        ) : null}
        {view === 'all' ? (
      <>
      <Crud
        key={`${side}-${view}-${tenure}-${selectedArea}-${status}`}
        k="goal"
        picOf={(g) => g.photo || linkedBudgetPhoto(g)}
        reorderable
        filter={(g) => filtered(g) && !g.arch && g.status !== 'Completed'}
        empty="No goals yet — add what you want to achieve."
        editable
        photoInTitle
        ownView={{
          label: 'Kanban', ic: '▥',
          render: (rows, act) => <KanbanView rows={rows} statuses={GOAL_STATUSES} name={(g) => safeText(g.title) || 'Untitled goal'} act={act} setStatus={(g, value) => patch('goal', g.id, { status: value, edited: new Date().toISOString() })} renderCard={(g) => card(g)} />
        }}
        confirmDelete="goal"
        parentField="parent"
        childLabel="sub-goal"
        defaults={{ ...sideDefaults(side), ...(selectedArea && selectedArea !== NO_WAREA ? { ...(side === 'work' ? { wcat: selectedArea } : { area: selectedArea }) } : {}), status: status || 'Not started', ...(tenure && tenure !== NO_WAREA ? { horizon: tenure } : {}) }}
        card={card}
        // the table shows just these, in this order, then created / edited
        tableOrder={['title', 'why', 'status', 'area', 'wcat', 'steps', 'horizon', 'start', 'by']}
        tableHide={['share', 'biz', 'photo', 'measure', 'notes']}
        controller={(api) => (goalApi.current = api)}
      subRows={(g) => (tasksFor(g).length ? <GoalTasks rows={tasksFor(g)} /> : null)}
      />
      <div className="done-sec">
      <button type="button" className="done-h" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>
        <span>{showDone ? '▾' : '▸'}</span> ✅ Completed ({doneGoals})
      </button>
      {showDone ? (
        <Crud
          key={`${side}-${view}-${tenure}-${selectedArea}-${status}-done`}
          k="goal"
          picOf={(g) => g.photo || linkedBudgetPhoto(g)}
          reorderable
          filter={(g) => onSide(g, side) && !g.arch && g.status === 'Completed' && (
            view === 'all' ? filtered(g) :
            view === 'horizon' ? (!tenure || tenure === NO_WAREA ? !g.horizon : g.horizon === tenure) :
            true
          )}
          empty="No completed goals yet."
          editable
          photoInTitle
          confirmDelete="goal"
          parentField="parent"
          childLabel="sub-goal"
          defaults={{ ...sideDefaults(side), status: 'Completed' }}
          card={card}
          tableOrder={['title', 'why', 'status', 'area', 'wcat', 'steps', 'horizon', 'start', 'by']}
          tableHide={['share', 'biz', 'photo', 'measure', 'notes']}
          subRows={(g) => (tasksFor(g).length ? <GoalTasks rows={tasksFor(g)} /> : null)}
        />
      ) : null}
      </div>
      <ArchivedFold n={sideGoals.filter((g: any) => g.arch).length} id={`goal-${side}`}>
        <Crud
          k="goal"
          filter={(g) => onSide(g, side) && !!g.arch}
          empty="No archived goals."
          editable
          noAdd
          card={card}
          tableOrder={['title', 'status', 'area', 'wcat', 'horizon']}
          tableHide={['share', 'biz', 'photo', 'notes']}
        />
      </ArchivedFold>
      </>
      ) : null}
      </>
    );
  };
  const goalsPage = (
    <Tabbed
      label="👤 Personal"
      analytics={
        all.length ? (
          <>
            <Stats>
              <Stat l="🏔️ Goals" v={all.length} />
              <Stat l="▶️ In progress" v={all.filter((g: any) => g.status === 'In progress').length} />
              <Stat l="🏆 Completed" v={all.filter((g: any) => g.status === 'Completed').length} />
              <Stat l="⏰ Date passed" v={all.filter((g: any) => g.by && g.by < t0 && g.status !== 'Completed').length} s="not completed yet" />
            </Stats>
            <ChartModeToggle mode={mode} setMode={setMode} />
            <div className="ph">
              <Pie title="🔖 By status" mode={mode} data={count(all, (g) => g.status || 'Not started')} />
              <Pie title="🔭 By time horizon" mode={mode} data={count(all, (g) => g.horizon || 'Not set')} />
              <Pie title="🧩 By area" mode={mode} data={count(all, (g) => (g.area ? prodLabel(list(PROD_CATS_KEY), g.area) : 'Not set'))} />
            </div>
          </>
        ) : <p className="mu">Add a goal first.</p>
      }
      before={[['🗂️ All', body('*')]]}
      main={body('life')}
      more={[['💼 Work', body('work')]]}
    />
  );
  return (
    <>
      <div className="sub goals-main-level" role="tablist" aria-label="Vision and Goals">
        <button type="button" role="tab" aria-selected={goalLevel === 'goals'} className={goalLevel === 'goals' ? 'on' : ''} onClick={() => setGoalLevel('goals')}>🏔️ Goals</button>
        <button type="button" role="tab" aria-selected={goalLevel === 'todo'} className={goalLevel === 'todo' ? 'on' : ''} onClick={() => setGoalLevel('todo')}>✅ Todo</button>
        <button type="button" role="tab" aria-selected={goalLevel === 'vision'} className={goalLevel === 'vision' ? 'on' : ''} onClick={() => setGoalLevel('vision')}>🌟 Vision</button>
      </div>
      {goalLevel === 'goals'
        ? goalsPage
        : goalLevel === 'todo'
          ? <Todo />
          : <Tabbed label="👤 Personal" before={[['🗂️ All', <StatementCard key="all" side="*" />]]} main={<StatementCard side="life" />} more={[['💼 Work', <StatementCard key="work" side="work" />]]} />}
    </>
  );
}
