'use client';
import { autoSaver } from '@/lib/autosave';
import { moveTodoGoals } from '@/lib/goalTodo';
import { Fragment, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { overdueSinceText } from '@/lib/resources';
import { ALL_BIZ, bizIds, C, delegName, jobLabel, onSide, rowScope, Side, sideDefaults, timeOfDay, wcatIcon, wcatValues, inBiz } from '@/lib/config';
import { useStore } from '@/lib/store';
import { useScope } from '@/lib/scope';
import { useLocalPreference } from '@/lib/useLocalPreference';
import { overviewMatches, searchOverviewTasks } from '@/lib/goalsSearch';
import { hasStatement, PERSONAL, savedStatement, statementOf } from '@/lib/statements';
import { fmtDate, fmtTime, ld, money, today, weekStartOf } from '@/lib/util';
import { NavCtx } from '@/lib/navigation';
import { budHave, budNeed, stockAs } from '@/lib/budstock';
import { PROD_CATS_KEY, prodCatNames, prodLabel, SUB_SEP } from '@/lib/categories';
import { ArchivedFold, ChartModeToggle, Pie, Stat, Stats, Tabbed, useChartMode } from '../ui';
import { Projects } from '../Projects';
import { Scratchpad } from '../Scratchpad';
import { AttImg, checkItems, ChecklistView, Crud, FoldAllBar, FoldBtn, Hint, LinkText, safeText, statusCls, tickChecklistItem, useFolded } from '../Crud';
import { summaryWorkName, Todo, TodoAnalytics, todoCatLabel, useTodoEditor } from './planner';
import { startsWithAction } from '@/lib/sentence';
export { startsWithAction } from '@/lib/sentence';
import { Budget } from './finance';
import { VisionBoard } from './VisionBoard';
import { placeManyIn, usePointerSort } from '../PointerSort';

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

const GOALS_WORK_VISIBILITY: Record<string, boolean> = {};
const workOwners = (list: (key: string) => any[]): [string, string][] => [
  ...list('biz').map((business): [string, string] => [String(business.id), `🏢 ${business.name}`]),
  ...list('wk').map((job): [string, string] => [`wk:${job.id}`, jobLabel(job)]),
];

/** 🌟 Vision and mission at the top of Goals: your own, and a separate one for each business and job. */
function StatementCard({ side, query = '', showBoard = false, visibleWork }: { side: Side; query?: string; showBoard?: boolean; visibleWork?: Set<string> }) {
  const { S, list, setKey } = useStore();
  const work = workOwners(list).filter(([id]) => !visibleWork || visibleWork.has(id));
  const owners: [string, string][] = side === 'life' ? [[PERSONAL, '👤 Personal']] : side === 'work' ? work : [[PERSONAL, '👤 Personal'], ...work];
  const shownOwners = owners.filter(([id, label]) => { const st = statementOf(S, id); return overviewMatches(query, label, st.vision, st.mission); });
  const [picked, setPicked] = useState('');
  const [edit, setEdit] = useState(false);
  if (!shownOwners.length) return query.trim() ? <p className="mu">No vision or mission matches this search.</p> : null;
  const owner = shownOwners.some(([o]) => o === picked) ? picked : shownOwners[0][0];
  const name = shownOwners.find(([o]) => o === owner)![1], mine = owner === PERSONAL;
  const st = statementOf(S, owner), empty = !hasStatement(st);
  const pick = shownOwners.length > 1 ? (
    <select value={owner} aria-label="Whose statement" style={{ width: 'auto', marginBottom: 8 }} onChange={(e) => { setPicked(e.target.value); setEdit(false); }}>
      {shownOwners.map(([o, l]) => <option key={o} value={o}>{l}</option>)}
    </select>
  ) : null;
  return (<>
    {edit || empty ? (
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
    ) : (
      <div className="card stmt show">
        <button type="button" className="x" title="Edit this statement" onClick={() => setEdit(true)} style={{ float: 'right' }}>✏️</button>
        {pick}
        {st.vision ? <div><small>🌟 Vision</small><p>{st.vision}</p></div> : null}
        {st.mission ? <div><small>🧭 Mission</small><p>{st.mission}</p></div> : null}
        {!mine ? <p className="mu">For <b>{name.replace(/^(?:🏢 |💼 )/, '')}</b>.</p> : null}
      </div>
    )}
    {showBoard && <VisionBoard key={`board:${owner}`} owner={owner} />}
  </>);
}

const TENURES: [string, string][] = [['1 hour', 'By hour'], ['1 day', 'By day'], ['1 week', 'By week'], ['1 month', 'By month'], ['1 quarter', 'By quarter'], ['1 year', 'By year'], ['5 years', 'By 5 years'], ['10 years', 'By 10 years'], ['Lifetime', 'Lifetime']];
const GOAL_STATUSES = ['Not started', 'In progress', 'On hold', 'Completed'];
const TODAY_SECTIONS = ['A', 'B', 'C', 'D', 'E', 'Unassigned'];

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
/**
 * 🗂️ All: the vision, open goals and open tasks on one page, each in short (no views of their own, so nothing shows
 * twice); each section opens its own tab. Follows the Personal / Work switch at the top.
 */
/** ✋ the order you dragged 📅 Today's goals and tasks into: { [date]: ["g:<id>" | "t:<id>"] } (today's only) */
export const DAY_ORDER_KEY = 'dayOrder';
const SECTION_ORDER_KEY = 'goalsOverviewSectionOrder';
const SECS = ['nextMoves', 'today', 'overdue', 'tomorrow', 'week', 'vision', 'goals', 'todo', 'asap', 'all', 'arch'];
const ALL_ITEMS_ORDER_KEY = 'goalsOverviewAllOrder';
/** ⭐ The one goal or task starred in 📅 Today: { date, key } ("g:<id>" / "t:<id>"); a new day starts with none. */
export const TODAY_STAR_KEY = 'todayStar';
/** ⭐ The one goal or task starred in ⚠️ Overdue, for each mode (🗂️ All / 👤 Personal / 💼 Work): { [mode]: "g:<id>" | "t:<id>" }. */
export const OVERDUE_STAR_KEY = 'overdueStar';
/** `today`: just ⚠️ Overdue, 📅 Today (goals and tasks due today) and ⚡ Buy ASAP, for Overview; `open` then goes to Vision and Goals. */
// 🧭 a row's area, 📍 its place and 🤝 who it's delegated to, as words (for its sentence and for sorting)
const summaryArea = (list: (k: string) => any[], k: 'goal' | 'todo', r: any) => String((k === 'goal' ? (r.area ? prodLabel(list(PROD_CATS_KEY), r.area) : r.wcat || '') : todoCatLabel(list, r)) || '');
const summaryPlace = (list: (k: string) => any[], r: any) => {
  const pv = String(r.plc || ''), room = pv.startsWith('room:') ? list('room').find((x: any) => `room:${x.id}` === pv) : null;
  if (pv.startsWith('bldg:')) return String(list('bldg').find((b: any) => `bldg:${b.id}` === pv)?.name || '');
  if (pv.startsWith('sect:')) return String(list('sect').find((x: any) => `sect:${x.id}` === pv)?.name || ''); // 🏘️ a sector / locality
  return room ? String(room.name || '') : pv ? String(list('plc').find((x: any) => String(x.id) === pv)?.title || '') : '';
};
const summaryDelegate = (list: (k: string) => any[], r: any) => (r.deleg ? String(delegName(list, r.deleg) || '') : '');
/**
 * 🗣️ each row as a sentence: a to-do "Do {name} of {area} at {place} before the end of {date} at {time} to {purpose}.
 * Assigned to {who}.", a goal the same with "Complete"; parts not filled in are left out
 */
function summaryTagsText(value: unknown): string {
  const values = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  const tags = [...new Set(values.filter((tag): tag is string => typeof tag === 'string')
    .map(tag => tag.trim().replace(/^#+/, '').trim()).filter(Boolean))];
  return tags.map(tag => `#${tag}`).join(' ');
}

function goalTodoSummary(list: (k: string) => any[], k: 'goal' | 'todo', r: any, subtasks = 0) {
  const name = String((k === 'goal' ? safeText(r.title) : r.text) || '').trim() || (k === 'goal' ? 'this goal' : 'this');
  const area = summaryArea(list, k, r);
  const date = r[k === 'goal' ? 'by' : 'due'], time = r[k === 'goal' ? 'byT' : 'dueT'];
  const why = String(r.why || '').trim().replace(/^to\s+/i, '');
  const who = summaryDelegate(list, r);
  const work = summaryWorkName(list, r);
  const tags = summaryTagsText(r.tags);
  // 📍 Place at: a place, or a room ("room:<id>") of one
  const place = summaryPlace(list, r);
  // a name that already starts with an action ("Give …", "Call …", "Run …") reads on its own, without "Do" / "Complete"
  const lead = startsWithAction(name) ? '' : k === 'goal' ? 'Complete ' : 'Do ';
  return (
    <span className="ov-sentence">
      {lead}<b>{name}</b>
      {area ? <> of <b>{area}</b></> : null}
      {place ? <> at <b><u className="ov-place">{place}</u></b></> : null}
      {date ? <> before the end of <b>{fmtDate(date)}</b></> : null}
      {time ? <> at <b>{fmtTime(time)}</b>{timeOfDay(time) ? <> (<b>{timeOfDay(time).replace(/^\S+\s/, '')}</b>)</> : null}</> : null}
      {why ? <> to <b>{why}</b></> : null}.
      {' '}Assigned to <b>{who || 'me'}</b>.
      {work ? <> For <b>{work}</b>.</> : null}
      {subtasks ? ` · ${subtasks} sub-task${subtasks === 1 ? '' : 's'}` : null}
      {tags ? ` · ${tags}` : null}
    </span>
  );
}

const moveIsBlank = (text?: string) => !String(text ?? '').replace(/[\p{Default_Ignorable_Code_Point}]/gu, '').trim();
const moveTextKey = (text?: string) => String(text ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();

function NextMove({ number, enabled, highlight, owner = 'all', showOwner = false, starred = false, onStar, summary, onStatus }: { number: number; enabled: boolean; highlight: boolean; owner?: 'life' | 'work' | 'all'; showOwner?: boolean; starred?: boolean; onStar?: () => void; summary: (text: string) => ReactNode; onStatus?: (text: string, status: string) => void }) {
  const { S, setKey, readOnly } = useStore();
  const key = owner === 'all' ? `goalsNextMove${number}` : `goalsNextMove${owner}${number}`;
  const saved = S[key];
  const [text, setText] = useState<string>(saved?.text || '');
  const typing = useRef(false);
  const save = useRef(setKey);
  save.current = setKey;
  const saver = useRef(autoSaver<string>(value => {
    typing.current = false;
    save.current(key, { text: value, status: 'Not started', done: false });
  }, 500)).current;
  useEffect(() => saver.flush, [saver]);
  useEffect(() => { if (!typing.current) setText(saved?.text || ''); }, [saved]);
  const status = String(saved?.status || (saved?.done ? 'Completed' : 'Not started'));
  const done = status === 'Completed';
  return (
    <div className={'ov-row-body ov-item-line ov-move-item' + (starred ? ' ov-move-starred' : '')} data-sort-zone={enabled ? `next-move-${number}${showOwner ? `-${owner}` : ''}` : undefined}
      style={highlight ? { outline: '2px solid var(--ac)', outlineOffset: -2, borderRadius: 8 } : undefined}>
      <div className="ov-namecell">
        <span className="ov-name-row">
          <span className="mu ov-move-number">{number}.</span>
          {showOwner ? <span className="mu" aria-label={owner === 'life' ? 'Personal move' : 'Work move'}>{owner === 'life' ? '👤' : '💼'}</span> : null}
          {onStar ? <button type="button" className={'ov-star ov-move-star' + (starred ? ' on' : '')} aria-pressed={starred} aria-label={starred ? `Remove the star from ${text}` : `Star ${text}`} title={starred ? 'Remove the star' : 'Star this goal or task'} onClick={onStar}>{starred ? '⭐' : '☆'}</button> : null}
          {moveIsBlank(text) ? <input className="ov-t ov-move-edit" type="text" aria-label={`Next move ${number}`} placeholder="Enter a move…" readOnly={readOnly}
            value={text} onBlur={saver.flush} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }}
            onChange={event => {
              const value = event.target.value;
              typing.current = true;
              setText(value);
              saver.change(value);
              // Slot availability must change before a drag starts, even without blur.
              if (done || moveIsBlank(value) || moveIsBlank(text)) saver.flush();
            }} /> : <span className="ov-t ov-move-summary" style={{ textDecoration: done ? 'line-through' : undefined }}>{summary(text)}</span>}
        </span>
      </div>
      {starred ? <label className="ov-control"><span className="ov-control-label">Status</span>
        <select className={'tag goal-status-chip s-' + status.toLowerCase().replace(/\s+/g, '-')} aria-label={`Status for move ${number}`} title="🔖 Status" value={status} disabled={readOnly || moveIsBlank(text)} onChange={event => {
          const nextStatus = event.target.value;
          saver.flush();
          onStatus?.(text, nextStatus);
          setKey(key, nextStatus === 'Completed'
            ? { text: '', status: 'Not started', done: false }
            : { ...saved, text: text.trim(), status: nextStatus, done: false });
        }}>{GOAL_STATUSES.map(status => <option key={status} value={status}>{status === 'Completed' ? '🏆 ' : status === 'In progress' ? '▶️ ' : status === 'On hold' ? '⏸️ ' : '🔖 '}{status}</option>)}</select>
      </label> : null}
    </div>
  );
}

export function GoalsOverview({ open, today: compact = false }: { open: (level: 'goals' | 'todo' | 'vision') => void; today?: boolean }) {
  const { list, patch, S, setKey, readOnly } = useStore();
  const scope = useScope();
  const [query, setQuery] = useState('');
  // 🏔️ Goals' order: ✋ yours (dragged, kept on each goal), by deadline or by status; remembered in this browser
  const [goalSort, setGoalSortState] = useState('mine');
  // ↕️ 📅 Today's and ⚠️ Overdue's own sort (remembered in this browser): ✋ your order, or by place, due, area, status, delegate
  const [daySortBy, setDaySortByState] = useState<Record<string, string>>({});
  // ↕️ section sort for other All-tab sections (remembered in this browser)
  const [secSortBy, setSecSortByState] = useState<Record<string, string>>({});
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem('lifemgr-ov-day-sort') || '{}'); if (v && typeof v === 'object') setDaySortByState(v); } catch {} }, []);
  const setDaySortBy = (day: string, v: string) => setDaySortByState((cur) => { const next = { ...cur, [day]: v }; try { localStorage.setItem('lifemgr-ov-day-sort', JSON.stringify(next)); } catch {} return next; });
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem('lifemgr-ov-sec-sort') || '{}'); if (v && typeof v === 'object') setSecSortByState(v); } catch {} }, []);
  const setSecSortBy = (sec: string, v: string) => setSecSortByState((cur) => { const next = { ...cur, [sec]: v }; try { localStorage.setItem('lifemgr-ov-sec-sort', JSON.stringify(next)); } catch {} return next; });
  useEffect(() => { try { const v = localStorage.getItem('lifemgr-ov-goal-sort'); if (v === 'mine' || v === 'due' || v === 'status') setGoalSortState(v); } catch {} }, []);
  const setGoalSort = (v: string) => { setGoalSortState(v); try { localStorage.setItem('lifemgr-ov-goal-sort', v); } catch {} };
  const STATUS_RANK: Record<string, number> = { 'Not started': 0, 'In progress': 1, 'On hold': 2, 'Completed': 3 };
  const statusRank = (r: any) => STATUS_RANK[String(r?.status || 'Not started')] ?? 9;
  const dueKeyOf = (r: any, kind: 'goal' | 'todo' | 'bud' | 'step') => {
    const date = kind === 'goal' ? r?.by : r?.due;
    const time = kind === 'goal' ? r?.byT : r?.dueT;
    return `${date || '9999-12-31'} ${time || '99:99'}`;
  };
  const areaKeyOf = (r: any, kind: 'goal' | 'todo' | 'bud' | 'step') => {
    if (kind === 'bud') return String(r?.cat || '').toLowerCase();
    const k = kind === 'step' ? (r?.kind === 'Goal' ? 'goal' : 'todo') : kind;
    return summaryArea(list, k as 'goal' | 'todo', r).toLowerCase();
  };
  const compareItems = (a: any, b: any, sortBy: string) => {
    const ad = dueKeyOf(a.row, a.kind), bd = dueKeyOf(b.row, b.kind);
    const as = statusRank(a.row), bs = statusRank(b.row);
    const aa = areaKeyOf(a.row, a.kind), ba = areaKeyOf(b.row, b.kind);
    if (sortBy === 'status') return as - bs || ad.localeCompare(bd) || aa.localeCompare(ba);
    if (sortBy === 'due-desc') return (bd === ad ? 0 : bd.localeCompare(ad)) || as - bs || aa.localeCompare(ba);
    if (sortBy === 'area') return (!aa ? 1 : 0) - (!ba ? 1 : 0) || aa.localeCompare(ba) || ad.localeCompare(bd) || as - bs;
    // due-asc (default for deadline sort)
    return ad.localeCompare(bd) || as - bs || aa.localeCompare(ba);
  };
  const matches = (r: any) => overviewMatches(query, r.title, r.text, r.name, r.why, r.notes, r.tags, r.area, r.wcat, r.cat, r.horizon);
  const side: Side = scope === 'all' ? '*' : scope;
  const work = !compact && side !== 'life' ? workOwners(list) : [];
  const [workVisibility, setWorkVisibility] = useLocalPreference(!compact ? 'lifemgr-goals-work-visibility' : undefined, GOALS_WORK_VISIBILITY);
  const knownWork = new Set(work.map(([id]) => id));
  const visibleWork = new Set(work.filter(([id]) => workVisibility[id] !== false).map(([id]) => id));
  const hidesWork = visibleWork.size < knownWork.size;
  const showForWork = (row: any) => {
    if (!hidesWork) return true;
    const refs = bizIds(row).map((id) => id.replace(/^biz:/, ''));
    if (refs.includes(ALL_BIZ)) return visibleWork.size > 0;
    if (row.work) {
      const legacy = String(row.work);
      refs.push(legacy.startsWith('biz:') ? legacy.slice(4) : legacy.includes(':') ? legacy : `wk:${legacy}`);
    }
    const linked = refs.filter((id) => knownWork.has(id));
    return !linked.length || linked.some((id) => visibleWork.has(id));
  };
  const t0 = today();
  // ⭐ at most one starred in 📅 Today: starring another moves it there, starring it again clears it
  const starKey = S[TODAY_STAR_KEY]?.date === t0 ? String(S[TODAY_STAR_KEY].key || '') : '';
  // ⭐ and one in ⚠️ Overdue, the same in every mode (👤 Personal, 💼 Work, 🗂️ All); kept as `one` (a star set
  // when each mode had its own still shows: this mode's, else 👤 Personal's or 💼 Work's)
  const ovStars: Record<string, string> = S[OVERDUE_STAR_KEY] || {};
  const ovStar = String(('one' in ovStars ? ovStars.one : ovStars[String(side)] || ovStars.life || ovStars.work || ovStars['*']) || '');
  const starred = (where: '' | 'today' | 'overdue', key: string) => (where === 'today' ? starKey === key : where === 'overdue' ? ovStar === key : false);
  const moveOwnerForSource = (source: any) => {
    const row = source.overviewGoal || source;
    const kind = source.overviewGoal || 'title' in row ? C.goal : 'text' in row ? C.todo : C.bud;
    return side === 'life' || side === 'work' ? side : rowScope(kind, row) === 'work' ? 'work' : 'life';
  };
  const removeMoveForSource = (source: any, text: string) => {
    const owner = moveOwnerForSource(source);
    [1, 2, 3].forEach(number => {
      const slot = `goalsNextMove${owner}${number}`;
      if (moveTextKey(S[slot]?.text) === moveTextKey(text)) setKey(slot, { ...S[slot], text: '', done: false });
    });
  };
  const starBtn = (key: string, name: string, where: 'today' | 'overdue' = 'today', source?: any) => {
    const on = starred(where, key);
    return <button type="button" className={'ov-star' + (on ? ' on' : '')} aria-pressed={on} title={on ? 'Remove the star' : where === 'overdue' ? 'Star it: the one overdue thing to clear first' : 'Star it: your one most important thing today'} aria-label={on ? `Remove the star from ${name}` : `Star ${name}`}
      onClick={(e) => {
        e.stopPropagation();
        if (on) {
          if (where === 'overdue') setKey(OVERDUE_STAR_KEY, { one: '' });
          else setKey(TODAY_STAR_KEY, null);
          if (source) removeMoveForSource(source, String(source.text || source.title || source.name || name).trim());
          return;
        }
        if (!source) {
          if (where === 'overdue') setKey(OVERDUE_STAR_KEY, { one: key });
          else setKey(TODAY_STAR_KEY, { date: t0, key });
          return;
        }
        const itemText = String(source?.text || source?.title || source?.name || name).trim();
        const owner = moveOwnerForSource(source);
        const slots = [1, 2, 3].map(n => `goalsNextMove${owner}${n}`);
        const duplicate = slots.some(slot => moveTextKey(S[slot]?.text) === moveTextKey(itemText));
        if (!duplicate) {
          const slot = slots.find(slot => moveIsBlank(S[slot]?.text))
            ?? slots.find(slot => S[slot]?.done === true);
          if (!slot) {
            window.alert(`You can assign up to 3 goals or tasks to ${owner === 'life' ? 'Personal' : 'Work'} Next Moves. Clear a move before adding another.`);
            return;
          }
          if (itemText) setKey(slot, { text: itemText, status: source.status || 'Not started', done: source.status === 'Completed' });
        }
        if (where === 'overdue') setKey(OVERDUE_STAR_KEY, { one: key });
        else setKey(TODAY_STAR_KEY, { date: t0, key });
      }}>{on ? '⭐' : '☆'}</button>;
  };
  const tomorrow = new Date(t0 + 'T12:00');
  tomorrow.setDate(tomorrow.getDate() + 1);
  const t1 = ld(tomorrow);
  const weekEnd = new Date(weekStartOf(t0) + 'T12:00');
  weekEnd.setDate(weekEnd.getDate() + 6);
  const lastDayOfWeek = ld(weekEnd);
  const thisWeek = (date: string) => date > t1 && date <= lastDayOfWeek;
  const canMoveDates = !compact && !readOnly && !query.trim();
  const yesterday = new Date(t0 + 'T12:00');
  yesterday.setDate(yesterday.getDate() - 1);
  const afterTomorrow = new Date(t1 + 'T12:00');
  afterTomorrow.setDate(afterTomorrow.getDate() + 1);
  const laterThisWeek = ld(afterTomorrow);
  const moveDates: Record<string, string> = { today: t0, overdue: ld(yesterday), tomorrow: t1 };
  if (laterThisWeek <= lastDayOfWeek) moveDates.week = laterThisWeek;
  const moveSection = (group: string) => group.startsWith('today-') ? 'today'
    : group.startsWith('overdue-') ? 'overdue' : group === 'buy-asap' ? 'asap' : group.replace(/^date-/, '');
  const moving = useRef<{ kind: 'goal' | 'todo' | 'bud' | 'step'; row: any } | null>(null);
  const destination = (section: string, kind: string, row: any) => {
    if (Object.hasOwn(moveDates, section)) return moveDates[section];
    if (section === 'goals' && kind === 'goal' && row.kind !== 'Todo') return '';
    if (section === 'todo' && (kind === 'todo' || kind === 'goal' && row.kind === 'Todo')) return '';
    if (section === 'asap' && kind === 'bud') return '';
    return undefined;
  };
  const [moveNotice, setMoveNotice] = useState('');
  useEffect(() => {
    if (!moveNotice) return;
    const timer = setTimeout(() => setMoveNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [moveNotice]);
  const moveSlots = side === '*' ? [1, 2, 3, 4, 5, 6] : [1, 2, 3];
  const moveOwner = (group: string) => group.endsWith('-work') ? 'work' : group.endsWith('-life') ? 'life' : side === 'work' ? 'work' : side === 'life' ? 'life' : 'all';
  const moveKey = (owner: string, n: number) => owner === 'all' ? `goalsNextMove${n}` : `goalsNextMove${owner}${n}`;
  useEffect(() => {
    const rows = [...list('goal'), ...list('todo')];
    const starredKeys = [...new Set([starKey, ovStar].filter(Boolean))];
    starredKeys.forEach(sourceKey => {
      const [kind, id] = sourceKey.split(':');
      const source = rows.find(row => String(row.id) === id && (kind === 'g' ? !!row.title : !row.title));
      if (!source || source.status === 'Completed' || source.done === true) return;
      const text = String(source.title || source.text || '').trim();
      if (!text) return;
      const owner = moveOwnerForSource(source);
      const slots = [1, 2, 3].map(number => moveKey(owner, number));
      if (slots.some(slot => moveTextKey(S[slot]?.text) === moveTextKey(text))) return;
      const available = slots.find(slot => moveIsBlank(S[slot]?.text))
        ?? slots.find(slot => S[slot]?.done === true);
      if (available) setKey(available, { text, status: source.status || 'Not started', done: false });
    });
  }, [S, list, setKey, side, starKey, ovStar]);
  useEffect(() => {
    const rows = [...list('goal'), ...list('todo')];
    const slots = [
      ...[1, 2, 3].flatMap(number => ['life', 'work'].map(owner => moveKey(owner, number))),
      ...[1, 2, 3, 4, 5, 6].map(number => moveKey('all', number)),
    ];
    slots.forEach(slot => {
      const move = S[slot];
      const text = String(move?.text || '').trim();
      if (!text) return;
      const item = rows.find(row => String(row.title || row.text || '').trim() === text);
      if (item && (item.status === 'Completed' || item.done === true)) {
        setKey(slot, { ...move, text: '', status: 'Not started', done: false });
      }
    });
  }, [S, list, setKey]);
  const moveOrderKey = side === '*' ? 'goalsNextMoveAllOrder' : `goalsNextMove${side}Order`;
  const savedMoveOrder: string[] = Array.isArray(S[moveOrderKey]) ? S[moveOrderKey] : [];
  const defaultMoveIds = side === '*' ? ['life1','life2','life3','work1','work2','work3'] : moveSlots.map(n => `${side}${n}`);
  const orderedMoveIds = [...new Set([...savedMoveOrder.filter(id => defaultMoveIds.includes(id)), ...defaultMoveIds])];
  const moveSort = usePointerSort((id, group, index, ids) => {
    if (group === 'next-moves' && !readOnly) {
      const rows = orderedMoveIds.map(id => ({ id }));
      const moving = rows.filter(row => ids.includes(`move:${row.id}`));
      const reordered = placeManyIn(rows, moving.length ? moving : [{ id: id.slice(5) }], Math.min(index, rows.length));
      setKey(moveOrderKey, reordered.map(row => row.id));
      return;
    }
    if (group.startsWith('next-move-') && canMoveDates && movingSource.current) {
      const { kind, row } = movingSource.current;
      dropMove(group, row, kind === 'bud');
    }
  });
  const movingSource = useRef<{ kind: 'goal' | 'todo' | 'bud' | 'step'; row: any } | null>(null);
  const openSlot = (group: string, ownerOverride?: string) => {
    const preferred = Number(group.slice('next-move-'.length));
    const owner = ownerOverride || moveOwner(group), candidates = owner === 'all' ? moveSlots : [1, 2, 3];
    return candidates.find(n => moveIsBlank(S[moveKey(owner, n)]?.text))
      ?? candidates.find(n => S[moveKey(owner, n)]?.done === true);
  };
  const dropMove = (group: string, row: any, purchase = false) => {
    if (!canMoveDates || !group.startsWith('next-move-') || !row) return;
    let owner = moveOwner(group);
    if (owner === 'all' && side === '*' && group === 'next-move-auto') {
      const source = row.overviewGoal || row.overviewBudget || row;
      owner = rowScope(source.title ? C.goal : C.todo, source) === 'work' ? 'work' : 'life';
    }
    const slot = openSlot(group, owner);
    if (!slot) {
      window.alert(`You can assign up to 3 goals or tasks to ${owner === 'life' ? 'Personal' : owner === 'work' ? 'Work' : 'Personal and Work'} Next Moves. Clear a move before adding another.`);
      return;
    }
    const item = row.overviewBudget || row;
    const text = purchase || row.overviewBudget
      ? `Buy ${safeText(item.name).replace(/^buy\s+/i, '')}`
      : safeText(item.title || item.text);
    if (!text.trim()) return;
    const keys = owner === 'all' ? [1, 2, 3, 4, 5, 6].map(n => `goalsNextMove${n}`) : [1, 2, 3].map(n => moveKey(owner, n));
    if (keys.some(key => moveTextKey(S[key]?.text) === moveTextKey(text))) return;
    const source = row.overviewGoal || row;
    setKey(moveKey(owner, slot), { text, status: source.status || 'Not started', done: source.status === 'Completed' });
    setMoveNotice('');
    if (shut.has('nextMoves')) flipSec('nextMoves');
  };
  const dateMoveSort = usePointerSort((_id, group) => {
    if (!canMoveDates || !moving.current) return;
    const { kind, row } = moving.current;
    if (group.startsWith('next-move-')) return dropMove(group, row, kind === 'bud');
    const section = moveSection(group);
    const date = destination(section, kind, row);
    if (date === undefined) return;
    const edited = new Date().toISOString();
    const todayGroup = group.startsWith('today-') ? group.slice(6) : '';
    const todaySection = TODAY_SECTIONS.includes(todayGroup) ? todayGroup === 'Unassigned' ? '' : todayGroup : undefined;
    const unchanged = (previous: string) => previous === date
      || (section === 'overdue' && previous && previous < t0)
      || (section === 'week' && thisWeek(previous));
    const changes = (record: any, key: string) => {
      const dateChanged = !unchanged(record[key] || '');
      const groupChanged = todaySection !== undefined && (record.todaySection || '') !== todaySection;
      if (!dateChanged && !groupChanged) return null;
      return {
        ...(dateChanged ? { [key]: date } : {}),
        ...(todaySection !== undefined && (groupChanged || dateChanged) ? { todaySection, todayOrder: undefined } : {}),
      };
    };
    if (kind === 'step') {
      const { parent, index } = row.stepSource;
      const liveParent = list('goal').find(goal => goal.id === parent.id);
      const steps = checkItems(liveParent?.steps);
      const step = steps[index];
      if (!step || step.t !== row.title) return;
      const update = changes(step, 'date');
      if (!update) return;
      steps[index] = { ...step, ...update } as typeof step;
      patch('goal', parent.id, { steps, edited });
    } else {
      const update = changes(row, kind === 'goal' ? 'by' : 'due');
      if (update) patch(kind, row.id, { ...update, edited });
    }
  });
  const dateZone = (section: string) => {
    if (canArrange || !canMoveDates || (section === 'week' && !moveDates.week)) return {};
    const active = moving.current;
    return {
      ...dateMoveSort.zone(`date-${section}`, 0),
      'data-reschedule-target': active && dateMoveSort.at && moveSection(dateMoveSort.at.group) === section
        && destination(section, active.kind, active.row) !== undefined ? 'true' : undefined,
    };
  };
  const moveGrip = (kind: 'goal' | 'todo' | 'bud' | 'step', row: any, name: string) => {
    if (!canMoveDates) return null;
    const pointerDown = moveSort.item(`source:${kind}:${row.id}`, 'move-source', 0).onPointerDown;
    return <span className="fclear ov-all-grip ov-move-grip" title={`Drag ${name} to reschedule`} aria-hidden="true" onPointerDown={event => {
      event.stopPropagation();
      movingSource.current = { kind, row };
      pointerDown(event);
    }}>↔</span>;
  };
  // ✋ 📅 Today's goals and tasks in your own order (drag them): kept for today only, as "g:<id>" / "t:<id>"
  // ✋ 📅 Today's and ⚠️ Overdue's order: { [today's date]: [...], overdue: [...] } (an old day's order is dropped)
  const orders: Record<string, string[]> = S[DAY_ORDER_KEY] || {};
  const secKey = (day: string) => (day === 'today' ? t0 : 'overdue');
  const inDayOrder = (rows: any[], pre: string, day: string) => {
    const order = orders[secKey(day)] || [];
    const at = (r: any) => { const i = order.indexOf(`${pre}:${r.id}`); return i < 0 ? 1e9 : i; };
    return rows.map((r, i) => [r, i] as const).sort((a, b) => at(a[0]) - at(b[0]) || a[1] - b[1]).map(([r]) => r);
  };
  const daySorted = useRef<Record<string, any[]>>({});
  const daySort = usePointerSort((_id, group, index, ids) => {
    if (group.startsWith('next-move-')) {
      const rows = daySorted.current[`overdue-${_id[0]}`] || [];
      const todayRows = daySorted.current[`today-${_id[0]}`] || [];
      return dropMove(group, [...rows, ...todayRows].find(row => String(row.id) === _id.slice(2)));
    }
    // group: "<today|overdue>-<g|t>"
    const [day, kind] = group.split('-'), pre = kind;
    const rows = daySorted.current[group] || [];
    const moved = ids.map((id) => rows.find((r: any) => `${pre}:${r.id}` === id)).filter(Boolean);
    if (!moved.length) return;
    const mine = placeManyIn(rows, moved, index).map((r: any) => `${pre}:${r.id}`);
    const previous = orders[secKey(day)] || [];
    const visibleKeys = new Set(mine);
    let next = 0;
    const order = hidesWork
      ? [...previous.map((key) => visibleKeys.has(key) ? mine[next++] : key), ...mine.slice(next)]
      : [...mine, ...previous.filter((key) => !key.startsWith(`${pre}:`))];
    setKey(DAY_ORDER_KEY, { [t0]: orders[t0] || [], overdue: orders.overdue || [], [secKey(day)]: order });
  });
  const todayItemsRef = useRef<any[]>([]);
  const todayGroupsRef = useRef<Record<string, any[]>>({});
  const saveTodayPosition = (entry: any, section: string, order: number) => {
    const todaySection = section === 'Unassigned' ? '' : section;
    const edited = new Date().toISOString();
    if (entry.target.kind === 'step') {
      const parent = list('goal').find((goal: any) => String(goal.id) === String(entry.target.row.id));
      const steps = checkItems(parent?.steps);
      const step = steps[entry.target.index];
      if (!parent || !step || (step.todaySection || '') === todaySection && step.todayOrder === order) return;
      steps[entry.target.index] = { ...step, todaySection, todayOrder: order };
      patch('goal', parent.id, { steps, edited });
      return;
    }
    const row = entry.target.row;
    if ((row.todaySection || '') === todaySection && row.todayOrder === order) return;
    patch(entry.target.kind, row.id, { todaySection, todayOrder: order, edited });
  };
  const todaySort = usePointerSort((_id, group, index, ids) => {
    if (group.startsWith('next-move-')) return dropMove(group, todayItemsRef.current.find(entry => entry.id === _id)?.row);
    const section = group.replace(/^today-/, '');
    if (!TODAY_SECTIONS.includes(section)) return;
    const target = todayGroupsRef.current[section] || [];
    const moved = ids.map((id) => todayItemsRef.current.find((entry) => entry.id === id)).filter(Boolean);
    if (!moved.length) return;
    placeManyIn(target, moved, index).forEach((entry, order) => saveTodayPosition(entry, section, order));
  });
  const openGoals = list('goal').filter((g: any) => onSide(g, side) && !g.arch && g.status !== 'Completed');
  const goalItems = openGoals.filter(showForWork);
  const sortedGoals = openGoals.filter((g: any) => g.kind !== 'Todo' && matches(g)).sort((a: any, b: any) => {
    const due = String(a.by || '9999-12-31').localeCompare(String(b.by || '9999-12-31'));
    const status = Number(b.status === 'In progress') - Number(a.status === 'In progress');
    if (goalSort === 'mine') return (a.ord ?? 1e9) - (b.ord ?? 1e9) || due || status;
    return (goalSort === 'status' ? status || due : due || status) || (a.ord ?? 1e9) - (b.ord ?? 1e9);
  });
  const goals = sortedGoals.filter(showForWork);
  const datedSteps = goalItems.flatMap((parent: any) => checkItems(parent.steps).flatMap((step, index) => {
    if (!step.date || !step.t.trim() || step.d) return [];
    const row = {
      id: `goal-step:${parent.id}:${index}`, title: step.t, text: step.t,
      by: step.date, due: step.date, byT: step.time, dueT: step.time,
      area: parent.area, cat: parent.area, wcat: parent.wcat, plc: parent.plc, deleg: step.g || parent.deleg,
      share: parent.share, biz: parent.biz, kind: step.kind === 'Goal' ? 'Goal' as const : 'Todo' as const,
      todaySection: step.todaySection, todayOrder: step.todayOrder,
      stepSource: { parent, index },
    };
    return matches(row) || matches(parent) ? [row] : [];
  }));
  const urgentPurchases = list('bud').filter((b: any) => !b.arch && b.important && b.urgent && !b.stock)
    .sort((a: any, b: any) => (a.asapOrder ?? Infinity) - (b.asapOrder ?? Infinity) || 0);
  const asap = urgentPurchases.filter((b: any) => onSide(b, side) && showForWork(b) && matches(b));
  // ⚡ Buy ASAP lists only the unscheduled ones: one with a date is a "Buy …" task on that day (📅 Today, ⚠️ Overdue, 🌅 Tomorrow or ✅ Todo)
  const asapOpen = asap.filter((b: any) => !b.due);
  const openTasks = [
    ...list('todo').filter((r: any) => !r.arch && r.status !== 'Completed' && showForWork(r) && (side === '*' || [side, 'both'].includes(rowScope(C.todo, r)))),
    ...goalItems.filter((g: any) => g.kind === 'Todo').map((g: any) => ({
      ...g, id: `goal-todo:${g.id}`, parent: g.parent ? `goal-todo:${g.parent}` : '',
      text: g.title, due: g.by, overviewGoal: g,
    })),
    // ⚡ a Buy ASAP item with a date reads as a task: "Buy …"
    ...asap.filter((b: any) => b.due).map((b: any) => ({ ...b, id: `budget:${b.id}`, parent: '', text: /^buy\b/i.test(String(b.name || '')) ? b.name : `Buy ${b.name || 'item'}`, overviewBudget: b })),
  ]
    .sort((a: any, b: any) => String(a.due || '9999').localeCompare(String(b.due || '9999')) || (a.ord ?? 1e9) - (b.ord ?? 1e9));
  const tasks = searchOverviewTasks(openTasks, query, matches);
  const MAX = query.trim() ? Infinity : 12;
  const [goalCount, setGoalCount] = useState(12);
  const [taskCount, setTaskCount] = useState(12);
  const [allCount, setAllCount] = useState(24);
  const goalLimit = query.trim() ? Infinity : goalCount;
  const taskLimit = query.trim() ? Infinity : taskCount;
  // ⚡ Buy ASAP (as in Budget): items that are Important, Urgent and out of stock
  const nav = useContext(NavCtx);

  const price = (b: any) => +b.cur || +b.ideal || +b.min || 0;
  // ＋ the rest of them, right here (not off to Budget)
  const [allAsap, setAllAsap] = useState(false);
  const shownAsap = allAsap ? asapOpen : asapOpen.slice(0, MAX);
  const canReorderAsap = !compact && !readOnly && shownAsap.length > 1;
  const asapIds = shownAsap.map((b: any) => `asap:${b.id}`);
  const asapSort = usePointerSort((_id, group, index, ids) => {
    if (group.startsWith('next-move-')) return dropMove(group, shownAsap.find(row => `asap:${row.id}` === _id), true);
    if (group !== 'buy-asap' || !canReorderAsap) return;
    const moved = shownAsap.filter((b: any) => ids.includes(`asap:${b.id}`));
    if (!moved.length) return;
    const ordered = placeManyIn(shownAsap, moved, Math.min(index, shownAsap.length));
    if (ordered.every((b, i) => b === shownAsap[i])) return;

    // Keep hidden purchases in their slots when only part of the Budget list is visible.
    const visible = new Set(shownAsap.map((b: any) => b.id));
    let next = 0;
    urgentPurchases.forEach((b: any, i: number) => {
      const item = visible.has(b.id) ? ordered[next++] : b;
      if (item.asapOrder !== i) patch('bud', item.id, { asapOrder: i });
    });
  });
  // a click anywhere on a row opens it, except on its own controls (tick box, status, ▸ / ▾)
  const rowOpen = (fn: () => void) => (e: any) => { if (!(e.target as HTMLElement).closest('input, select, label, .grp-fold, .fclear, a')) fn(); };
  // ✏️ a task opens in its edit pop-up, right here
  const [taskEditor, editTask, addTask] = useTodoEditor();
  // ＋ a goal, in the Goals list's own add pop-up
  const goalApi = useRef<any>(null);
  const budgetApi = useRef<{ edit: (row: any) => void } | null>(null);
  // ✅ tasks by priority (the Eisenhower matrix), each group under a divider; due date first within a group
  const PRIO: [string, boolean, boolean][] = [['🔥 Do first', true, true], ['📅 Schedule', true, false], ['🤝 Delegate', false, true], ['🗑️ Eliminate', false, false]];
  const prioOf = (r: any) => PRIO.findIndex(([, imp, urg]) => !!r.important === imp && !!r.urgent === urg);
  // ↳ a sub-task goes under its task (▸ / ▾ shows or hides them), not in the list on its own
  const taskIds = new Set(tasks.map((r: any) => String(r.id)));
  const kidsOf = (r: any) => tasks.filter((x: any) => String(x.parent ?? '') === String(r.id));
  // which dated section a task is in, or '' for the general Todo section
  const secOf = (d: any) => { const v = String(d || ''); return !v ? '' : v === t0 ? 'today' : v < t0 ? 'overdue' : v === t1 ? 'tomorrow' : thisWeek(v) ? 'week' : ''; };
  const sameTodaySection = (a: any, b: any) => compact || side !== '*' || String(a.todaySection || '') === String(b.todaySection || '');
  // ↳ its sub-tasks shown under it (▸ / ▾): those with no date of their own or due in the same section; one due in
  // another section is listed there instead, so nothing shows twice
  const kidsUnder = (r: any) => kidsOf(r).filter((x: any) => {
    const parentSection = secOf(r.due), childSection = secOf(x.due);
    return (parentSection !== 'today' || !x.due || sameTodaySection(x, r))
      && (childSection === parentSection || (!childSection && (!x.due || parentSection !== 'week')));
  });
  const taskById = new Map(tasks.map((r: any) => [String(r.id), r]));
  // a sub-task that's under its task in this section isn't listed on its own as well
  const underParentIn = (r: any) => {
    const p = r.parent ? taskById.get(String(r.parent)) : null;
    return !!p && secOf(p.due) === secOf(r.due) && (secOf(r.due) !== 'today' || sameTodaySection(p, r));
  };
  // Today, Overdue and This week have their own sections above the general goals and tasks.
  const inTodayOrOverdue = (d: any) => !!d && String(d) <= t0;
  const allRestGoals = sortedGoals.filter((g: any) => !inTodayOrOverdue(g.by) && g.by !== t1 && !thisWeek(String(g.by || '')));
  const restGoals = allRestGoals.filter(showForWork);
  const goalDrag = usePointerSort((_id, group, index, ids) => {
    if (group.startsWith('next-move-')) return dropMove(group, restGoals.find(row => `g:${row.id}` === _id));
    if (group !== 'goals') return;
    const moved = ids.map((id) => restGoals.find((g: any) => `g:${g.id}` === id)).filter(Boolean);
    if (!moved.length) return;
    const ordered = placeManyIn(restGoals, moved, index);
    if (ordered.every((goal, i) => goal === restGoals[i])) return;
    let next = 0;
    allRestGoals.forEach((row: any, i: number) => {
      const goal = showForWork(row) ? ordered[next++] : row;
      if (goal.ord !== i) patch('goal', goal.id, { ord: i, edited: new Date().toISOString() });
    });
  });
  // Keep weekly tasks in their dated section and retain later-dated children in the general list.
  const todoTasks = tasks.filter((r: any) => !inTodayOrOverdue(r.due) && r.due !== t1 && !thisWeek(String(r.due || '')));
  const byPrio = todoTasks.filter((r: any) => !r.parent || !taskIds.has(String(r.parent))
    || (r.due && secOf(taskById.get(String(r.parent))?.due) === 'week' && secOf(r.due) === ''))
    .sort((a: any, b: any) => prioOf(a) - prioOf(b));
  const shownTasks = byPrio.slice(0, taskLimit);
  const [openKids, setOpenKids] = useState<Set<string>>(new Set());
  const flipKids = (r: any) => setOpenKids((o) => { const n = new Set(o); if (n.has(String(r.id))) n.delete(String(r.id)); else n.add(String(r.id)); return n; });
  // ▾ / ▸ each section folds by its title (remembered in this browser); ⊟ Collapse all / ⊞ Expand all does every section and sub-task list
  const FOLD_KEY = compact ? 'lifemgr-goalsov-shut-today' : 'lifemgr-goalsov-shut';
  const [shut, setShut] = useState<Set<string>>(new Set());
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(FOLD_KEY) || '[]');
      // 🎯 All in Vision and Goals must open with Next Moves visible, even if an old saved fold hid it.
      setShut(new Set(Array.isArray(saved) ? saved.filter((key) => compact || key !== 'nextMoves') : []));
    } catch {}
  }, [FOLD_KEY, compact]);
  const saveShut = (n: Set<string>) => { try { localStorage.setItem(FOLD_KEY, JSON.stringify([...n])); } catch {} return n; };
  const flipSec = (key: string) => setShut((o) => { const n = new Set(o); if (n.has(key)) n.delete(key); else n.add(key); return saveShut(n); });
  const allShut = SECS.every((k) => shut.has(k));
  const canArrange = !compact && allShut && !readOnly;
  const savedSections: string[] = Array.isArray(S[SECTION_ORDER_KEY]) ? S[SECTION_ORDER_KEY] : [];
  const showVision = false;
  const sectionOrder = compact ? []
    : [...new Set([...savedSections.filter(key => SECS.includes(key)), ...SECS])];
  const sectionSort = usePointerSort((id, group, index) => {
    if (!canArrange || group !== 'overview-sections' || !sectionOrder.includes(id)) return;
    const rows = sectionOrder.map(id => ({ id }));
    const next = placeManyIn(rows, [{ id }], index).map(row => row.id);
    if (next.some((key, i) => key !== sectionOrder[i])) setKey(SECTION_ORDER_KEY, next);
  });
  const sectionProps = (key: string) => {
    if (!canArrange) return {};
    const item = sectionSort.item(key, 'overview-sections', sectionOrder.indexOf(key));
    return {
      ...item,
      onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
        if (!(event.target as Element).closest('button:not(.ov-section-grip), select, input')) item.onPointerDown(event);
      },
      onClickCapture: undefined,
    };
  };
  const sectionGrip = (name: string) => canArrange ? (
    <button type="button" className="fclear ov-all-grip ov-section-grip" aria-label={`Reorder ${name} section`}
      aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown" title="Drag section or press Alt + ↑ / ↓">⠿</button>
  ) : null;
  const sectionMarker = (index: number) => canArrange && sectionSort.showsAt('overview-sections', index, sectionOrder)
    ? <div className="goal-drop-ph" data-sort-ph aria-hidden="true">Drop section here</div> : null;
  const foldAllSecs = (close: boolean) => {
    setShut(saveShut(new Set(close ? SECS : [])));
    setOpenKids(close ? new Set() : new Set(tasks.filter((r: any) => kidsOf(r).length).map((r: any) => String(r.id))));
  };
  const secCls = (key: string, cls = 'card ov-sec') => cls + (shut.has(key) ? ' ov-shut' : '');
  const foldH = (key: string, name: string) => ({
    className: 'ov-fold-h', role: 'button', tabIndex: 0, 'aria-expanded': !shut.has(key), title: shut.has(key) ? `Show ${name}` : `Hide ${name}`,
    onClick: () => flipSec(key), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flipSec(key); } },
  });
  // 🗄️ archive: off every list here (a task takes its sub-tasks with it), into 🗄️ Archived at the end; ↩️ brings it back
  const now = () => new Date().toISOString();
  const archiveTask = (r: any) => {
    const kind = r.overviewGoal ? 'goal' : 'todo', row = r.overviewGoal || r;
    const ids = new Set<string>([String(row.id)]);
    let grew = true;
    while (grew) { grew = false; list(kind).forEach((x: any) => { if (x.parent && ids.has(String(x.parent)) && !ids.has(String(x.id)) && !x.arch && x.status !== 'Completed') { ids.add(String(x.id)); grew = true; } }); }
    list(kind).filter((x: any) => ids.has(String(x.id))).forEach((x: any) => patch(kind, x.id, { arch: true, ...(String(x.id) === String(row.id) ? {} : { archBy: String(row.id) }), edited: now() }));
  };
  const unarchive = (kind: 'todo' | 'goal' | 'bud', r: any) => {
    patch(kind, r.id, { arch: false, edited: now() });
    if (kind !== 'bud') list(kind).filter((x: any) => x.arch && String(x.archBy || '') === String(r.id)).forEach((x: any) => patch(kind, x.id, { arch: false, archBy: '', edited: now() }));
  };
  const archBtn = (onArch: () => void, name: string) => <button type="button" className="fclear ov-arch" title="Archive it (🗄️ Archived, at the end)" aria-label={`Archive ${name}`} onClick={(e) => { e.stopPropagation(); onArch(); }}>🗄️</button>;
  // 🗄️ what's archived (a sub-task archived with its task goes back with it, so it isn't listed on its own)
  const archived = [
    ...list('goal').filter((g: any) => g.arch && !g.archBy && onSide(g, side) && showForWork(g) && matches(g)).map((g: any) => ['goal', g, g.kind === 'Todo' ? '✅ Task' : '🏔️ Goal', safeText(g.title)] as const),
    ...list('todo').filter((r: any) => r.arch && !r.archBy && (side === '*' || [side, 'both'].includes(rowScope(C.todo, r))) && showForWork(r) && matches(r)).map((r: any) => ['todo', r, '✅ Task', String(r.text || '')] as const),
    ...list('bud').filter((b: any) => b.arch && b.important && b.urgent && onSide(b, side) && showForWork(b) && matches(b)).map((b: any) => ['bud', b, '⚡ Buy ASAP', safeText(b.name)] as const),
  ].sort((a, b) => String(b[1].edited || '').localeCompare(String(a[1].edited || '')));
  // 🖼️ its cover photo, beside it
  const cover = (r: any) => (r?.photo ? <AttImg att={r.photo} alt="" className="ov-cover" /> : null);
  const stepRow = (row: typeof datedSteps[number], star: '' | 'today' | 'overdue' = '') => {
    const key = `${row.kind === 'Goal' ? 'g' : 't'}:${row.id}`;
    const complete = () => {
      const parent = list('goal').find((goal: any) => goal.id === row.stepSource.parent.id);
      const steps = checkItems(parent?.steps);
      if (steps[row.stepSource.index]?.t !== row.title) return;
      patch('goal', parent.id, { steps: tickChecklistItem(steps, row.stepSource.index, true), edited: new Date().toISOString() });
    };
    return (
      <li key={row.id} className={'ov-row ov-sub' + (starred(star, key) ? ' ov-starred' : '')}>
        <div className="ov-row-check"><input type="checkbox" checked={false} aria-label={`Mark “${row.title}” completed`} onChange={complete} /></div>
        <div className="ov-row-body ov-item-line ov-named">
          <div className="ov-namecell">
            <span className="ov-name-row">
              {moveGrip('step', row, row.title)}
              {star ? starBtn(key, row.title, star) : null}
              <button type="button" className="ov-t ov-open ov-sum-open" aria-label={`Open parent goal for ${row.title}`} onClick={() => goalApi.current?.edit(row.stepSource.parent)}>
                <span className="ov-sum">{goalTodoSummary(list, row.kind === 'Goal' ? 'goal' : 'todo', row)}</span>
              </button>
            </span>
            <small className="mu">↳ {safeText(row.stepSource.parent.title)}</small>
          </div>
        </div>
      </li>
    );
  };
  // `noDue`: in 📅 Today the deadline box is left out (it's today)
  const taskRow = (r: any, depth: number, seen: Set<string>, dated = false, noDue = false, star: '' | 'today' | 'overdue' = noDue ? 'today' : '', flat = false, allowStar = false): ReactNode => {
    if (r.overviewBudget) return purchaseRow(r.overviewBudget, true, star, false, undefined, false, noDue);
    if (seen.has(String(r.id))) return null;
    const sourceGoal = r.overviewGoal;
    const sourceKind = sourceGoal ? 'goal' : 'todo';
    const sourceRow = sourceGoal || r;
    const next = new Set(seen).add(String(r.id)), kids = flat ? [] : kidsUnder(r), open = !!query.trim() || openKids.has(String(r.id));
    return (
      <Fragment key={r.id}>
        <li className={'ov-row' + (depth ? ' ov-sub' : '') + (starred(star, `t:${r.id}`) ? ' ov-starred' : '')} style={depth ? { paddingLeft: 4 + depth * 24 } : undefined} onClick={rowOpen(() => sourceGoal ? goalApi.current?.edit(sourceGoal) : editTask(r))}>
          <div className="ov-row-check">
            <input type="checkbox" aria-label={`Mark “${r.text}” completed`} onChange={() => patch(sourceKind, sourceRow.id, { status: 'Completed', ...(!sourceGoal ? { done: true } : {}), edited: new Date().toISOString() })} />
            {kids.length ? <button type="button" className="grp-fold ov-fold" aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} the sub-tasks of ${r.text || 'this task'}`} title={`${open ? 'Hide' : 'Show'} its ${kids.length} sub-task${kids.length === 1 ? '' : 's'}`} onClick={() => flipKids(r)}>{open ? '▾' : '▸'}</button> : null}
          </div>
          <div className={'ov-row-body ov-item-line ov-named' + (noDue ? ' ov-nodue' : '')}>
            {/* just its sentence (the name is in it), and ⚠️ how long it's been overdue when it was moved on */}
            <div className="ov-namecell">
              <span className="ov-name-row">{moveGrip(sourceKind, sourceRow, r.text || 'task')}{star ? starBtn(`t:${r.id}`, r.text || 'this task', star, sourceGoal || r) : allowStar ? starBtn(`t:${r.id}`, r.text || 'this task', 'today', sourceGoal || r) : null}<button type="button" className="ov-t ov-open ov-sum-open" title="Open this task" aria-label={`Open ${r.text || 'this task'}`}>{cover(sourceRow)}<span className="ov-sum">{goalTodoSummary(list, sourceKind, sourceRow, kids.length)}</span></button></span>
              {overdueSinceText(sourceRow, t0) ? <small className="ov-od-since">⚠️ {overdueSinceText(sourceRow, t0)}</small> : null}
            </div>
            {chip(sourceKind, sourceRow, r.text || 'task')}
            {archBtn(() => archiveTask(r), r.text || 'this task')}
          </div>
        </li>
        {open ? kids.map((x: any) => taskRow(x, depth + 1, next)) : null}
      </Fragment>
    );
  };
  // 🔖 a status chip to change right there (Completed moves it off this list)
  const chip = (k: 'goal' | 'todo', r: any, name: string) => (
    <label className="ov-control"><span className="ov-control-label">Status</span>
    <select className={'tag goal-status-chip s-' + String(r.status || 'Not started').toLowerCase().replace(/\s+/g, '-')} value={r.status || 'Not started'} aria-label={`Status for ${name}`} title="Change status"
      onChange={(e) => patch(k, r.id, { status: e.target.value, ...(k === 'todo' ? { done: e.target.value === 'Completed' } : {}), edited: new Date().toISOString() })}>
      {GOAL_STATUSES.map((v) => <option key={v} value={v}>{v === 'Completed' ? '🏆 ' : v === 'In progress' ? '▶️ ' : v === 'On hold' ? '⏸️ ' : '🔖 '}{v}</option>)}
    </select>
    </label>
  );
  const goalRow = (g: any, noDue = false, star: '' | 'today' | 'overdue' = noDue ? 'today' : '', showType = false, allowStar = false) => (
    <li key={g.id} className={'ov-row ov-goal-row' + (starred(star, `g:${g.id}`) ? ' ov-starred' : '')} onClick={rowOpen(() => goalApi.current?.edit(g))}>
      <div className={'ov-row-body ov-item-line ov-named' + (noDue ? ' ov-nodue' : '')}>
        <div className="ov-namecell">
          <span className="ov-name-row">{moveGrip('goal', g, safeText(g.title) || 'goal')}{star ? starBtn(`g:${g.id}`, safeText(g.title) || 'this goal', star, g) : allowStar ? starBtn(`g:${g.id}`, safeText(g.title) || 'this goal', 'today', g) : null}<button type="button" className="ov-t ov-open ov-sum-open" title="Open this goal" aria-label={`Open ${safeText(g.title) || 'this goal'}`}>{cover(g)}<span className="ov-sum">{goalTodoSummary(list, 'goal', g)}</span></button></span>
          {overdueSinceText(g, t0) ? <small className="ov-od-since">⚠️ {overdueSinceText(g, t0)}</small> : null}
        </div>
        {chip('goal', g, safeText(g.title) || 'goal')}
        {archBtn(() => patch('goal', g.id, { arch: true, edited: now() }), safeText(g.title) || 'this goal')}
      </div>
    </li>
  );
  // `scheduled`: in 📅 Today / ⚠️ Overdue / 🌅 Tomorrow it reads as a task, "Buy …"
  // `star`: in 📅 Today / ⚠️ Overdue it can take that section's one ⭐ (shared with its goals and tasks)
  const purchaseRow = (b: any, scheduled = false, star: '' | 'today' | 'overdue' = '', asap = false, sortIndex?: number, allowStar = false, noDue = false) => {
    const name = safeText(b.name) || 'Untitled item';
    const title = scheduled && !/^buy\b/i.test(name) ? `Buy ${name}` : name;
    const detail = [price(b) ? money(price(b) * (+b.qty || 1)) : '', +b.qty > 1 ? `× ${b.qty}` : '', budHave(b) ? `📦 have ${budHave(b)} of ${budNeed(b)}` : ''].filter(Boolean).join(' · ');
    const singleLine = asap && !compact;
    const handle = sortIndex !== undefined ? <span className="draghd" title="Drag to reorder. With the item focused, press Alt + Up or Down." aria-hidden="true">⠿</span> : null;
    const starControl = star ? starBtn(`b:${b.id}`, `Buy ${safeText(b.name) || 'item'}`, star, allowStar ? b : undefined)
      : allowStar ? starBtn(`b:${b.id}`, `Buy ${safeText(b.name) || 'item'}`, 'today', b) : null;
    const item = <button type="button" className="ov-t ov-open withpic" title={singleLine ? title : 'Edit this budget item'} aria-keyshortcuts={sortIndex !== undefined ? 'Alt+ArrowUp Alt+ArrowDown' : undefined}>
      {b.photo ? <AttImg att={b.photo} alt="" className="logo" /> : <span className="ov-asap-icon" aria-hidden="true">⚡ </span>}
      <span className="ov-asap-title">{title}</span>
    </button>;
    return (
      <li key={`budget:${b.id}`} className={'ov-row ov-goal-row' + (singleLine ? ' ov-asap-row' : '') + (starred(star, `b:${b.id}`) ? ' ov-starred' : '') + (sortIndex !== undefined ? ' ov-drag' : '')}
        {...(sortIndex !== undefined ? asapSort.item(`asap:${b.id}`, 'buy-asap', sortIndex) : {})} onClick={rowOpen(() => budgetApi.current?.edit(b))}>
        <div className={'ov-row-body ov-item-line' + (singleLine ? ' ov-asap-line' : '')}>
          {singleLine ? <>{starControl}<div className="ov-asap-name">{moveGrip('bud', b, name)}{handle}{item}</div></>
            : <div className="ov-namecell"><span className="ov-name-row">{moveGrip('bud', b, name)}{starControl}{handle}{item}</span></div>}
          {detail || !singleLine ? <small className="mu ov-row-category" title={singleLine ? detail : undefined}>{detail}</small> : null}
          <span className={asap ? 'ov-buyasap-acts' : undefined}>
            <button type="button" className="fclear" title="Bought: mark it in stock (it leaves this list)" aria-label={singleLine ? 'Bought' : undefined}
              onClick={() => patch('bud', b.id, { ...stockAs(b, true), edited: new Date().toISOString() })}>🛒{singleLine ? <span className="ov-asap-bought-text"> Bought</span> : ' Bought'}</button>
            {archBtn(() => patch('bud', b.id, { arch: true, edited: now() }), safeText(b.name) || 'this item')}
          </span>
        </div>
      </li>
    );
  };
  const allTasks = tasks.filter(row => !row.overviewBudget);
  const savedAllOrder: string[] = Array.isArray(S[ALL_ITEMS_ORDER_KEY]) ? S[ALL_ITEMS_ORDER_KEY] : [];
  const allRanks = new Map(savedAllOrder.map((id, index) => [id, index]));
  const allItems = compact || shut.has('all') ? [] : [
    ...goals.map(row => ({ kind: 'goal' as const, row, due: row.by, time: row.byT })),
    ...allTasks.map(row => ({
      kind: 'todo' as const, row, due: row.due, time: row.overviewGoal?.byT || row.dueT,
    })),
    ...asap.map(row => ({ kind: 'budget' as const, row, due: row.due, time: '' })),
    ...datedSteps.map(row => ({ kind: 'step' as const, row, due: row.due, time: row.dueT })),
  ].map(item => ({ ...item, id: `${item.kind}:${item.row.id}` }))
    .sort((a, b) => (allRanks.get(a.id) ?? Infinity) - (allRanks.get(b.id) ?? Infinity)
      || String(a.due || '9999-12-31').localeCompare(String(b.due || '9999-12-31'))
      || String(a.time || '99:99').localeCompare(String(b.time || '99:99')));
  const allTotal = goals.length + allTasks.length + asap.length + datedSteps.length;
  const shownAll = allItems.slice(0, query.trim() ? undefined : allCount);
  const canReorderAll = !readOnly && !query.trim() && shownAll.length > 1;
  const shownAllIds = shownAll.map(item => item.id);
  const allSort = usePointerSort((_id, group, index, ids) => {
    if (group.startsWith('next-move-')) {
      const item = shownAll.find(entry => entry.id === _id);
      return dropMove(group, item?.row, item?.kind === 'budget');
    }
    if (!canReorderAll || group !== 'all-items') return;
    const selected = new Set(ids);
    const moved = shownAll.filter(item => selected.has(item.id));
    if (!moved.length) return;
    const ordered = placeManyIn(allItems, moved, Math.min(index, shownAll.length));
    if (ordered.every((item, position) => item === allItems[position])) return;
    const visible = new Set(allItems.map(item => item.id));
    const previous = [...new Set([...savedAllOrder, ...visible])];
    let next = 0;
    setKey(ALL_ITEMS_ORDER_KEY, previous.map(id => visible.has(id) ? ordered[next++].id : id));
  });
  const hoverMove = [dateMoveSort, todaySort, daySort, goalDrag, asapSort, allSort]
    .find(sort => sort.at?.group.startsWith('next-move-'))?.at?.group;
  const highlightedSlot = hoverMove ? openSlot(hoverMove) : undefined;
  const more = (n: number, level: 'goals' | 'todo', noun: string) => {
    const count = level === 'goals' ? goalCount : taskCount;
    const limit = level === 'goals' ? goalLimit : taskLimit;
    const setCount = level === 'goals' ? setGoalCount : setTaskCount;
    if (query.trim()) return null;
    return <>
      {n > limit ? <button type="button" className="fclear ov-more" onClick={() => setCount((value) => value + 12)}>+{Math.min(12, n - limit)} more {noun} →</button> : null}
      {count > 12 && n > 12 ? <button type="button" className="fclear ov-more" onClick={() => setCount(12)}>− Show fewer {noun}</button> : null}
    </>;
  };
  const sections: Record<string, ReactNode> = {
    nextMoves: !compact && (
        <section {...sectionProps('nextMoves')} className={secCls('nextMoves')} aria-label={`Next ${moveSlots.length} Moves`}
          onChangeCapture={() => setMoveNotice('')}
          data-sort-zone={canMoveDates && !canArrange ? 'next-move-auto' : undefined}
          data-reschedule-target={hoverMove ? 'true' : undefined}>
          <div className="ov-h">{sectionGrip(`Next ${moveSlots.length} Moves`)}<h3 {...foldH('nextMoves', `Next ${moveSlots.length} Moves`)}>🎯 Next {moveSlots.length} Moves</h3></div>
          <ol className="ov-list" {...moveSort.zone('next-moves', orderedMoveIds.length)}>
            {orderedMoveIds.map((moveId, index) => {
              const owner = moveId.replace(/[1-6]$/, '') as 'life' | 'work' | 'all';
              const number = Number(moveId.slice(owner.length));
              const slotKey = moveKey(owner, number);
              const moveText = String(S[slotKey]?.text || '').trim();
              const findMoveSource = (value: string) => {
                const target = value.trim();
                if (!target) return undefined;
                const taskOrGoal = [...list('goal'), ...list('todo')].find(item => String(item.title || item.text || '').trim() === target);
                if (taskOrGoal) return taskOrGoal;
                return list('bud').find(item => {
                  const raw = safeText(item.name);
                  const bought = `Buy ${raw.replace(/^buy\s+/i, '')}`;
                  return moveTextKey(raw) === moveTextKey(target) || moveTextKey(bought) === moveTextKey(target);
                });
              };
              const source = findMoveSource(moveText);
              const sourceKey = source ? `${source.title ? 'g' : source.text !== undefined ? 't' : 'b'}:${source.id}` : '';
              const todayStarred = !!sourceKey && starKey === sourceKey;
              const overdueStarred = !!sourceKey && ovStar === sourceKey;
              const isMoveStarred = Boolean(sourceKey);
              const toggleMoveStar = sourceKey ? () => {
                if (todayStarred) setKey(TODAY_STAR_KEY, null);
                if (overdueStarred) setKey(OVERDUE_STAR_KEY, { one: '' });
                setKey(slotKey, { ...S[slotKey], text: '', done: false });
                removeMoveForSource(source, moveText);
              } : undefined;
              return <li key={moveId} className="ov-row ov-drag" {...moveSort.item(`move:${moveId}`, 'next-moves', index)}><span className="draghd" title="Drag to reorder moves" aria-hidden="true">⠿</span><NextMove key={`${owner}:${number}`} number={number} owner={owner} showOwner={side === '*'} starred={isMoveStarred} onStar={toggleMoveStar} enabled={canMoveDates} highlight={highlightedSlot === number} onStatus={(value, status) => { const row = findMoveSource(value); if (row && (row.title || row.text !== undefined)) patch(row.title ? 'goal' : 'todo', row.id, { status, ...(row.text ? { done: status === 'Completed' } : {}), edited: new Date().toISOString() }); }} summary={value => { const row = findMoveSource(value); return row && (row.title || row.text !== undefined) ? goalTodoSummary(list, row.title ? 'goal' : 'todo', row) : value; }} /></li>;
            })}
          </ol>
          {moveNotice && !openSlot('next-move-auto') && <p role="status" className="mu">{moveNotice}</p>}
        </section>
    ),
    ...Object.fromEntries(([['today', '📅 TODAY', 'Today', (d: string) => d === t0], ['overdue', '⚠️ OVERDUE', 'Overdue', (d: string) => !!d && d < t0], ['tomorrow', '🌅 TOMORROW', 'Tomorrow', (d: string) => d === t1], ['week', '📆 This week', 'This week', thisWeek]] as [string, string, string, (d: string) => boolean][]).filter(([day]) => !compact || day === 'overdue' || day === 'today').map(([day, label, aria, on]) => {
        // ✋ 📅 Today and ⚠️ Overdue: drag into your own order
        const today0 = day === 'today' || day === 'overdue';
        const sortBy = daySortBy[day] || (today0 ? 'mine' : 'due-asc');
        // ↕️ sorted by a field (blanks last, then by due date & time); ✋ your order otherwise
        const src = (r: any, kind: 'g' | 't'): ['goal' | 'todo', any] => (kind === 'g' ? ['goal', r] : r.overviewGoal ? ['goal', r.overviewGoal] : ['todo', r]);
        const dueKey = (r: any, kind: 'g' | 't') => { const [k, x] = src(r, kind); return `${x[k === 'goal' ? 'by' : 'due'] || '9999-12-31'} ${x[k === 'goal' ? 'byT' : 'dueT'] || '99:99'}`; };
        const sortRows = (rs: any[], kind: 'g' | 't') => {
          const asItem = (r: any): { kind: 'goal' | 'todo' | 'bud' | 'step'; row: any } => (r.overviewBudget
            ? { kind: 'bud', row: r.overviewBudget }
            : { kind: (kind === 'g' ? 'goal' : 'todo'), row: (kind === 'g' ? r : (r.overviewGoal || r)) });
          // sort modes across sections
          if (sortBy === 'status' || sortBy === 'due-asc' || sortBy === 'due-desc' || sortBy === 'area') {
            return [...rs].sort((a, b) => {
              const A = asItem(a), B = asItem(b);
              const cmp = compareItems(A as any, B as any, sortBy === 'due-asc' ? 'due-asc' : sortBy);
              if (cmp) return cmp;
              return dueKey(a, kind).localeCompare(dueKey(b, kind));
            });
          }
          const key = (r: any) => {
            if (r.overviewBudget) return '';
            const [k, x] = src(r, kind);
            if (sortBy === 'place') return summaryPlace(list, x);
            if (sortBy === 'area-legacy') return summaryArea(list, k, x);
            if (sortBy === 'deleg') return summaryDelegate(list, x);
            return dueKey(r, kind);
          };
          return [...rs].sort((a, b) => { const ka = key(a).toLowerCase(), kb = key(b).toLowerCase(); return (!ka ? 1 : 0) - (!kb ? 1 : 0) || ka.localeCompare(kb) || dueKey(a, kind).localeCompare(dueKey(b, kind)); });
        };
        const arrange = (rs: any[], kind: 'g' | 't') => {
          if (today0 && sortBy === 'mine') return inDayOrder(rs, kind, day);
          return sortRows(rs, kind);
        };
        const stepsDue = datedSteps.filter((step) => on(step.by));
        const dayGoals = arrange([...goals.filter((g: any) => on(String(g.by || ''))), ...stepsDue.filter((step) => step.kind === 'Goal')], 'g');
        const dayTasks = arrange([...tasks.filter((r: any) => on(String(r.due || '')) && !underParentIn(r)), ...stepsDue.filter((step) => step.kind === 'Todo')], 't');
        const todayEntry = (row: any, kind: 'g' | 't', original: number) => {
          let target: any, id: string;
          if (row.stepSource) {
            target = { kind: 'step', row: row.stepSource.parent, index: row.stepSource.index };
            id = `step:${row.stepSource.parent.id}:${row.stepSource.index}`;
          } else if (row.overviewBudget) {
            target = { kind: 'bud', row: row.overviewBudget };
            id = `bud:${row.overviewBudget.id}`;
          } else if (row.overviewGoal) {
            target = { kind: 'goal', row: row.overviewGoal };
            id = `goal:${row.overviewGoal.id}`;
          } else {
            target = { kind: kind === 'g' ? 'goal' : 'todo', row };
            id = `${kind}:${row.id}`;
          }
          const stored = target.kind === 'step' ? checkItems(target.row.steps)[target.index] || {} : target.row;
          const savedSection = String(stored.todaySection || '');
          return {
            id, row, kind, target, original,
            section: TODAY_SECTIONS.includes(savedSection) ? savedSection : 'Unassigned',
            order: Number.isFinite(Number(stored.todayOrder)) ? Number(stored.todayOrder) : Infinity,
          };
        };
        const groupedToday = day === 'today' && !compact && side === '*';
        const todayEntries = groupedToday
          ? [...dayGoals.map((row: any, i: number) => todayEntry(row, 'g', i)), ...dayTasks.map((row: any, i: number) => todayEntry(row, 't', dayGoals.length + i))]
          : [];
        const entryItem = (e: any): { kind: 'goal' | 'todo' | 'bud' | 'step'; row: any } => e.row?.stepSource ? { kind: 'step', row: e.row }
          : e.row?.overviewBudget ? { kind: 'bud', row: e.row.overviewBudget }
          : { kind: (e.kind === 'g' ? 'goal' : 'todo'), row: (e.kind === 'g' ? e.row : (e.row.overviewGoal || e.row)) };
        const todayGroups = Object.fromEntries(TODAY_SECTIONS.map((section) => [section, todayEntries
          .filter((entry) => entry.section === section)
          .sort((a, b) => sortBy === 'mine'
            ? (a.order - b.order || a.original - b.original)
            : (compareItems(entryItem(a) as any, entryItem(b) as any, sortBy === 'due-asc' ? 'due-asc' : sortBy) || a.original - b.original))]));
        if (groupedToday) {
          todayItemsRef.current = todayEntries;
          todayGroupsRef.current = todayGroups;
        }
        const star = day === 'today' || day === 'overdue' ? day : '';
        const hideDue = day === 'overdue';
        const renderGoal = (row: any) => row.stepSource
          ? stepRow(row, star) : goalRow(row, hideDue || day === 'today', star);
        const renderTask = (row: any) => row.stepSource
          ? stepRow(row, star) : taskRow(row, 0, new Set(), true, hideDue || day === 'today', star);
        if (day === 'overdue' || (day === 'today' && !groupedToday)) daySorted.current = { ...daySorted.current, [`${day}-g`]: dayGoals, [`${day}-t`]: dayTasks };
        // ✋ in 📅 Today and ⚠️ Overdue, keep the legacy per-type drag order outside All's grouped view
        const drag = (group: string, rows: any[], pre: string, row: (r: any) => ReactNode) => (!groupedToday && today0 && !readOnly && !query.trim() && sortBy === 'mine' ? rows.map((r: any, i: number) => (
          <Fragment key={`${pre}:${r.id}`}>
            {daySort.showsAt(group, i, rows.map((x: any) => `${pre}:${x.id}`)) ? <li className="goal-drop-ph" aria-hidden="true">Drop here</li> : null}
            <li className="ov-drag" {...daySort.item(`${pre}:${r.id}`, group, i)} title="Drag to reorder"><ul className="ov-list ov-inner">{row(r)}</ul></li>
          </Fragment>
        )) : rows.map(row));
        const todayGroupViews = TODAY_SECTIONS.map((section) => {
          const rows = todayGroups[section] || [];
          const group = `today-${section}`;
          const ids = rows.map((entry: any) => entry.id);
          const canDrag = groupedToday && !readOnly && !query.trim() && sortBy === 'mine';
          const content = (entry: any) => entry.kind === 'g' ? renderGoal(entry.row) : renderTask(entry.row);
          return (
            <div className="ov-today-group" key={section}>
              <div className="ov-today-group-h"><b>{section}</b><span className="mu">({rows.length})</span></div>
              <ul className="ov-list ov-today-group-list" {...(canDrag ? todaySort.zone(group, rows.length) : {})}>
                {rows.length ? rows.map((entry: any, i: number) => canDrag ? (
                  <Fragment key={entry.id}>
                    {todaySort.showsAt(group, i, ids) ? <li className="goal-drop-ph" data-sort-ph aria-hidden="true">Drop here</li> : null}
                    <li className="ov-drag" {...todaySort.item(entry.id, group, i)} title="Drag to move between sections or reorder">
                      <ul className="ov-list ov-inner">{content(entry)}</ul>
                    </li>
                  </Fragment>
                ) : <Fragment key={entry.id}>{content(entry)}</Fragment>) : (
                  <li className="ov-today-empty mu">{canDrag ? 'Drop items here' : 'No items in this section'}</li>
                )}
                {canDrag && todaySort.showsAt(group, rows.length, ids) ? <li className="goal-drop-ph" data-sort-ph aria-hidden="true">Drop here</li> : null}
              </ul>
            </div>
          );
        });
        if (day === 'overdue' && !dayGoals.length && !dayTasks.length && !query.trim()) return (
          <section key={day} {...sectionProps(day)} className={secCls(day)} aria-label={aria} {...dateZone(day)}>
            <div className="ov-h">{sectionGrip(aria)}<h3 {...foldH(day, aria)}>{label} <span className="mu">(0)</span></h3></div>
            <p className="mu">Nothing overdue 🎉</p>
          </section>
        );
        return (
          <section key={day} {...sectionProps(day)} className={secCls(day, 'card ov-sec' + (day === 'overdue' && (dayGoals.length || dayTasks.length) ? ' ov-overdue' : ''))} aria-label={aria} {...dateZone(day)}>
            <div className="ov-h">{sectionGrip(aria)}<h3 {...foldH(day, aria)}>{label} <span className="mu">({dayGoals.length + dayTasks.length})</span></h3>
              <div className="ov-section-actions"><select className="ov-day-sort" aria-label={`Sort ${aria}`} value={sortBy} onChange={(e) => setDaySortBy(day, e.target.value)}>
                {today0 ? <option value="mine">✋ My order (drag to arrange)</option> : null}
                <option value="status">🔖 Status (Not started, In progress, ...)</option>
                <option value="due-asc">🎯 Deadline date + time (ascending)</option>
                <option value="due-desc">🎯 Deadline date + time (descending)</option>
                <option value="area">🧭 Life area / business area</option>
                <option value="place">📍 Place</option>
                <option value="deleg">🤝 Delegate to</option>
              </select></div>
            </div>
            {groupedToday ? (
              <div className="ov-today-groups">{todayGroupViews}</div>
            ) : dayGoals.length || dayTasks.length ? (
              <ul className="ov-list">
                {dayGoals.length ? <li className="hdiv ov-div" role="separator"><span>🏔️ Goals ({dayGoals.length})</span></li> : null}
                {!groupedToday && today0 && !readOnly ? <li className="ov-drag-zone" {...daySort.zone(`${day}-g`, dayGoals.length)}><ul className="ov-list ov-inner">{drag(`${day}-g`, dayGoals, 'g', renderGoal)}{daySort.showsAt(`${day}-g`, dayGoals.length, dayGoals.map((x: any) => `g:${x.id}`)) ? <li className="goal-drop-ph" aria-hidden="true">Drop here</li> : null}</ul></li> : dayGoals.map(renderGoal)}
                {dayTasks.length ? <li className="hdiv ov-div" role="separator"><span>✅ Todo ({dayTasks.length})</span></li> : null}
                {!groupedToday && today0 && !readOnly ? <li className="ov-drag-zone" {...daySort.zone(`${day}-t`, dayTasks.length)}><ul className="ov-list ov-inner">{drag(`${day}-t`, dayTasks, 't', renderTask)}{daySort.showsAt(`${day}-t`, dayTasks.length, dayTasks.map((x: any) => `t:${x.id}`)) ? <li className="goal-drop-ph" aria-hidden="true">Drop here</li> : null}</ul></li> : dayTasks.map(renderTask)}
              </ul>
            ) : <p className="mu">{day === 'overdue' ? (query.trim() ? 'No overdue goals or tasks match this search.' : 'Nothing overdue 🎉') : query.trim() ? `No goals or tasks due ${aria.toLowerCase()} match this search.` : `No open goals or tasks due ${day === 'week' ? 'later this week' : day}.`}</p>}
          </section>
        );
      }).map(section => [section.key, section])),
    vision: showVision && !compact && <section {...sectionProps('vision')} className={secCls('vision')}>
        <div className="ov-h">{sectionGrip('Vision')}<h3 {...foldH('vision', 'Vision')}>🌟 Vision</h3><button type="button" className="fclear" onClick={() => open('vision')}>Open →</button></div>
        <StatementCard side={side} query={query} visibleWork={visibleWork} />
      </section>,
    goals: !compact && (() => {
        const sortBy = secSortBy.goals || goalSort || 'mine';
        const sorted = sortBy === 'mine' ? restGoals : [...restGoals].sort((a: any, b: any) => compareItems({ kind: 'goal', row: a } as any, { kind: 'goal', row: b } as any, sortBy === 'due' ? 'due-asc' : sortBy));
        const manual = sortBy === 'mine' && !query.trim();
        return <section {...sectionProps('goals')} className={secCls('goals')} {...dateZone('goals')}>
        <div className="ov-h ov-goals-heading">
          {sectionGrip('Goals')}<h3 {...foldH('goals', 'Goals')}>🏔️ Goals <span className="mu">({restGoals.length})</span></h3>
          <div className="ov-section-actions">
            <select aria-label="Sort goals" value={sortBy} onChange={(e) => { const v = e.target.value; setGoalSort(v === 'due' ? 'due' : v === 'status' ? 'status' : 'mine'); setSecSortBy('goals', v); }}>
              <option value="mine">✋ My order (drag to arrange)</option>
              <option value="status">🔖 Status (Not started, In progress, ...)</option>
              <option value="due-asc">🎯 Deadline date + time (ascending)</option>
              <option value="due-desc">🎯 Deadline date + time (descending)</option>
              <option value="area">🧭 Life area / business area</option>
            </select>
            <button type="button" className="fclear" onClick={() => open('goals')}>Open →</button>
          </div>
        </div>
        {sorted.length ? (
          manual ? (
            // ✋ drag a goal to its place (the order is kept on the goals, as in the 🏔️ Goals tab)
            <ul className="ov-list"><li className="ov-drag-zone" {...goalDrag.zone('goals', Math.min(sorted.length, goalLimit))}><ul className="ov-list ov-inner">
              {sorted.slice(0, goalLimit).map((g: any, i: number, shown: any[]) => (
                <Fragment key={`g:${g.id}`}>
                  {goalDrag.showsAt('goals', i, shown.map((x: any) => `g:${x.id}`)) ? <li className="goal-drop-ph" aria-hidden="true">Drop here</li> : null}
                  <li className="ov-drag" {...goalDrag.item(`g:${g.id}`, 'goals', i)} title="Drag to reorder"><ul className="ov-list ov-inner">{goalRow(g)}</ul></li>
                </Fragment>
              ))}
              {goalDrag.showsAt('goals', Math.min(sorted.length, goalLimit), sorted.slice(0, goalLimit).map((x: any) => `g:${x.id}`)) ? <li className="goal-drop-ph" aria-hidden="true">Drop here</li> : null}
            </ul></li></ul>
          ) : (
          <ul className="ov-list">
            {sorted.slice(0, goalLimit).map((g: any) => goalRow(g))}
          </ul>
          )
        ) : <p className="mu">{query.trim() ? 'No goals match this search.' : goals.length ? 'Every open goal is in 📅 Today or ⚠️ Overdue above.' : 'No open goals.'}</p>}
        {more(sorted.length, 'goals', 'goals')}
      </section>;
      })(),
    todo: !compact && (() => {
        const sortBy = secSortBy.todo || 'prio';
        const sortedTodo = sortBy === 'prio'
          ? byPrio
          : [...todoTasks.filter((r: any) => !r.parent || !taskIds.has(String(r.parent)) || (r.due && secOf(taskById.get(String(r.parent))?.due) === 'week' && secOf(r.due) === ''))]
              .sort((a: any, b: any) => compareItems({ kind: 'todo', row: a } as any, { kind: 'todo', row: b } as any, sortBy));
        const shown = sortedTodo.slice(0, taskLimit);
        return <section {...sectionProps('todo')} className={secCls('todo')} {...dateZone('todo')}>
        <div className="ov-h">
          {sectionGrip('Todo')}<h3 {...foldH('todo', 'Todo')}>✅ Todo <span className="mu">({todoTasks.length})</span></h3>
          <div className="ov-section-actions">
            <select aria-label="Sort todo" value={sortBy} onChange={(e) => setSecSortBy('todo', e.target.value)}>
              <option value="prio">🔥 Priority groups</option>
              <option value="status">🔖 Status (Not started, In progress, ...)</option>
              <option value="due-asc">🎯 Deadline date + time (ascending)</option>
              <option value="due-desc">🎯 Deadline date + time (descending)</option>
              <option value="area">🧭 Life area / business area</option>
            </select>
            <button type="button" className="fclear" onClick={() => open('todo')}>Open →</button>
          </div>
        </div>
        {todoTasks.length ? (
          <ul className="ov-list">
            {shown.map((r: any, i: number) => (
              <Fragment key={r.id}>
              {sortBy === 'prio' && (i === 0 || prioOf(shown[i - 1]) !== prioOf(r)) ? <li className="hdiv ov-div" role="separator"><span>{PRIO[prioOf(r)][0]} ({byPrio.filter((x: any) => prioOf(x) === prioOf(r)).length})</span></li> : null}
              {taskRow(r, 0, new Set(), false, false, '', false, true)}
              </Fragment>
            ))}
          </ul>
        ) : <p className="mu">{query.trim() ? 'No tasks match this search.' : 'Nothing to do 🎉'}</p>}
        {more(sortedTodo.length, 'todo', 'tasks')}
        {taskEditor}
      </section>;
      })(),
    asap: (() => {
        const sortBy = secSortBy.asap || 'mine';
        const sortedAsap = sortBy === 'mine' ? asapOpen : [...asapOpen].sort((a: any, b: any) => compareItems({ kind: 'bud', row: a } as any, { kind: 'bud', row: b } as any, sortBy));
        const shown = sortBy === 'mine' ? shownAsap : (allAsap ? sortedAsap : sortedAsap.slice(0, MAX));
        const manual = sortBy === 'mine' && canReorderAsap;
        return <section {...sectionProps('asap')} className={secCls('asap', compact ? undefined : 'card ov-sec ov-asap-sec')} {...dateZone('asap')}>
        <div className="ov-h">
          {sectionGrip('Buy ASAP')}<h3 {...foldH('asap', 'Buy ASAP')}>⚡ Buy ASAP <span className="mu">({asapOpen.length})</span></h3>
          <div className="ov-section-actions">
            <select aria-label="Sort Buy ASAP" value={sortBy} onChange={(e) => setSecSortBy('asap', e.target.value)}>
              <option value="mine">✋ My order (drag to arrange)</option>
              <option value="status">🔖 Status (Not started, In progress, ...)</option>
              <option value="due-asc">🎯 Deadline date + time (ascending)</option>
              <option value="due-desc">🎯 Deadline date + time (descending)</option>
              <option value="area">🧭 Life area / business area</option>
            </select>
            <button type="button" className="fclear" onClick={() => nav('fin', 'budget#buy-asap')}>Open →</button>
          </div>
        </div>
        {shown.length ? (
          <ul className="ov-list" {...(manual ? asapSort.zone('buy-asap', shown.length) : {})}>
            {shown.map((b: any, i: number) => (
              <Fragment key={b.id}>
                {manual && asapSort.showsAt('buy-asap', i, asapIds) ? <li className="goal-drop-ph" data-sort-ph aria-hidden="true">Drop here</li> : null}
                {purchaseRow(b, false, '', true, manual ? i : undefined)}
              </Fragment>
            ))}
            {manual && asapSort.showsAt('buy-asap', shown.length, asapIds) ? <li className="goal-drop-ph" data-sort-ph aria-hidden="true">Drop here</li> : null}
          </ul>
        ) : <p className="mu">{query.trim() ? 'No urgent purchases match this search.' : <>Nothing to buy urgently 🎉 <small>(budget items marked Important and Urgent, and out of stock, show here)</small></>}</p>}
        {sortedAsap.length > MAX ? <button type="button" className="fclear ov-more" onClick={() => setAllAsap(!allAsap)}>{allAsap ? '− Show fewer' : `＋ Show ${sortedAsap.length - MAX} more items`}</button> : null}
      </section>;
      })(),
    all: !compact && (() => {
        const sortBy = secSortBy.all || 'mine';
        const ranked = [...allItems].sort((a, b) => {
          if (sortBy === 'mine') return (allRanks.get(a.id) ?? Infinity) - (allRanks.get(b.id) ?? Infinity)
            || String(a.due || '9999-12-31').localeCompare(String(b.due || '9999-12-31'))
            || String(a.time || '99:99').localeCompare(String(b.time || '99:99'));
          return compareItems(a as any, b as any, sortBy) || String(a.due || '9999-12-31').localeCompare(String(b.due || '9999-12-31'));
        });
        const shown = ranked.slice(0, query.trim() ? undefined : allCount);
        const manual = sortBy === 'mine' && !readOnly && !query.trim() && shown.length > 1;
        const ids = shown.map(item => item.id);
        return <section {...sectionProps('all')} className={secCls('all')} aria-label="All">
        <div className="ov-h">
          {sectionGrip('All')}<h3 {...foldH('all', 'All')}>All <span className="mu">({allTotal})</span></h3>
          <div className="ov-section-actions">
            <select aria-label="Sort all items" value={sortBy} onChange={(e) => setSecSortBy('all', e.target.value)}>
              <option value="mine">✋ My order (drag to arrange)</option>
              <option value="status">🔖 Status (Not started, In progress, ...)</option>
              <option value="due-asc">🎯 Deadline date + time (ascending)</option>
              <option value="due-desc">🎯 Deadline date + time (descending)</option>
              <option value="area">🧭 Life area / business area</option>
            </select>
            {!readOnly && savedAllOrder.length && !shut.has('all') && sortBy === 'mine' ? (
              <button type="button" className="fclear" onClick={() => setKey(ALL_ITEMS_ORDER_KEY, [])}>Reset order</button>
            ) : null}
          </div>
        </div>
        {!shut.has('all') ? allTotal ? <>
          <ul className="ov-list" {...(manual ? allSort.zone('all-items', shown.length) : {})}>
            {shown.map(({ kind, row, id }, index) => {
              const content = kind === 'goal' ? goalRow(row, false, '', true, true)
                : kind === 'todo' ? taskRow(row, 0, new Set(), false, false, '', true, true)
                : kind === 'budget' ? purchaseRow(row, true, '', false, undefined, true)
                : stepRow(row);
              if (!manual) return <Fragment key={id}>{content}</Fragment>;
              const label = safeText(row.title || row.text || row.name) || 'item';
              return <Fragment key={id}>
                {allSort.showsAt('all-items', index, ids) ? <li className="goal-drop-ph" data-sort-ph aria-hidden="true">Drop here</li> : null}
                <li className="ov-drag ov-all-drag" {...allSort.item(id, 'all-items', index)}>
                  <button type="button" className="fclear ov-all-grip" aria-label={`Reorder ${label}`}
                    aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown" title="Drag to reorder, or press Alt and the up or down arrow">⠿</button>
                  <ul className="ov-list ov-inner">{content}</ul>
                </li>
              </Fragment>;
            })}
            {manual && allSort.showsAt('all-items', shown.length, ids) ? <li className="goal-drop-ph" data-sort-ph aria-hidden="true">Drop here</li> : null}
          </ul>
          {shown.length < ranked.length ? <button type="button" className="fclear ov-more" onClick={() => setAllCount(count => count + 24)}>
            ＋ Show {Math.min(24, ranked.length - shown.length)} more items
          </button> : null}
        </> : <p className="mu">{query.trim() ? 'No items match this search.' : 'No open goals, tasks, or urgent purchases.'}</p> : null}
      </section>;
      })(),
    arch: !compact && <section {...sectionProps('arch')} className={secCls('arch', 'card ov-sec ov-archived')} aria-label="Archived">
        <div className="ov-h">{sectionGrip('Archived')}<h3 {...foldH('arch', 'Archived')}>🗄️ Archived <span className="mu">({archived.length})</span></h3></div>
        {archived.length ? (
          <ul className="ov-list">
            {archived.map(([kind, r, what, name]) => (
              <li key={`${kind}:${r.id}`} className="ov-row ov-arch-row">
                <div className="ov-row-body ov-item-line">
                  <span className="withpic">{r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : null}<span>{name || 'Untitled'}</span></span>
                  <small className="mu">{what}{r.edited ? ` · archived ${fmtDate(String(r.edited).slice(0, 10))}` : ''}</small>
                  <button type="button" className="fclear" aria-label={`Unarchive ${name || 'it'}`} onClick={() => unarchive(kind, r)}>↩️ Unarchive</button>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="mu">{query.trim() ? 'Nothing archived matches this search.' : 'Nothing archived. 🗄️ on a to-do, goal or Buy ASAP item puts it here.'}</p>}
      </section>,
  };
  return (
    <>
      {compact ? null : <>
      <div className="lbar" role="search" aria-label="Search Vision and Goals" style={{ gap: 8, marginBottom: 12 }}>
        <input type="search" aria-label="Search Vision and Goals" placeholder="Search vision, goals, tasks and Buy ASAP…" value={query} onChange={(e) => setQuery(e.target.value)} style={{ flex: 1, minWidth: 180 }} />
        {query ? <button type="button" className="fclear" onClick={() => setQuery('')}>Clear search</button> : null}
        {allShut
          ? <button type="button" className="fclear" onClick={() => foldAllSecs(false)} title="Open every section and sub-task list">⊞ Expand all</button>
          : <button type="button" className="fclear" onClick={() => foldAllSecs(true)} title="Fold every section to its title">⊟ Collapse all</button>}
      </div>
      {work.length ? <div className="cal-show" role="group" aria-label="Businesses and jobs">
        <span className="mu">Businesses and jobs</span>
        {work.map(([id, label]) => <label key={id} className="mini-tick">
          <input type="checkbox" checked={visibleWork.has(id)}
            onChange={(event) => setWorkVisibility({ ...workVisibility, [id]: event.target.checked })} />
          {label}
        </label>)}
        {hidesWork ? <button type="button" className="fclear" onClick={() => setWorkVisibility(GOALS_WORK_VISIBILITY)}>Show all</button> : null}
      </div> : null}
      <div className="lbar ov-add">
        <button type="button" className="btn addbtn" onClick={() => goalApi.current?.add(sideDefaults(side))}>＋ Add</button>
        <button type="button" className="btn addbtn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--ac)' }} onClick={() => addTask()}>＋ Add task</button>
      </div>
      </>}
      <div className="crud-ghost"><Crud k="goal" addLabel="Add" filter={() => false} empty="" editable noAdd confirmDelete="goal" parentField="parent" childLabel="sub-goal" controller={(api) => (goalApi.current = api)} /></div>
    <Budget editorOnly controller={(api) => { budgetApi.current = api; }} />
    {canArrange ? <div className="lbar">
      <span className="mu">Drag ⠿ to rearrange sections, or focus a handle and press Alt + ↑ / ↓.</span>
      {savedSections.length > 0 && <button type="button" className="fclear" onClick={() => setKey(SECTION_ORDER_KEY, [])}>Reset section order</button>}
    </div> : canMoveDates ? <p className="mu">Drag ↔ between date sections to reschedule, or drop into Next 3 Moves to copy the name.</p> : null}
    <div className={'goals-ov' + (compact ? ' goals-ov-today' : '')}
      {...(canArrange ? sectionSort.zone('overview-sections', sectionOrder.length) : {})}
      onPointerDownCapture={event => {
        // Drag handles prevent the usual blur. Save any draft before choosing a free slot.
        const field = document.activeElement;
        if (field instanceof HTMLInputElement && field.closest('[data-sort-zone^="next-move-"]')
          && (event.target as Element).closest('.ov-move-grip, [data-sort-id]')) field.blur();
      }}>
      {sectionOrder.map((key, index) => (
        <Fragment key={key}>
          {sectionMarker(index)}
          {sections[key]}
        </Fragment>
      ))}
      {sectionMarker(sectionOrder.length)}
      {compact ? taskEditor : null}
    </div>
    </>
  );
}

export function Goals() {
  const { list, patch } = useStore();
  const goalApi = useRef<{ edit: (row: any) => void; duplicate: (row: any) => void } | null>(null);
  const { setKey } = useStore();
  // 🏷️ a goal set to Type ✅ Todo becomes a to-do (in the ✅ Todo tab), so it's not in 🏔️ Goals too
  useEffect(() => {
    const moved = moveTodoGoals(list('goal'), list('todo'));
    if (moved) { setKey('todo', moved.todo); setKey('goal', moved.goal); }
  }, [list, setKey]);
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
        {GOAL_STATUSES.map((value) => <option key={value} value={value}>{value === 'Completed' ? '🏆 ' : value === 'In progress' ? '▶️ ' : value === 'On hold' ? '⏸️ ' : '🔖 '}{value}</option>)}
      </select>
    );
    const archiveButton = (
      <button type="button" className="x" title={g.arch ? 'Restore goal' : 'Archive goal'} aria-label={g.arch ? 'Restore goal' : 'Archive goal'} onClick={(e) => { e.stopPropagation(); patch('goal', g.id, { arch: !g.arch, edited: new Date().toISOString() }); }}>🗄️</button>
    );
    return (
      <>
        {g.photo || linkedBudgetPhoto(g) ? <AttImg att={g.photo || linkedBudgetPhoto(g)} alt={safeText(g.title)} className="cph fit" /> : <div className="cph">🏔️</div>}
        <h4>{goalTodoSummary(list, 'goal', g)}</h4>
        <div className="mu" style={{ fontSize: 13 }}>
          {[forWork.length ? `🏢 ${forWork.join(', ')}` : '', g.horizon, g.start ? `▶️ ${fmtDate(g.start)}` : '', g.area ? prodLabel(list(PROD_CATS_KEY), g.area) : '', g.by ? `🎯 ${fmtDate(g.by)}${!done && g.by < t0 ? ' (passed)' : ''}` : ''].filter(Boolean).join(' · ')}
        </div>
        <div className="goal-card-status" style={{ marginTop: 6 }}>{statusChip}{archiveButton}</div>
        {g.why ? <p style={{ margin: '4px 0', fontSize: 13, whiteSpace: 'pre-line' }}>💭 <LinkText text={g.why} /></p> : null}
        {g.measure ? <div style={{ fontSize: 13 }}>📏 Done when: <LinkText text={g.measure} /></div> : null}
        {checkItems(g.steps).length ? <div style={{ fontSize: 13 }}><span className="mu">🪜 Sub goals/todo {stepsDone(g)}</span><ChecklistView v={g.steps} onSet={(v) => patch('goal', g.id, { steps: v, edited: new Date().toISOString() })} /></div> : null}
        <GoalTasks rows={tasksFor(g)} />
      </>
    );
  };
  const [mode, setMode] = useChartMode('goals');
  const [view, setView] = useState<'all' | 'horizon' | 'area' | 'status' | 'related' | 'business' | 'priority'>('all');
  const [groupMode, setGroupMode] = useState<'table' | 'gallery' | 'list'>('gallery');
  const [showDone, setShowDone] = useState(false);
  // ✋ drag a goal (hold it on a phone) above or below another, or into another group: a placeholder shows where it lands.
  // Each group shown says what it holds and how a goal joins it (its horizon, area, status…), by `${side}|${value}`.
  const sortTargets = useRef(new Map<string, { rows: any[]; into: (source: any) => void }>());
  // ▾ / ▸ a group card folds to its heading
  const folds = useFolded(true);
  const sort = usePointerSort((_id, key, index, ids) => {
    const target = sortTargets.current.get(key), moved = ids.map((id) => all.find((row: any) => String(row.id) === id)).filter(Boolean);
    if (!target || !moved.length) return;
    moved.forEach((source: any) => { if (!target.rows.some((row: any) => String(row.id) === String(source.id))) target.into(source); });
    placeManyIn(target.rows, moved, index).forEach((row: any, i: number) => { if (row.ord !== i) patch('goal', row.id, { ord: i, edited: new Date().toISOString() }); });
  });
  // 🏔️ Goals, ✅ Todo or 🌟 Vision (remembered in this browser); there's no tab of them all at once, which showed every list and view twice
  const [goalLevel, setGoalLevelState] = useState<'all' | 'goals' | 'todo' | 'vision' | 'prj' | 'an'>('goals');
  // (and again when a link opens a tab here, e.g. Overview's ✅ Todo card)
  useEffect(() => {
    const read = () => { try { const v = localStorage.getItem('lifemgr-goal-level'); if (v === 'all' || v === 'goals' || v === 'todo' || v === 'vision' || v === 'prj' || v === 'an') setGoalLevelState(v); } catch {} };
    read();
    window.addEventListener('lm-goal-level', read);
    return () => window.removeEventListener('lm-goal-level', read);
  }, []);
  const setGoalLevel = (v: 'all' | 'goals' | 'todo' | 'vision' | 'prj' | 'an') => { setGoalLevelState(v); try { localStorage.setItem('lifemgr-goal-level', v); } catch {} };
  useEffect(() => {
    try {
      const saved = localStorage.getItem('lifemgr-goals-view');
      if (['all', 'horizon', 'area', 'status', 'related', 'business', 'priority'].includes(saved || '')) setView((saved === 'business' ? 'related' : saved) as typeof view);
    } catch {}
  }, []);
  const setGoalView = (value: typeof view) => {
    setView(value);
    try { localStorage.setItem('lifemgr-goals-view', value); } catch {}
  };
  useEffect(() => {
    try {
      const saved = localStorage.getItem('lifemgr-view-goal');
      if (saved === 'table' || saved === 'gallery' || saved === 'list' || saved === 'own' || saved === 'own1') setGroupMode(saved === 'own' || saved === 'own1' ? 'gallery' : saved); // (Kanban, now By status, opens as Gallery)
    } catch {}
  }, []);
  const setGroupModePersisted = (mode: typeof groupMode) => {
    setGroupMode(mode);
    try { localStorage.setItem('lifemgr-view-goal', mode); } catch {}
  };
  // Group filters for the Goals views.
  const [tenure, setTenure] = useState('');
  const [area, setArea] = useState('');
  const [status, setStatus] = useState('');
  // 💼 Work splits by business area; only areas that have goals get a tab
  const [warea] = useState('');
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
          ? [
              ...workAreaValues.map((value) => ({ value, label: `${wcatIcon(list, value) ? wcatIcon(list, value) + ' ' : ''}${value}`, rows: openSideGoals.filter((g) => goalArea(all, g) === value) })),
              // work goals with no business area yet: shown too, to drag into an area
              ...(openSideGoals.some((g) => !workAreaValues.includes(goalArea(all, g))) ? [{ value: NO_WAREA, label: 'No business area', rows: openSideGoals.filter((g) => !workAreaValues.includes(goalArea(all, g))) }] : []),
            ]
          : [
              ...[...new Set([...prodCatNames(list(PROD_CATS_KEY)), ...sideGoals.map((g) => g.area)])].filter(Boolean).map((value) => ({ value, label: prodLabel(list(PROD_CATS_KEY), value), rows: openSideGoals.filter((g) => g.area === value) })),
              // goals with no area yet: shown too, to drag into an area
              ...(openSideGoals.some((g) => !g.area) ? [{ value: NO_WAREA, label: 'No area', rows: openSideGoals.filter((g) => !g.area) }] : []),
            ]
        : view === 'status'
          // all three, Completed too (one row of three columns)
          ? GOAL_STATUSES.map((value) => ({ value, label: value, rows: sideGoals.filter((g: any) => !g.arch && (g.status || 'Not started') === value) }))
          // in Work: by which business or job (🏢 Owala's Kitchen, 💼 a job…); in Personal / All: by Related to
          : view === 'related' && side !== 'work'
            ? ['Personal', 'Work', 'Both'].map((value) => ({
              value,
              label: value === 'Personal' ? '👤 Personal' : value === 'Work' ? '💼 Work' : '👥 Both',
              rows: openSideGoals.filter((g) => (g.share || 'Personal') === value),
            }))
          : view === 'priority'
            // ⊞ the Eisenhower matrix: important × urgent
            ? ([['do', '🔥 Do first · Important · Urgent', true, true], ['plan', '📅 Schedule · Important · Not urgent', true, false], ['deleg', '🤝 Delegate · Urgent · Not important', false, true], ['drop', '🗑️ Eliminate · Not important · Not urgent', false, false]] as [string, string, boolean, boolean][])
                .map(([value, label, imp, urg]) => ({ value, label, rows: openSideGoals.filter((g) => !!g.important === imp && !!g.urgent === urg) }))
          : (view === 'business' || view === 'related') && side === 'work'
            ? [
                ...list('biz').map((business: any) => ({
                  value: String(business.id),
                  label: `🏢 ${business.name}`,
                  rows: openSideGoals.filter((g) => inBiz(g, business.id)),
                })),
                ...list('wk').map((job: any) => ({
                  value: `wk:${job.id}`,
                  label: jobLabel(job),
                  rows: openSideGoals.filter((g) => inBiz(g, `wk:${job.id}`)),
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
    // the dashed placeholder, where the dragged goal would land (not where it already is)
    const placeholder = (key: string, rows: any[], index: number) => (sort.showsAt(key, index, rows.map((row: any) => String(row.id)))
      ? <div key={'ph' + index} data-sort-ph className={'goal-drop-ph' + (groupMode === 'list' ? ' in-list' : '')} aria-hidden="true">Drop here</div> : null);
    const moveToGroup = (source: any, group: { value: string }) => {
      const changes: any = { edited: new Date().toISOString() };
      if (view === 'horizon') changes.horizon = group.value === NO_WAREA ? '' : group.value;
      else if (view === 'status') changes.status = group.value;
      else if (view === 'area') changes[side === 'work' ? 'wcat' : 'area'] = group.value === NO_WAREA ? '' : group.value;
      else if (view === 'priority') { changes.important = group.value === 'do' || group.value === 'plan'; changes.urgent = group.value === 'do' || group.value === 'deleg'; }
      else if (view === 'related' && side !== 'work') changes.share = group.value;
      else if (view === 'business' || view === 'related') changes.biz = group.value === NO_WAREA ? [] : [group.value];
      patch('goal', source.id, changes);
    };
    return (
      <>
        <Hint>Anything you’re aiming for or working to finish, from a lifetime dream to a piece of work with a deadline. Put one under another with Part of, break it into sub tasks, and link everyday tasks to it from Todo.</Hint>
        {view !== 'all' ? (
          // only its pop-ups show (edit, ⧉ duplicate), for the grouped views' cards
          <div className="only-modals">
            <Crud k="goal" addLabel="Add" filter={() => false} empty="" editable duplicable dupReset={{ arch: false }} noAdd parentField="parent" childLabel="sub-goal" controller={(api) => (goalApi.current = api)} />
          </div>
        ) : null}
        <div className="sub" role="tablist" aria-label="Goals view">
          <button type="button" role="tab" aria-selected={view === 'all'} className={view === 'all' ? 'on' : ''} onClick={() => { setGoalView('all'); setTenure(''); setArea(''); setStatus(''); }}>🗂️ All</button>
          <button type="button" role="tab" aria-selected={view === 'horizon'} className={view === 'horizon' ? 'on' : ''} onClick={() => setGoalView('horizon')}>🔭 By time horizon</button>
          <button type="button" role="tab" aria-selected={view === 'area'} className={view === 'area' ? 'on' : ''} onClick={() => setGoalView('area')}>🧩 By area</button>
          <button type="button" role="tab" aria-selected={view === 'status'} className={view === 'status' ? 'on' : ''} onClick={() => setGoalView('status')}>🔖 By status</button>
          <button type="button" role="tab" aria-selected={view === 'related'} className={view === 'related' ? 'on' : ''} onClick={() => setGoalView('related')}>{side === 'work' ? '👥 By related to which business/job' : '👥 By related to'}</button>
          <button type="button" role="tab" aria-selected={view === 'priority'} className={view === 'priority' ? 'on' : ''} onClick={() => setGoalView('priority')} title="Eisenhower matrix: important × urgent">⊞ By priority</button>
        </div>
        <span hidden>{TENURES.map(([, label]) => label).join(' ')}</span>
        {view !== 'all' ? (
          <>
            <div className="vtog" role="group" aria-label="View">
              <button type="button" className={groupMode === 'table' ? 'on' : ''} aria-pressed={groupMode === 'table'} onClick={() => setGroupModePersisted('table')}>☰ Table</button>
              <button type="button" className={groupMode === 'gallery' ? 'on' : ''} aria-pressed={groupMode === 'gallery'} onClick={() => setGroupModePersisted('gallery')}>▦ Gallery</button>
              <button type="button" className={groupMode === 'list' ? 'on' : ''} aria-pressed={groupMode === 'list'} onClick={() => setGroupModePersisted('list')}>¶ List</button>
            </div>
            {groupMode === 'table' ? (
              <div className="card tw">
                <table><thead><tr><th>Goal</th><th>Status</th><th>Horizon</th><th>Area</th></tr></thead><tbody>
                  {groups.flatMap((group) => group.rows.map((g: any) => <tr key={group.value + ':' + g.id}><td>{safeText(g.title)}</td><td><select className={'tag ' + statusCls(g.status)} value={g.status || 'Not started'} aria-label={`Status for ${safeText(g.title)}`} onChange={(e) => patch('goal', g.id, { status: e.target.value, edited: new Date().toISOString() })}>{GOAL_STATUSES.map((value) => <option key={value}>{value}</option>)}</select></td><td>{g.horizon || '—'}</td><td>{g.area || '—'}</td></tr>))}
                </tbody></table>
              </div>
            ) : (<>
          <FoldAllBar keys={groups.map((group) => `goalgrp:${view}:${side}|${group.value}`)} />
          {sort.pickBar}
          <div className={`goal-group-grid${groupMode === 'list' ? ' grouped-list' : ''}${view === 'status' ? ' st-grid4' : ''}`}>
            {groups.map((group) => { const key = `${side}|${group.value}`; sortTargets.current.set(key, { rows: group.rows, into: (source) => moveToGroup(source, group) }); return (
              <section
                className={'goal-group' + (sort.dragging && sort.at?.group === key ? ' drop-into' : '')}
                key={group.value}
                {...sort.zone(key, group.rows.length)}
              >
                <div className="goal-group-head"><h3><FoldBtn folded={folds.is(`goalgrp:${view}:${key}`)} onFlip={() => folds.flip(`goalgrp:${view}:${key}`)} label={String(group.label)} />{group.label}</h3><span>{group.rows.length}</span></div>
                {folds.is(`goalgrp:${view}:${key}`) ? null : group.rows.length ? group.rows.flatMap((g: any, index: number) => [placeholder(key, group.rows, index), groupMode === 'list' ? (
                  <div
                    className={'goal-list-row sortable' + (sort.dragging === String(g.id) ? ' dragging' : '')}
                    key={g.id}
                    {...sort.item(String(g.id), key, index)}
                  >
                    <button type="button" className="goal-list-title" onClick={() => goalApi.current?.edit(g)}>
                      <span>{safeText(g.title) || 'Untitled goal'}</span>
                      <small>{[g.area ? prodLabel(list(PROD_CATS_KEY), g.area) : '', g.wcat ? `${wcatIcon(list, g.wcat) ? wcatIcon(list, g.wcat) + ' ' : ''}${g.wcat}` : '', g.horizon].filter(Boolean).join(' · ')}</small>
                    </button>
                    <select className={'tag goal-status-chip ' + statusCls(g.status)} value={g.status || 'Not started'} aria-label={`Status for ${safeText(g.title)}`} onChange={(e) => patch('goal', g.id, { status: e.target.value, edited: new Date().toISOString() })}>{GOAL_STATUSES.map((value) => <option key={value}>{value}</option>)}</select>
                    <button type="button" className="x" title="Edit goal" aria-label={`Edit ${safeText(g.title)}`} onClick={() => goalApi.current?.edit(g)}>✏️</button>
                    <button type="button" className="x" title="Duplicate goal" aria-label={`Duplicate ${safeText(g.title)}`} onClick={() => goalApi.current?.duplicate(g)}>⧉</button>
                  </div>
                ) : (
                  <article
                    className={'card goal-group-card sortable' + (sort.dragging === String(g.id) ? ' dragging' : '')}
                    key={g.id}
                    {...sort.item(String(g.id), key, index)}
                  >
                    {/* the buttons float over a corner (shown on hover), so the goal's text has the card's full width */}
                    <span className="card-acts">
                      {sort.pickBtn(String(g.id), safeText(g.title) || 'goal')}
                      <button type="button" className="x goal-card-edit" title="Edit goal" aria-label={`Edit ${safeText(g.title)}`} onClick={() => goalApi.current?.edit(g)}>✏️</button>
                      <button type="button" className="x" title="Duplicate goal" aria-label={`Duplicate ${safeText(g.title)}`} onClick={() => goalApi.current?.duplicate(g)}>⧉</button>
                      <button type="button" className="x" title="Archive goal" aria-label={`Archive ${safeText(g.title)}`} onClick={() => patch('goal', g.id, { arch: true, edited: new Date().toISOString() })}>🗄️</button>
                    </span>
                    {card(g)}
                  </article>
                )]).concat(placeholder(key, group.rows, group.rows.length)) : sort.dragging && sort.at?.group === key ? placeholder(key, [], 0) : <div className="goal-group-empty">No goals</div>}
              </section>
            ); })}
          </div>
            </>)}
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
          photoInTitle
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
  // 📊 Analytics (the page's own tab): goals on the side the switch at the top picks, then tasks
  const anGoals = all.filter((g: any) => onSide(g, appScope === 'all' ? '*' : appScope));
  const goalAnalytics = (
    <>
      <h3>🏔️ Goals</h3>
        anGoals.length ? (
          <>
            <Stats>
              <Stat l="🏔️ Goals" v={anGoals.length} />
              <Stat l="▶️ In progress" v={anGoals.filter((g: any) => g.status === 'In progress').length} />
              <Stat l="🏆 Completed" v={anGoals.filter((g: any) => g.status === 'Completed').length} />
              <Stat l="⏰ Date passed" v={anGoals.filter((g: any) => g.by && g.by < t0 && g.status !== 'Completed').length} s="not completed yet" />
            </Stats>
            {/* 🏷️ by Type: Todo vs Goal vs Unassigned */}
            <Stats>
              <Stat l="✅ Todo" v={anGoals.filter((g: any) => g.kind === 'Todo').length} />
              <Stat l="🏔️ Goal" v={anGoals.filter((g: any) => g.kind === 'Goal').length} />
              <Stat l="❔ Unassigned" v={anGoals.filter((g: any) => !g.kind || g.kind === 'Unassigned').length} s="no type picked yet" />
            </Stats>
            <ChartModeToggle mode={mode} setMode={setMode} />
            <div className="ph">
              <Pie title="🏷️ Todo vs Goal vs Unassigned" mode={mode} data={count(anGoals, (g) => (g.kind === 'Todo' || g.kind === 'Goal' ? g.kind : 'Unassigned'))} />
              <Pie title="🔖 By status" mode={mode} data={count(anGoals, (g) => g.status || 'Not started')} />
              <Pie title="🔭 By time horizon" mode={mode} data={count(anGoals, (g) => g.horizon || 'Not set')} />
              <Pie title="🧩 By area" mode={mode} data={count(anGoals, (g) => (g.area ? prodLabel(list(PROD_CATS_KEY), g.area) : 'Not set'))} />
              <Pie title="👥 Related to: Personal vs Work" mode={mode} data={count(anGoals, (g) => g.share || (bizIds(g).length ? 'Work' : 'Personal'))} />
              {anGoals.some((g: any) => ['Work', 'Both'].includes(g.share) || bizIds(g).length) ? (
                <Pie title="🏢 Work goals by business or job" mode={mode} data={Object.fromEntries(Object.entries(anGoals.filter((g: any) => ['Work', 'Both'].includes(g.share) || bizIds(g).length).flatMap((g: any) => (bizIds(g).length ? bizIds(g) : [''])).reduce((o: Record<string, number>, id: string) => { const n = !id ? 'Not set' : id.startsWith('wk:') ? jobLabel(list('wk').find((j: any) => `wk:${j.id}` === id) || {}) || 'Job' : list('biz').find((b: any) => String(b.id) === id)?.name || 'Business'; o[n] = (o[n] || 0) + 1; return o; }, {})))} />
              ) : null}
              <Pie title="⚡ Priority" mode={mode} data={count(anGoals, (g) => (g.important && g.urgent ? '🔥 Important and urgent' : g.important ? '📌 Important, not urgent' : g.urgent ? '🚨 Urgent, not important' : '🌿 Neither'))} />
            </div>
          </>
        ) : <p className="mu">Add a goal first.</p>
      
    </>
  );
  // in 👤 Personal or 💼 Work mode: no All / Personal / Work tabs (the switch already picked the side); just its goals
  const goalsPage = appScope !== 'all' ? body(appScope) : (
    <Tabbed
      label="👤 Personal"
      before={[['🗂️ All', body('*')]]}
      main={body('life')}
      more={[['💼 Work', body('work')]]}
    />
  );
  return (
    // gt-page: its cards' ✏️ / 🗄️ buttons show on hover (see globals.css)
    <div className="gt-page">
      <div className="sub goals-main-level" role="tablist" aria-label="Vision and Goals">
        <button type="button" role="tab" aria-selected={goalLevel === 'all'} className={goalLevel === 'all' ? 'on' : ''} onClick={() => setGoalLevel('all')}>🗂️ All</button>
        <button type="button" role="tab" aria-selected={goalLevel === 'goals'} className={goalLevel === 'goals' ? 'on' : ''} onClick={() => setGoalLevel('goals')}>🏔️ Goals</button>
        <button type="button" role="tab" aria-selected={goalLevel === 'todo'} className={goalLevel === 'todo' ? 'on' : ''} onClick={() => setGoalLevel('todo')}>✅ Todo</button>
        <button type="button" role="tab" aria-selected={goalLevel === 'vision'} className={goalLevel === 'vision' ? 'on' : ''} onClick={() => setGoalLevel('vision')}>🌟 Vision</button>
        <button type="button" role="tab" aria-selected={goalLevel === 'prj'} className={goalLevel === 'prj' ? 'on' : ''} onClick={() => setGoalLevel('prj')}>🤝 Projects</button>
        <button type="button" role="tab" aria-selected={goalLevel === 'an'} className={goalLevel === 'an' ? 'on' : ''} onClick={() => setGoalLevel('an')}>📊 Analytics</button>
      </div>
      {goalLevel === 'prj'
        ? <Projects />
        : goalLevel === 'all'
        ? <><Scratchpad storageKey="goalsScratchpad" /><GoalsOverview open={setGoalLevel} /></>
        : goalLevel === 'an'
        ? <>{goalAnalytics}<h3 style={{ marginTop: 24 }}>✅ Todo</h3><TodoAnalytics only={(r) => appScope === 'all' || [appScope, 'both'].includes(rowScope(C.todo, r))} /></>
        : goalLevel === 'goals'
        ? goalsPage
        : goalLevel === 'todo'
          ? <Todo />
          : (appScope !== 'all' ? <StatementCard side={appScope} showBoard /> : <Tabbed label="👤 Personal" before={[['🗂️ All', <StatementCard key="all" side="*" showBoard />]]} main={<StatementCard side="life" showBoard />} more={[['💼 Work', <StatementCard key="work" side="work" showBoard />]]} />)}
    </div>
  );
}
