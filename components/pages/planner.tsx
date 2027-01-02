'use client';
import { dayHorizon, horizonAt, horizonMinute } from '@/lib/dayHorizon';
import { startsWithAction, summaryTagsText } from '@/lib/sentence';
import { ActivityColorDot, fmtSpan, scheduleSentencePlaces, ScheduleSentence } from '../ScheduleSentence';
import { cleanHtml } from '@/lib/cleanHtml';
import { delegationLabel, delegationCounts, norm as actNorm, REMOVED_ACTIVITY_KEYS, SCHED_KEYS, validActivityColor } from '@/lib/activityList';
import { scheduleMainTimerMatches, scheduleTimerMatches, schPlanMins } from '@/lib/timerCore';
import { openJournalEntry, takeJournalEntry } from '@/lib/journalLink';
import { type CSSProperties, createContext, FormEvent, Fragment, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { useActivityFill } from '../activityFill';
import { BulkSet } from '../BulkSet';
import { ALL_BIZ, bizIds, C, placesOf, MOODS, PROB_STATUS, NAV, onSide, type Side, delegName, isNthWeekday, MONTH_WD, habTimes, rowScope, Field, FIXED_DAYS, REPEAT, festivalOn, inBiz, inScope, jobLabel, timeOfDay, TIMES_OF_DAY, TIME_HORIZONS, TODO_STATUS, EV_STATUS, EV_STATUS_IC, todoLeft, todoOpen, wcatIcon, wcatValues, placeTitle, delegIds } from '@/lib/config';
import { useScope } from '@/lib/scope';
import { remindersQuiet } from '@/lib/dnd';
import { MEAL_SLOTS, mealsOn } from '@/lib/meals';
import { onDay as workoutDay, workoutOn } from '@/lib/workout';
import { foodsOf } from '@/lib/dishes';
import { dayMoney } from '@/lib/daymoney';
import { finishedOn } from '@/lib/resources';
import { buyToday, needOrWant } from './finance';
import { pct, Rate, schCompletion } from '@/lib/schstats';
import { PROD_CATS_KEY, prodCatNames, prodLabel, SUB_SEP } from '@/lib/categories';
import { attDB, backupDB, photoDB, photoToAlbum, useStore } from '@/lib/store';
import { readBackup } from '@/lib/backup';
import { COVERS_KEY, coverToAlbum } from '../PageCover';
import { printTables } from '@/lib/print';
import { t as tr } from '@/lib/i18n';
import { journalClock, journalDailyId } from '@/lib/journal';
import { DAYS, fmtDate, fmtDateTime, fmtTime, ld, money, today, hijri, weekDays, weekPos, weekStartOf, fmtMins, sumOf } from '@/lib/util';
import { inertBox, linkHtml } from '@/lib/links';
import { autoSaver } from '@/lib/autosave';
import { DEFAULT_YEAR_TEMPLATE, DEFAULT_MONTH_TEMPLATE, notesFromTemplate } from '@/lib/notesTemplate';
import { searchData } from '@/lib/search';
import { ActivityDetailView, AddPopup, ArchivedFold, Card, Popup, ChartModeToggle, Empty, FullView, Pie, SelAll, SelBar, Stat, Stats, Tabbed, useChartMode, useFullEditor, useSelection, useScopedList } from '../ui';
import { BulkTodo } from '../BulkTodo';
import { takeFindInList, AttImg, ChecklistView, findInList, RichText, resolveScheduleSubActivities, ScheduleDepthMarker, ScheduleFoldProvider, useScheduleFolded, useScheduleFoldPreference, ScheduleSubActivityEditButton, ScheduleSubActivityPage, scheduleStepsFor, scheduleSubArchive, useScheduleSubArchive, ScheduleSubActivitySentence, FoldAllBar, FoldBtn, MorePics, readMorePics, safeText, statusCls, checkItems, checklistMinutes, tickChecklistItem, foldAll, useFolded, linkedItems, untick, copyAtt, createdIso, Crud, findingIn, fmtStamp, Hint, ListCtx, readFileField, Stamps, SearchPick, textOrder, onMobile, fmtMinsShort } from '../Crud';
import { habBudgetPatch } from '@/lib/habbudget';
import { dayBlocks, fmtDur, habLink, minsOf, RUN_KEY, schLink, startTimerFor, startTimerForHabit, startTimerForTodo, stopTimer, TimeDay, totalMins } from './timer';
import { HomeCard, NavCtx } from './home';
import { placeManyIn, usePointerSort } from '../PointerSort';
import { SunLine, useSunMarks } from '../Weather';
import { dayStartOf, scheduleDayMinute } from '@/lib/shiftSchedule';
import { onDay, changedOn, spanOf, endAfter, withDayTimes, skippedOn, withSkip } from '@/lib/schedDay';

const PrintBtn = ({ onClick, label }: { onClick: () => void; label: string }) => (
  <div className="lbar" style={{ justifyContent: 'flex-end', marginBottom: 8 }}><button type="button" className="fclear" onClick={onClick}>🖨️ {label}</button></div>
);
const dayLong = (d: string) => new Date(d + 'T12:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** A Work subcategory's name: a job, 🏢 a business or 🤝 a freelance client ('' when none). */
export function workName(list: (k: string) => any[], v: any) {
  if (!v) return '';
  const [k, id] = String(v).includes(':') ? String(v).split(':') : ['wk', String(v)];
  if (k === 'biz') { const b = list('biz').find((x: any) => String(x.id) === id); return b ? `🏢 ${b.name}` : ''; }
  if (k === 'frl') { const c = list('frl').find((x: any) => String(x.id) === id); return c ? `🤝 ${c.client}` : ''; }
  const j = list('wk').find((x: any) => String(x.id) === id);
  return j ? `💼 ${jobLabel(j)}` : '';
}

export function summaryWorkName(list: (k: string) => any[], row: { biz?: unknown; work?: unknown }) {
  const ids = bizIds(row);
  if (ids.includes(ALL_BIZ)) return 'all businesses and jobs';
  const refs = [...ids.map((id) => id.startsWith('wk:') ? id : `biz:${id}`), row.work];
  const names = refs.map((ref) => workName(list, ref).replace(/^(?:🏢 |💼 |🤝 )+/, '')).filter(Boolean);
  return [...new Set(names)].join(', ');
}

/** Today's open tasks (and overdue ones) as a printable checklist. */
function printTodo(list: (k: string) => any[]) {
  const t = today();
  const open = list('todo').filter(todoOpen);
  const row = (x: any) => [x.text || '', x.dueT ? fmtTime(x.dueT) : '', [x.important ? 'Important' : '', x.urgent ? 'Urgent' : ''].filter(Boolean).join(', '), [x.cat, workName(list, x.work)].filter(Boolean).join(' › '), x.status || ''];
  const byTime = (a: any, b: any) => String(a.dueT || '99').localeCompare(String(b.dueT || '99'));
  const head = ['Task', 'Time', 'Flags', 'Category', 'Status'];
  printTables('Todo — today', dayLong(t), [
    { heading: 'Due today', head, rows: open.filter((x: any) => x.due === t).sort(byTime).map(row), empty: 'Nothing due today.' },
    { heading: 'Overdue', head, rows: open.filter((x: any) => x.due && x.due < t).sort((a: any, b: any) => a.due.localeCompare(b.due)).map((x: any) => { const r = row(x); r[1] = fmtDate(x.due) + (x.dueT ? ' ' + fmtTime(x.dueT) : ''); return r; }), empty: 'Nothing overdue.' },
  ], true);
}

/** Todo in tabs: 🗂️ All, 👤 Personal, 💼 Work (the Work category). */
/**
 * ✅ Todo: 🗂️ All · 👤 Personal · 💼 Work (each its tasks, with their views: by time horizon, area, status…), 📅 Today
 * (due today or overdue, on the side the switch at the top picks) and 📊 Analytics — one row of tabs, like Goals.
 */
export function Todo() {
  const scope = useScope();
  const today: '*' | 'life' | 'work' = scope === 'all' ? '*' : scope;
  // in 👤 Personal or 💼 Work mode: no All / Personal / Work / Today tabs (the switch already picked the side); just its tasks
  if (scope !== 'all') return <TodoTab key={scope} which={scope} />;
  return (
    <Tabbed
      label="👤 Personal"
      // (📊 Analytics is a tab of Vision and Goals itself)
      before={[['🗂️ All', <TodoTab key="all" which="*" />]]}
      // (no life-area tabs here: 🧩 By area groups the tasks by area)
      main={<TodoTab key="life" which="life" />}
      more={[['💼 Work', <TodoTab key="work" which="work" />], ['📅 Today', <TodoTab key={'today' + today} which={today} part="today" />]]}
    />
  );
}

// a sub-task goes with its main task, whatever its own category
function todoTop(rows: any[], r: any) {
  const seen = new Set<string>();
  let top = r;
  for (;;) {
    seen.add(String(top.id));
    const up = top.parent && rows.find((x: any) => String(x.id) === String(top.parent));
    if (!up || seen.has(String(up.id))) return top;
    top = up;
  }
}

const NO_AREA = '__none';

function GoalSubtasksInTodo({ side, area, dueBy }: { side: Side; area: string; dueBy?: string }) {
  const { list, patch } = useStore();
  const goalEditor = useRef<{ edit: (goal: any) => void } | null>(null);
  const rows = list('goal')
    .filter((goal: any) => !goal.arch && goal.status !== 'Completed' && onSide(goal, side) && (!area || (goal.area || NO_AREA) === area))
    .flatMap((goal: any) => checkItems(goal.steps).flatMap((step, index) => (
      step.t.trim() && step.kind !== 'Goal' && !step.d && (!dueBy || (step.date && step.date <= dueBy)) ? [{ goal, step, index }] : []
    )))
    .sort((a, b) => (a.step.date || '9999').localeCompare(b.step.date || '9999') || (a.step.time || '99:99').localeCompare(b.step.time || '99:99'));
  if (!rows.length) return null;

  const complete = (goalId: number, index: number) => {
    const goal = list('goal').find((entry: any) => entry.id === goalId);
    const steps = checkItems(goal?.steps);
    if (goal && steps[index]) {
      patch('goal', goal.id, { steps: tickChecklistItem(steps, index, true), edited: new Date().toISOString() });
    }
  };

  return (
    <Card title="Goal subtasks">
      <ul className="chk-view goal-todo-steps">
        {rows.map(({ goal, step, index }) => (
          <li key={`${goal.id}:${index}`}>
            <label>
              <input type="checkbox" checked={false} onChange={() => complete(goal.id, index)} />
              <span>{step.t}</span>
            </label>
            <small className="mu">
              <button type="button" className="ov-open" onClick={() => goalEditor.current?.edit(goal)}>{safeText(goal.title) || 'Untitled goal'}</button>
              {step.date ? ` · ${fmtDate(step.date)}` : ''}{step.time ? ` · ${fmtTime(step.time)}` : ''}
            </small>
          </li>
        ))}
      </ul>
      <div className="crud-ghost">
        <Crud k="goal" filter={() => false} empty="" editable noAdd parentField="parent" childLabel="sub-goal" controller={(api) => { goalEditor.current = api; }} />
      </div>
    </Card>
  );
}


/** Todo › 👤 Personal: all personal tasks, or one life area's (the choice is remembered in this browser). */
function TodoTab({ which: tabWhich, area = '', part = 'tasks' }: { which: '*' | 'life' | 'work'; area?: string; part?: 'tasks' | 'today' }) {
  const { S, list, add, setKey, patch } = useStore();
  // 🗂️ All follows the switch at the top: in 👤 Personal no work tasks (in its grouped views too), in 💼 Work only work ones
  const appScope = useScope();
  const which: '*' | 'life' | 'work' = tabWhich === '*' && appScope !== 'all' ? appScope : tabWhich;
  const inTab = (r: any) => {
    if (which === '*') return true;
    const top = todoTop(list('todo'), r);
    // (All in Personal or Work mode: a task for both counts, as the lists do)
    if (tabWhich === '*') return [which, 'both'].includes(rowScope(C.todo, top));
    if (rowScope(C.todo, top) !== which) return false;
    return !area || (top.cat || NO_AREA) === area;
  };
  const tabDefaults: Record<string, string> = which === 'work' ? { cat: 'Work' } : area && area !== NO_AREA ? { cat: area } : {};
  // completed tasks sit in their own section at the bottom, folded away until opened (remembered in this browser)
  const [showDone, setShowDoneState] = useState(false);
  useEffect(() => { try { setShowDoneState(localStorage.getItem('lifemgr-todo-done') === '1'); } catch {} }, []);
  const setShowDone = (v: boolean) => { setShowDoneState(v); try { localStorage.setItem('lifemgr-todo-done', v ? '1' : '0'); } catch {} };
  const doneN = list('todo').filter((r: any) => inTab(r) && !r.arch && r.status === 'Completed').length;
  // 📋 the task list, or 🧩 a grid of categories (remembered in this browser); the grid uses the list's add / edit forms
  const [tview, setTviewState] = useState<'list' | 'horizon' | 'cat' | 'status' | 'related' | 'priority'>('list');
  const [todoDisplay, setTodoDisplay] = useState<'table' | 'gallery' | 'list'>('gallery');
  useEffect(() => { try { const v = localStorage.getItem('lifemgr-todo-view'); if (['list', 'horizon', 'cat', 'status', 'related', 'priority'].includes(v || '')) setTviewState(v as typeof tview); } catch {} }, []);
  useEffect(() => {
    try {
      const saved = localStorage.getItem('lifemgr-view-todo');
      if (saved === 'table' || saved === 'gallery' || saved === 'list' || saved === 'own') setTodoDisplay(saved === 'own' ? 'gallery' : saved); // (Kanban, now By status, opens as Gallery)
    } catch {}
  }, []);
  const setTodoDisplayPersisted = (mode: typeof todoDisplay) => {
    setTodoDisplay(mode);
    try { localStorage.setItem('lifemgr-view-todo', mode); } catch {}
  };
  const setTview = (v: typeof tview) => { setTviewState(v); try { localStorage.setItem('lifemgr-todo-view', v); } catch {} };
  const todoApi = useRef<{ edit: (r: any) => void; add: (d?: Record<string, string>) => void; duplicate: (r: any) => void } | null>(null);
  const tlink = useTodoSchLink();
  // ticking a task's box completes it (status Completed); unticking puts it back to Not started
  const tick = {
    get: (r: any) => r.status === 'Completed',
    set: (r: any, v: boolean) => patch('todo', r.id, { status: v ? 'Completed' : 'Not started', done: v, edited: new Date().toISOString() }),
  };
  // redraw every minute so the ⌛ time left stays current
  const [, setTick] = useState(0);
  useEffect(() => { const i = setInterval(() => setTick((t) => t + 1), 60000); return () => clearInterval(i); }, []);
  const startTimer = (task: any) => {
    startTimerForTodo(task, S[RUN_KEY], add, setKey);
  };
  const tracked = (task: any) => list('tt').filter((row: any) => String(row.todoId) === String(task.id));
  const linkedBudgetPhoto = (task: any) => {
    const links = [].concat(task.rel || []);
    const link = links.find((value: string) => String(value).startsWith('bud:'));
    return link ? list('bud').find((budget: any) => `bud:${budget.id}` === String(link))?.photo : undefined;
  };
  const todoCard = (task: any) => {
    const entries = tracked(task);
    const running = String(S[RUN_KEY]?.todoId || '') === String(task.id);
    return (
      <>
        {task.photo || linkedBudgetPhoto(task) ? <AttImg att={task.photo || linkedBudgetPhoto(task)} alt={task.text || ''} className="cph fit" /> : null}
        <h4><input type="checkbox" className="done-ck" style={{ width: 'auto', marginRight: 6, verticalAlign: 'middle' }} aria-label={`Completed: ${task.text || 'task'}`} title="Mark completed" checked={task.status === 'Completed'} onChange={(e) => tick.set(task, e.target.checked)} /><TodoSentence r={task} fallback="Untitled task" /></h4>
        <div className="mu" style={{ fontSize: 13 }}>
          {[task.cat, task.due ? `Due ${fmtDate(task.due)}` : '', +task.dur ? `⏱️ ${fmtMins(task.dur)}` : '', task.status || 'Not started'].filter(Boolean).join(' · ')}
        </div>
        {todoLeft(task) ? <div style={{ fontSize: 13, color: todoLeft(task).endsWith('overdue') ? 'var(--rd)' : undefined }}>⌛ {todoLeft(task)}</div> : null}
        {[].concat(task.rel || []).length ? <div style={{ fontSize: 13, marginTop: 4 }}>🔗 {[].concat(task.rel || []).map((r: string) => <span key={r} className="tag">{r}</span>)}</div> : null}
        <div className="row"><span className="mu">⏱️ Time tracked</span><b>{fmtDur(totalMins(entries))}</b></div>
        <small className="mu">{entries.length} linked time {entries.length === 1 ? 'entry' : 'entries'}</small>
        <div style={{ marginTop: 8 }}>
          <button type="button" className="fclear" disabled={running} onClick={() => startTimer(task)}>{running ? '⏺ Timer running' : '▶ Start timer'}</button>
        </div>
      </>
    );
  };
  // 📅 Today: open tasks due today or overdue (oldest first); one added here is due today
  const t0 = today();
  const todoBulk = (rows: any[], clear: () => void) => <BulkTodo rows={rows} onDone={(after) => { after.forEach(tlink.fromTodo); clear(); }} />;
  const todayTab = (
    <div className="todo-tbl">
      <Crud
        k="todo"
        underName={(r: any) => <TodoSentence r={r} />}
        picOf={(r) => r.photo || linkedBudgetPhoto(r)}
        bulk={todoBulk}
        photoInTitle
        line={todoLine}
        doneTick={tick}
        onAdded={(r) => { fillHorizon(patch, r); tlink.fromTodo(r); }}
        onEdited={(_, r) => { fillHorizon(patch, r); tlink.fromTodo(r); }}
        onChange={todoFormChange}
        onDeleted={tlink.todoGone}
        fieldTotals={{ dur: (rows) => fmtMins(rows.reduce((a: number, r: any) => a + (+r.dur || 0), 0)) }}
        empty="Nothing due today or overdue 🎉"
        editable
        confirmDelete="task"
        parentField="parent"
        childLabel="sub-task"
        tableHide={['tod', 'important', 'urgent']}
        lineDone={{ get: (r) => r.status === 'Completed' }}
        card={todoCard}
        defaults={{ ...tabDefaults, due: t0 }}
        filter={(r) => inTab(r) && todoOpen(r) && !!r.due && r.due <= t0}
      />
      <GoalSubtasksInTodo side={which} area={area} dueBy={t0} />
    </div>
  );
  if (part === 'today') return todayTab;
  return (
        <>
          <PrintBtn label="Print today’s todo" onClick={() => printTodo(list)} />
          <div className="sub" role="tablist" aria-label="Todo view">
            <button type="button" role="tab" aria-selected={tview === 'list'} className={tview === 'list' ? 'on' : ''} onClick={() => setTview('list')}>🗂️ All</button>
            <button type="button" role="tab" aria-selected={tview === 'horizon'} className={tview === 'horizon' ? 'on' : ''} onClick={() => setTview('horizon')}>🔭 By time horizon</button>
            <button type="button" role="tab" aria-selected={tview === 'cat'} className={tview === 'cat' ? 'on' : ''} onClick={() => setTview('cat')}>🧩 By area</button>
            <button type="button" role="tab" aria-selected={tview === 'status'} className={tview === 'status' ? 'on' : ''} onClick={() => setTview('status')}>🔖 By status</button>
            <button type="button" role="tab" aria-selected={tview === 'related'} className={tview === 'related' ? 'on' : ''} onClick={() => setTview('related')}>{which === 'work' ? '👥 By related to which business/job' : '👥 By related to'}</button>
            <button type="button" role="tab" aria-selected={tview === 'priority'} className={tview === 'priority' ? 'on' : ''} onClick={() => setTview('priority')} title="Eisenhower matrix: important × urgent">⊞ By priority</button>
          </div>
          <GoalSubtasksInTodo side={which} area={area} />
          <TodoDupCtx.Provider value={(r) => todoApi.current?.duplicate(r)}>
          {['horizon', 'cat', 'status', 'related', 'priority'].includes(tview) ? (
            <>
              <div className="vtog" role="group" aria-label="View">
                <button type="button" className={todoDisplay === 'table' ? 'on' : ''} aria-pressed={todoDisplay === 'table'} onClick={() => setTodoDisplayPersisted('table')}>☰ Table</button>
                <button type="button" className={todoDisplay === 'gallery' ? 'on' : ''} aria-pressed={todoDisplay === 'gallery'} onClick={() => setTodoDisplayPersisted('gallery')}>▦ Gallery</button>
                <button type="button" className={todoDisplay === 'list' ? 'on' : ''} aria-pressed={todoDisplay === 'list'} onClick={() => setTodoDisplayPersisted('list')}>¶ List</button>
              </div>
              {todoDisplay === 'table' ? (
                <div className="card tw">
                  <table><thead><tr><th>Task</th><th>Status</th><th>Due</th><th>Life area</th></tr></thead><tbody>
                    {list('todo').filter(inTab).filter((r: any) => !r.arch && r.status !== 'Completed').map((r: any) => <tr key={r.id}><td><button type="button" className="link" onClick={() => todoApi.current?.edit(r)}>{r.text || 'Untitled task'}</button></td><td><span className={'tag ' + statusCls(r.status)}>{r.status || 'Not started'}</span></td><td>{r.due ? fmtDate(r.due) : '—'}</td><td>{r.cat || '—'}</td></tr>)}
                  </tbody></table>
                </div>
              ) : tview === 'priority' ? <TodoMatrix only={inTab} display={todoDisplay} onAdd={(d) => todoApi.current?.add(d)} onEdit={(r) => todoApi.current?.edit(r)} /> : tview === 'horizon' ? <TodoByHorizon which={which} only={inTab} display={todoDisplay} onAdd={(d) => todoApi.current?.add(d)} onEdit={(r) => todoApi.current?.edit(r)} /> : tview === 'cat' ? <TodoByCategory which={which} only={inTab} display={todoDisplay} onAdd={(d) => todoApi.current?.add(d)} onEdit={(r) => todoApi.current?.edit(r)} /> : tview === 'status' ? <TodoByStatus which={which} only={inTab} display={todoDisplay} onAdd={(d) => todoApi.current?.add(d)} onEdit={(r) => todoApi.current?.edit(r)} /> : <TodoByRelated which={which} only={inTab} display={todoDisplay} onAdd={(d) => todoApi.current?.add(d)} onEdit={(r) => todoApi.current?.edit(r)} />}
            </>
          ) : null}
          </TodoDupCtx.Provider>
          {/* open tasks (in the grid view: only their pop-ups); completed ones move to their own section underneath */}
          <div className={'todo-tbl' + (tview !== 'list' ? ' only-modals' : '')}>
          <Crud
            k="todo"
            underName={(r: any) => <TodoSentence r={r} />}
            picOf={(r) => r.photo || linkedBudgetPhoto(r)}
        bulk={todoBulk}
            reorderable
            duplicable
            dupReset={{ arch: false }}
            photoInTitle
            line={todoLine}
            doneTick={tick}
            onAdded={(r) => { fillHorizon(patch, r); tlink.fromTodo(r); }}
            onEdited={(_, r) => { fillHorizon(patch, r); tlink.fromTodo(r); }}
            onChange={todoFormChange}
            onDeleted={tlink.todoGone}
            fieldTotals={{ dur: (rows) => fmtMins(rows.reduce((a: number, r: any) => a + (+r.dur || 0), 0)) }}
            empty="All clear!"
            editable
            confirmDelete="task"
            parentField="parent"
            childLabel="sub-task"
            tableHide={['tod', 'important', 'urgent']}
            lineDone={{ get: (r) => r.status === 'Completed' }}
            card={todoCard}
            extra={[
              // Important / Urgent as small badges in the table (their own columns are left out there)
              { l: 'Flags', ic: '🚩', after: 'dur', cell: (r) => (r.important || r.urgent ? <span className="flags">{r.important ? <span className="tag" title="Important">📌</span> : null}{r.urgent ? <span className="tag" title="Urgent">🚨</span> : null}</span> : null) },
              // time tracked on the task, with the button that starts the timer for it
              { l: 'Time', ic: '⏱️', cell: (r) => (
                <span className="ttime">
                  {fmtDur(totalMins(tracked(r)))}
                  {String(S[RUN_KEY]?.todoId || '') === String(r.id)
                    ? <span className="mu">⏺ Running</span>
                    : <button type="button" className="ttplay" title={`Start timer for “${r.text}”`} onClick={() => startTimer(r)}>▶</button>}
                </span>
              ) },
            ]}
            filter={(r) => inTab(r) && !r.arch && r.status !== 'Completed'}
            defaults={tabDefaults}
            rowAct={(r) => <button type="button" className="x" title={r.arch ? 'Restore task' : 'Archive task'} onClick={() => patch('todo', r.id, { arch: !r.arch, edited: new Date().toISOString() })}>🗄️</button>}
            controller={(api) => (todoApi.current = api)}
          />
          </div>
          <div className="done-sec todo-tbl">
            <button type="button" className="done-h" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>
              <span>{showDone ? '▾' : '▸'}</span> ✅ Completed ({doneN})
            </button>
            {showDone ? (
              <Crud
            k="todo"
            underName={(r: any) => <TodoSentence r={r} />}
            picOf={(r) => r.photo || linkedBudgetPhoto(r)}
        bulk={todoBulk}
            reorderable
            photoInTitle
            line={todoLine}
            doneTick={tick}
            onAdded={(r) => { fillHorizon(patch, r); tlink.fromTodo(r); }}
            onEdited={(_, r) => { fillHorizon(patch, r); tlink.fromTodo(r); }}
            onChange={todoFormChange}
            onDeleted={tlink.todoGone}
            fieldTotals={{ dur: (rows) => fmtMins(rows.reduce((a: number, r: any) => a + (+r.dur || 0), 0)) }}
            empty="No completed tasks yet."
            editable
            confirmDelete="task"
            parentField="parent"
            childLabel="sub-task"
            tableHide={['tod', 'important', 'urgent']}
            lineDone={{ get: (r) => r.status === 'Completed' }}
            card={todoCard}
            extra={[
              // Important / Urgent as small badges in the table (their own columns are left out there)
              { l: 'Flags', ic: '🚩', after: 'dur', cell: (r) => (r.important || r.urgent ? <span className="flags">{r.important ? <span className="tag" title="Important">📌</span> : null}{r.urgent ? <span className="tag" title="Urgent">🚨</span> : null}</span> : null) },
              // time tracked on the task, with the button that starts the timer for it
              { l: 'Time', ic: '⏱️', cell: (r) => (
                <span className="ttime">
                  {fmtDur(totalMins(tracked(r)))}
                  {String(S[RUN_KEY]?.todoId || '') === String(r.id)
                    ? <span className="mu">⏺ Running</span>
                    : <button type="button" className="ttplay" title={`Start timer for “${r.text}”`} onClick={() => startTimer(r)}>▶</button>}
                </span>
              ) },
            ]}
            noAdd
            filter={(r) => inTab(r) && !r.arch && r.status === 'Completed'}
              />
            ) : null}
          </div>
          <ArchivedFold n={list('todo').filter((r: any) => inTab(r) && r.arch).length} id={`todo-${which}-${area}`}>
            <Crud
              k="todo"
              photoInTitle
              underName={(r: any) => <TodoSentence r={r} />}
              filter={(r) => inTab(r) && !!r.arch}
              empty="No archived tasks."
              editable
              noAdd
              card={todoCard}
              rowAct={(r) => <button type="button" className="x" title="Restore task" onClick={() => patch('todo', r.id, { arch: false, edited: new Date().toISOString() })}>📤</button>}
            />
          </ArchivedFold>
        </>
  );
}

/** A card of open tasks (category or matrix quadrant): tick to complete, click to edit, ＋ to add one with `defaults`. */
type TaskGroup = { key: string; title: ReactNode; hint?: string; rows: any[]; defaults: Record<string, string>; cls?: string; subOf?: (r: any) => string };
/** A task's category as shown: "💪 Health", or "💼 Work › Sales" for a work task with its business area. */
export const todoCatLabel = (list: (k: string) => any[], r: any) =>
  !r?.cat ? '' : r.cat === 'Work' ? `💼 Work${r.wcat ? ` › ${r.wcat}` : ''}` : prodLabel(list(PROD_CATS_KEY), r.cat);

/** The grouped views' ⧉ Duplicate: the task list's own Duplicate? pop-up (set by Todo's tab). */
const TodoDupCtx = createContext<((r: any) => void) | null>(null);
const WorkScheduleCtx = createContext<{ selectedId: string | null; setSelectedId: (id: string | null) => void } | null>(null);

function TaskCards({ groups, onAdd, onEdit, grid = 'tcat-grid', listMode = false, onMove }: { groups: TaskGroup[]; onAdd: (d: Record<string, string>) => void; onEdit: (r: any) => void; grid?: string; listMode?: boolean; onMove?: (row: any, group: TaskGroup) => void }) {
  const { patch, list } = useStore();
  const dup = useContext(TodoDupCtx);
  // ▾ / ▸ a card folds to its heading
  const folds = useFolded(true);
  const t = today();
  // a card's tasks: by subcategory, then in the order they were dragged into, then by due date
  const ordered = (g: TaskGroup) => g.rows.slice().sort((a: any, b: any) => (g.subOf ? (g.subOf(a) || '~').localeCompare(g.subOf(b) || '~') : 0) || (a.ord ?? 1e9) - (b.ord ?? 1e9) || String(a.due || '9999').localeCompare(String(b.due || '9999')));
  // ✋ drag a task (hold it on a phone) above or below another, or into another card: a placeholder shows where it lands
  const sort = usePointerSort((_id, key, index, ids) => {
    const g = groups.find((x) => x.key === key), every = groups.flatMap((group) => group.rows);
    const moved = ids.map((id) => every.find((item: any) => String(item.id) === id)).filter(Boolean);
    if (!g || !moved.length) return;
    const rows = ordered(g);
    // from another card: each takes this card's horizon / status / area first
    moved.forEach((row: any) => { if (!rows.some((r: any) => String(r.id) === String(row.id)) && onMove) onMove(row, g); });
    placeManyIn(rows, moved, index).forEach((r: any, i: number) => { if (r.ord !== i) patch('todo', r.id, { ord: i, edited: new Date().toISOString() }); });
  });
  const placeholder = (g: TaskGroup, rows: any[], i: number) => (sort.showsAt(g.key, i, rows.map((r: any) => String(r.id))) ? <li key={'ph' + i} className="tcat-drop-ph" data-sort-ph aria-hidden="true">Drop here</li> : null);
  return (
    <>
    <FoldAllBar keys={groups.map((g) => `tcat:${g.title}`)} />
    {sort.pickBar}
    <div className={grid + (listMode ? ' tcards-list' : '')}>
      {groups.map((g, gi) => (
        <Fragment key={g.key}>
        {/* as a list, one group under another: a divider between them (🔥 Do first · 📅 Schedule · 🤝 Delegate · 🗑️ Eliminate) */}
        {listMode && gi ? <div className="hdiv tcards-div" role="separator"><span>{g.title}</span></div> : null}
        <div
          className={'card tcat' + (g.cls ? ' ' + g.cls : '') + (listMode ? ' tcat-list-mode' : '') + (sort.dragging && sort.at?.group === g.key ? ' drop-into' : '')}
          {...sort.zone(g.key, g.rows.length)}
        >
          <div className="tcat-h">
            <FoldBtn folded={folds.is(`tcat:${g.title}`)} onFlip={() => folds.flip(`tcat:${g.title}`)} label={String(g.title)} />
            <b>{g.title}</b>
            <span className="mu">{g.rows.length}</span>
            <button type="button" className="x" title="Add a task here" aria-label="Add a task here" onClick={() => onAdd(g.defaults)}>＋</button>
          </div>
          {g.hint ? <small className="mu" style={{ marginTop: -4 }}>{g.hint}</small> : null}
          {folds.is(`tcat:${g.title}`) ? null : g.rows.length || (sort.dragging && sort.at?.group === g.key) ? (
            <ul className="tcat-list">
              {/* split by subcategory (e.g. the Work card by job / business), each under a small divider */}
              {ordered(g).map((r: any, i: number, all: any[]) => [
                g.subOf && (i === 0 || g.subOf(all[i - 1]) !== g.subOf(r)) ? <li key={'d' + r.id} className="tcat-div" role="separator"><span>{g.subOf(r) || 'No subcategory'}</span></li> : null,
                placeholder(g, all, i),
                <li
                  key={r.id}
                  className={(r.parent ? 'sub' : '') + ' sortable' + (sort.dragging === String(r.id) ? ' dragging' : '')}
                  {...sort.item(String(r.id), g.key, i)}
                >
                  <input type="checkbox" aria-label={`Mark “${r.text}” completed`} onChange={() => patch('todo', r.id, { status: 'Completed', done: true, edited: new Date().toISOString() })} />
                  <button type="button" className="tcat-t" onClick={() => onEdit(r)} title="Edit">
                    {listMode ? r.text || 'Untitled task' : <TodoSentence r={r} fallback="Untitled task" />}
                    <small className="mu">{[listMode ? todoCatLabel(list, r) : '', r.due ? (r.due < t ? `⚠️ ${fmtDate(r.due)}` : fmtDate(r.due)) : '', todoLeft(r) ? `⌛ ${todoLeft(r)}` : '', r.status && r.status !== 'Not started' ? r.status : ''].filter(Boolean).join(' · ')}</small>
                  </button>
                  {/* the buttons float over a corner (shown on hover), so the task's text has the card's full width */}
                  <span className="card-acts">
                    {sort.pickBtn(String(r.id), r.text || 'task')}
                    <button type="button" className="x tcat-edit" title="Edit task" aria-label={`Edit ${r.text || 'Untitled task'}`} onClick={() => onEdit(r)}>✏️</button>
                    {dup ? <button type="button" className="x" title="Duplicate task" aria-label={`Duplicate ${r.text || 'Untitled task'}`} onClick={() => dup(r)}>⧉</button> : null}
                    <button type="button" className="x" title="Archive task" aria-label={`Archive ${r.text || 'Untitled task'}`} onClick={() => patch('todo', r.id, { arch: true, edited: new Date().toISOString() })}>🗄️</button>
                  </span>
                </li>,
              ])}
              {placeholder(g, ordered(g), g.rows.length)}
            </ul>
          ) : <p className="mu" style={{ margin: '4px 0 0', fontSize: 13 }}>Nothing here.</p>}
        </div>
        </Fragment>
      ))}
    </div>
    </>
  );
}

/** Todo › By category: a card per category that has open tasks. */
function TodoByHorizon({ only, display, onAdd, onEdit }: { which: '*' | 'life' | 'work'; only: (r: any) => boolean; display: string; onAdd: (d: Record<string, string>) => void; onEdit: (r: any) => void }) {
  const { list, patch } = useStore();
  const rows = list('todo').filter((r: any) => only(r) && !r.arch && r.status !== 'Completed');
  const groups: TaskGroup[] = [
    ...TIME_HORIZONS.map((value) => ({ key: value, title: value, rows: rows.filter((r: any) => r.horizon === value), defaults: { horizon: value } })),
    ...(rows.some((r: any) => !r.horizon) ? [{ key: '', title: 'Not set', rows: rows.filter((r: any) => !r.horizon), defaults: {} }] : []),
  ];
  return (
    <>
      <div className="lbar"><button type="button" className="btn addbtn" title="Shortcut: N" onClick={() => onAdd({})}>＋ Add task</button></div>
      <TaskCards groups={groups} onAdd={onAdd} onEdit={onEdit} listMode={display === 'list'} onMove={(row, group) => patch('todo', row.id, { horizon: group.key || '', edited: new Date().toISOString() })} />
    </>
  );
}

function TodoByCategory({ which, display, only, onAdd, onEdit }: { which: '*' | 'life' | 'work'; display: string; only: (r: any) => boolean; onAdd: (d: Record<string, string>) => void; onEdit: (r: any) => void }) {
  const { list } = useStore();
  const open = list('todo').filter((r: any) => only(r) && !r.arch && r.status !== 'Completed');
  const personalAreaNames = new Set(prodCatNames(list(PROD_CATS_KEY)));
  const groups: TaskGroup[] = which === 'work'
    ? [...new Set([
      ...wcatValues(list).map((v: string) => v.split(SUB_SEP)[0]),
      ...open.map((r: any) => String(r.wcat || '').split(SUB_SEP)[0]).filter(Boolean),
    ])].filter((value) => value && !personalAreaNames.has(value)).map((value) => ({
      key: value,
      title: `${wcatIcon(list, value) ? wcatIcon(list, value) + ' ' : ''}${value}`,
      rows: open.filter((r: any) => String(r.wcat || '').split(SUB_SEP)[0] === value && rowScope(C.todo, r) !== 'life'),
      defaults: { cat: 'Work', wcat: value },
      subOf: (r: any) => workName(list, r.work),
    }))
    : (() => {
      const cats = list(PROD_CATS_KEY), names = prodCatNames(cats);
      return [
        ...names.map((c) => ({ key: c, title: prodLabel(cats, c), rows: open.filter((r: any) => r.cat === c && r.cat !== 'Work'), defaults: { cat: c } })),
        { key: '', title: '❔ No category', rows: open.filter((r: any) => !r.cat || (r.cat !== 'Work' && !names.includes(r.cat))), defaults: {} },
      ];
    })();
  return (
    <>
      <div className="lbar"><button type="button" className="btn addbtn" title="Shortcut: N" onClick={() => onAdd({})}>＋ Add task</button></div>
      {!open.length ? <Empty>No open tasks. ＋ Add task to start one.</Empty> : null}
      <TaskCards groups={groups} onAdd={onAdd} onEdit={onEdit} listMode={display === 'list'} />
    </>
  );
}

function TodoByStatus({ which, display, only, onAdd, onEdit }: { which: '*' | 'life' | 'work'; display: string; only: (r: any) => boolean; onAdd: (d: Record<string, string>) => void; onEdit: (r: any) => void }) {
  const { list, patch } = useStore();
  const rows = list('todo').filter(only).filter((r: any) => !r.arch);
  const groups: TaskGroup[] = TODO_STATUS.map((status) => ({
    key: status,
    title: `${status === 'Completed' ? '✅' : status === 'In progress' ? '🔄' : status === 'On hold' ? '⏸️' : '○'} ${status}`,
    rows: rows.filter((r: any) => (r.status || 'Not started') === status),
    defaults: { status },
    cls: 'st-card ' + statusCls(status),
  }));
  return (
    <>
      <div className="lbar"><button type="button" className="btn addbtn" title="Shortcut: N" onClick={() => onAdd({})}>＋ Add task</button></div>
      {/* one group per status; dropped in another, a task takes that status */}
      <TaskCards groups={groups} onAdd={onAdd} onEdit={onEdit} grid="tcat-grid st-grid4" listMode={display === 'list'} onMove={(r, g) => patch('todo', r.id, { status: g.key, done: g.key === 'Completed', edited: new Date().toISOString() })} />
    </>
  );
}

function TodoByRelated({ which, display, only, onAdd, onEdit }: { which: '*' | 'life' | 'work'; display: string; only: (r: any) => boolean; onAdd: (d: Record<string, string>) => void; onEdit: (r: any) => void }) {
  const { list, patch } = useStore();
  const rows = list('todo').filter(only).filter((r: any) => !r.arch && r.status !== 'Completed');
  // in Work: a card per business, freelance client and job (🏢 Owala's Kitchen…), then the work tasks with none
  const workKey = (r: any) => (!r.work ? '' : String(r.work).includes(':') ? String(r.work) : `wk:${r.work}`);
  const groups: TaskGroup[] = which === 'work' ? [
    ...list('biz').map((b: any) => ({ key: `biz:${b.id}`, title: `🏢 ${b.name}` })),
    ...list('frl').map((c: any) => ({ key: `frl:${c.id}`, title: `🤝 ${c.client}` })),
    ...list('wk').map((j: any) => ({ key: `wk:${j.id}`, title: `💼 ${jobLabel(j)}` })),
    { key: '', title: 'No business or job selected' },
  ].map((g) => ({ ...g, rows: rows.filter((r: any) => workKey(r) === g.key), defaults: { cat: 'Work', ...(g.key ? { work: g.key } : {}) } }))
    .filter((g) => g.key || g.rows.length) : ([
    ['Personal', '👤 Personal'],
    ['Work', '💼 Work'],
    ['Both', '👥 Both'],
  ]).map(([value, title]) => ({
    key: value,
    title,
    rows: rows.filter((r: any) => (r.share || 'Personal') === value),
    defaults: { share: value },
  }));
  // dragged into another card: it takes that business or job (Work), or that Related to
  const onMove = (r: any, g: TaskGroup) => patch('todo', r.id, which === 'work' ? { work: g.key, edited: new Date().toISOString() } : { share: g.key, edited: new Date().toISOString() });
  return (
    <>
      <div className="lbar"><button type="button" className="btn addbtn" title="Shortcut: N" onClick={() => onAdd({})}>＋ Add task</button></div>
      <TaskCards groups={groups} onAdd={onAdd} onEdit={onEdit} listMode={display === 'list'} onMove={onMove} />
    </>
  );
}

/** Todo › Matrix: open tasks by their Important / Urgent tags (the Eisenhower matrix). */
function TodoMatrix({ only, display = 'gallery', onAdd, onEdit }: { only: (r: any) => boolean; display?: string; onAdd: (d: Record<string, string>) => void; onEdit: (r: any) => void }) {
  const { list, patch } = useStore();
  const open = list('todo').filter((r: any) => only(r) && !r.arch && r.status !== 'Completed');
  const q = (imp: boolean, urg: boolean) => open.filter((r: any) => !!r.important === imp && !!r.urgent === urg);
  const yes = 'on'; // what a ticked box submits
  const groups: TaskGroup[] = [
    { key: 'do', title: '🔥 Do first', hint: 'Important · Urgent', rows: q(true, true), defaults: { important: yes, urgent: yes }, cls: 'mx-do' },
    { key: 'plan', title: '📅 Schedule', hint: 'Important · Not urgent', rows: q(true, false), defaults: { important: yes }, cls: 'mx-plan' },
    { key: 'deleg', title: '🤝 Delegate', hint: 'Urgent · Not important', rows: q(false, true), defaults: { urgent: yes }, cls: 'mx-deleg' },
    { key: 'drop', title: '🗑️ Eliminate', hint: 'Not important · Not urgent', rows: q(false, false), defaults: {}, cls: 'mx-drop' },
  ];
  return (
    <>
      <div className="lbar"><button type="button" className="btn addbtn" title="Shortcut: N" onClick={() => onAdd({})}>＋ Add task</button></div>
      {/* dragged into another box, a task takes its Important / Urgent */}
      <TaskCards groups={groups} onAdd={onAdd} onEdit={onEdit} grid="tmx-grid" listMode={display === 'list'} onMove={(row, g) => patch('todo', row.id, { important: !!g.defaults.important, urgent: !!g.defaults.urgent, edited: new Date().toISOString() })} />
    </>
  );
}

/** Todo › Analytics: where tasks stand, what's overdue, the urgent / important split, and tasks finished each week. */
export function TodoAnalytics({ only }: { only: (r: any) => boolean }) {
  const { list } = useStore();
  const [mode, setMode] = useChartMode('todo');
  const [period, setPeriod] = useState<'today' | 'yesterday' | 'month' | 'quarter' | 'year' | 'lastYear'>('today');
  const tasks = list('todo').filter(only).filter((r: any) => !r.arch);
  if (!tasks.length) return <Empty>Add some tasks to see analytics.</Empty>;
  const t = today();
  const todayDate = new Date(t + 'T12:00');
  const yesterdayDate = new Date(todayDate);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const year = todayDate.getFullYear();
  const quarterStart = ld(new Date(year, Math.floor(todayDate.getMonth() / 3) * 3, 1));
  const monthStart = ld(new Date(year, todayDate.getMonth(), 1));
  const yearStart = `${year}-01-01`;
  const lastYearStart = `${year - 1}-01-01`;
  const lastYearEnd = `${year - 1}-12-31`;
  const yesterday = ld(yesterdayDate);
  const [from, to] = period === 'today' ? [t, t]
    : period === 'yesterday' ? [yesterday, yesterday]
    : period === 'month' ? [monthStart, t]
    : period === 'quarter' ? [quarterStart, t]
    : period === 'year' ? [yearStart, t]
    : [lastYearStart, lastYearEnd];
  const createdInPeriod = tasks.filter((task: any) => {
    const created = String(task.created || '').slice(0, 10);
    return created && created >= from && created <= to;
  });
  const createdOpen = createdInPeriod.filter(todoOpen);
  const createdDone = createdInPeriod.filter((x: any) => !todoOpen(x));
  const open = tasks.filter(todoOpen);
  const overdue = open.filter((x: any) => x.due && x.due < t);
  const weekEnd = (() => { const d = new Date(t + 'T12:00'); d.setDate(d.getDate() + 7); return ld(d); })();
  const count = (rows: any[], get: (x: any) => string) => { const o: Record<string, number> = {}; rows.forEach((x) => { const v = get(x); if (v) o[v] = (o[v] || 0) + 1; }); return o; };
  const cats = list(PROD_CATS_KEY);
  // Eisenhower matrix of open tasks
  const q = (imp: boolean, urg: boolean) => open.filter((x: any) => !!x.important === imp && !!x.urgent === urg).length;
  // finished per week, last 8 weeks (dated by when the task was last edited, i.e. marked Completed)
  const monday = weekStartOf; // weeks start on the day chosen in Settings
  const weeks = Array.from({ length: 8 }, (_, i) => { const d = new Date(monday(t) + 'T12:00'); d.setDate(d.getDate() - 7 * (7 - i)); return ld(d); });
  const doneAt = (x: any) => String(x.edited || x.created || '').slice(0, 10);
  const doneAll = tasks.filter((x: any) => !todoOpen(x));
  const perWeek = weeks.map((w) => doneAll.filter((x: any) => { const d = doneAt(x); return d && monday(d) === w; }).length);
  const top = Math.max(1, ...perWeek);
  // 🤝 each person (or vendor, app, device) counted for every open task they have
  const delegated: Record<string, number> = {};
  open.forEach((x: any) => delegIds(x.deleg).forEach((d) => { const n = delegName(list, d); if (n) delegated[n] = (delegated[n] || 0) + 1; }));
  return (
    <>
      <div className="an-bar" style={{ flexWrap: 'wrap', gap: 8 }}>
        <span className="mu" style={{ fontSize: 13 }}>By task creation date</span>
        <div className="sub" role="group" aria-label="Todo analytics date range" style={{ margin: 0 }}>
          {([
            ['today', 'Today'],
            ['yesterday', 'Yesterday'],
            ['month', 'This month'],
            ['quarter', 'This quarter'],
            ['year', 'This year'],
            ['lastYear', 'Last year'],
          ] as const).map(([key, label]) => (
            <button key={key} type="button" className={period === key ? 'on' : ''} aria-pressed={period === key} onClick={() => setPeriod(key)}>{label}</button>
          ))}
        </div>
      </div>
      <Stats>
        <Stat l="📋 Tasks created" v={createdInPeriod.length} s={`${createdOpen.length} open · ${createdDone.length} done`} />
        <Stat l="✅ Completion rate" v={`${createdInPeriod.length ? Math.round((createdDone.length / createdInPeriod.length) * 100) : 0}%`} />
        <Stat l="⚠️ Overdue" v={overdue.length} c={overdue.length ? 'var(--rd)' : undefined} />
        <Stat l="📅 Due today" v={open.filter((x: any) => x.due === t).length} s={`${open.filter((x: any) => x.due && x.due > t && x.due <= weekEnd).length} more in the next 7 days`} />
        <Stat l="🤝 Delegated" v={open.filter((x: any) => delegIds(x.deleg).length).length} s="open tasks" />
      </Stats>
      <Card title="🧭 Urgent / important (open tasks)">
        <div className="eis">
          <div className="eis-c q1"><b>{q(true, true)}</b><span>🔥 Do now</span><small>Urgent & important</small></div>
          <div className="eis-c q2"><b>{q(true, false)}</b><span>🗓️ Plan</span><small>Important, not urgent</small></div>
          <div className="eis-c q3"><b>{q(false, true)}</b><span>🤝 Delegate</span><small>Urgent, not important</small></div>
          <div className="eis-c q4"><b>{q(false, false)}</b><span>🧹 Later / drop</span><small>Neither</small></div>
        </div>
      </Card>
      <Card title="📈 Finished per week (last 8 weeks)">
        <div className="cols" role="img" aria-label={'Tasks finished per week: ' + weeks.map((w, i) => `${fmtDate(w)} ${perWeek[i]}`).join(', ')}>
          {weeks.map((w, i) => (
            <div key={w} className={'col' + (i === 7 ? ' cur' : '')} title={`Week of ${fmtDate(w)}: ${perWeek[i]} done`} tabIndex={0}>
              <span className="cv">{perWeek[i] || ''}</span>
              <span className="cbar"><i style={{ height: `${(perWeek[i] / top) * 100}%` }} /></span>
              <span className="cl">{new Date(w + 'T12:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
            </div>
          ))}
        </div>
        <small className="mu">A task counts in the week it was last edited after being marked Completed.</small>
      </Card>
      <ChartModeToggle mode={mode} setMode={setMode} />
      <div className="ph">
        <Pie title="🔖 By status" data={count(createdInPeriod, (x) => x.status || 'Not started')} mode={mode} />
        <Pie title="🏷️ Open by category" data={count(open, (x) => (x.cat ? prodLabel(cats, x.cat) : 'No category'))} mode={mode} />
        {Object.keys(delegated).length ? <Pie title="🤝 Open, delegated to" data={delegated} mode={mode} /> : null}
      </div>
    </>
  );
}

/** Print the schedule activities supplied by the active view. */
function printSchedule(activities: any[], title: string, date: string, showRepeat = false) {
  const repeat = (x: any) => {
    const days = [].concat(x.days || []) as string[];
    const rec = Array.isArray(x.rec) ? (x.rec[0] || '') : (x.rec || '');
    if (rec === 'Weekly' || (!rec && days.length)) return days.length === 7 || !days.length ? 'Every day' : days.join(', ');
    if (rec && rec !== 'Daily') return (Array.isArray(x.rec) ? x.rec.join(', ') : rec) + (x.start ? ` (from ${fmtDate(x.start)})` : '');
    return 'Every day';
  };
  const rows = activities.map((x: any) => [x.from ? fmtTime(x.from) + (x.to ? ' ~ ' + fmtTime(x.to) : '') : 'Anytime', fmtSpan(spanMins(x.from, x.to)), x.title || '', ...(showRepeat ? [repeat(x)] : []), x.cat || '']);
  const head = ['Time', 'Duration', 'Activity', ...(showRepeat ? ['Repeats'] : []), 'Category'];
  printTables(title, date ? dayLong(date) : '', [{ head, rows, empty: 'No activities yet.' }]);
}

/* ---------- Habits ---------- */

// a habit's log: date → 1 (done) or 'x' (marked missed by hand)
export const hDone = (h: any, d: string) => { const v = (h.log || {})[d]; return v === 1 || v === true; };
const hMissed = (h: any, d: string) => (h.log || {})[d] === 'x';
export const hStreak = (h: any) => {
  let n = 0;
  const d = new Date();
  d.setHours(12);
  if (!hDone(h, ld(d))) d.setDate(d.getDate() - 1);
  while (hDone(h, ld(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
};

/* ---------- Repeats + schedule ↔ habit link ---------- */

/**
 * Whether an activity or habit falls on a date. Older activities have no `rec`: they run on their ticked days (none = every day).
 * Monthly / quarterly / yearly / 5-yearly ones fall on the day of `start` (the 1st of the month when there's no start date).
 */
export function occursOn(x: any, d: string) {
  // ⏸️ turned off in ✨ Ideal schedule (all): not on any day of its schedule until it's turned on again
  if (x?.off) return false;
  const dayName = (value: string) => {
    const key = String(value || '').trim();
    return DAYS.find((day) => day.toLowerCase() === key.toLowerCase() || key.toLowerCase().startsWith(day.toLowerCase())) || key;
  };
  const days = [].concat(x.days || []).map((day) => dayName(String(day))) as string[];
  const dt = new Date(d + 'T12:00'), dn = DAYS[(dt.getDay() + 6) % 7];
  if (x.start && d < x.start) return false;
  const st = x.start ? new Date(x.start + 'T12:00') : null;
  const sameDay = () => {
    const want = st ? st.getDate() : 1, last = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
    return dt.getDate() === Math.min(want, last);
  };
  const months = st ? (dt.getFullYear() - st.getFullYear()) * 12 + dt.getMonth() - st.getMonth() : dt.getMonth();
  const recs = [].concat(x.rec == null ? [] : x.rec).map(String).filter(Boolean);
  if (!recs.length) recs.push('');
  return recs.some((rec) => {
    switch (rec) {
      case 'Once': return !!x.start && d === x.start;
      case 'Daily': return true;
      case 'Weekly': return days.length ? days.includes(dn) : st ? (st.getDay() === dt.getDay()) : true;
      // 📆 on a weekday of the month (e.g. the 4th Sunday), else the same date each month
      case 'Monthly': {
        const weekday = DAYS.find((day) => String(x.mwd || '').toLowerCase().startsWith(day.toLowerCase())) || x.mwd;
        return x.mby === MONTH_WD ? isNthWeekday(dt, x.mnth, weekday) : sameDay();
      }
      case 'Quarterly': return months % 3 === 0 && sameDay();
      case 'Yearly': return months % 12 === 0 && sameDay();
      case 'Every 5 years': return months % 60 === 0 && sameDay();
      default: return !days.length || days.includes(dn);
    }
  });
}

/** Times a week something repeats on average, for weekly-hours totals. */
const perWeek = (x: any) => {
  const n = [].concat(x.days || []).length;
  const rec = [].concat(x.rec || [])[0];
  switch (rec) {
    case 'Daily': return 7;
    case 'Weekly': return n || 1;
    case 'Monthly': return 12 / 52;
    case 'Quarterly': return 4 / 52;
    case 'Yearly': return 1 / 52;
    case 'Every 5 years': return 1 / 260;
    default: return n || 7;
  }
};

// properties an activity and its linked habit share; changing them on either side updates the other
// Details a habit and its linked schedule activities share.
const DETAILS = ['plc', 'uses', 'why', 'minDur', 'notes'];
const ROLLED = ['rec', 'mby', 'mnth', 'mwd', 'days', 'start', 'from', 'to', 'cat', 'ideal'];
// only those filled in: one side's empty detail never wipes the other's (they were set apart before they were linked)
const detailsOf = (r: any) => Object.fromEntries(DETAILS.filter((k) => r[k] !== undefined && r[k] !== null && String(r[k]).trim() !== '' && !(k === 'minDur' && !(+r[k] > 0))).map((k) => [k, r[k]]));

/**
 * Keeps a current-schedule activity and its habit in step. The habit holds the link (`hab.sch` = activity id).
 * Ticking "Also a habit?" / "Also in current schedule?" creates the other side; unticking unlinks it (nothing is deleted).
 */
function useSchHabLink() {
  const { list, add, patch } = useStore();
  // each side keeps its own copy of the photo, so deleting one never removes the other's
  const copyPhoto = async (p: any, id: string, old: any) => {
    if (!p) { if (old && !old.url) attDB.remove(old.id).catch(() => {}); return null; }
    if (p.url) return { ...p, id };
    const a = await attDB.get(p.id);
    if (!a) return old || null;
    await attDB.put({ ...a, id });
    return { ...p, id };
  };
  const shared = (r: any) => ({ ...Object.fromEntries(ROLLED.map((k) => [k, r[k] ?? (k === 'days' ? [] : '')])), ...detailsOf(r) });
  const now = () => new Date().toISOString();

  const fromSch = async (r: any) => {
    const h = list('hab').find((x: any) => String(x.sch) === String(r.id));
    if (!r.isHab) { if (h) patch('hab', h.id, { isSch: false, sch: null }); return; }
    const id = h ? h.id : Date.now() + 1;
    const photo = await copyPhoto(r.photo, `hab-${id}-photo`, h?.photo);
    const v = { ...shared(r), photo, name: r.title, isSch: true, sch: r.id };
    if (h) patch('hab', h.id, { ...v, edited: now() });
    else add('hab', { id, log: {}, created: now(), ...v });
  };

  const fromHab = async (r: any) => {
    // ✨ linked to an ideal activity: its details follow the habit's, and so do the others linked to it
    if (r.ideal && list('schi').some((x: any) => String(x.id) === String(r.ideal)) && Object.keys(detailsOf(r)).length) {
      const d = detailsOf(r), at = now();
      patch('schi', r.ideal, { ...d, edited: at });
      (['sch', 'hab'] as const).forEach((k) => list(k).filter((x: any) => String(x.ideal) === String(r.ideal) && !(k === 'hab' && String(x.id) === String(r.id))).forEach((x: any) => patch(k, x.id, { ...d, edited: at })));
    }
    const s = r.sch ? list('sch').find((x: any) => String(x.id) === String(r.sch)) : null;
    if (!r.isSch) { if (s) patch('sch', s.id, { isHab: false }); patch('hab', r.id, { sch: null }); return; }
    const id = s ? s.id : Date.now() + 1;
    const photo = await copyPhoto(r.photo, `sch-${id}-photo`, s?.photo);
    const v = { ...shared(r), photo, title: r.name, isHab: true };
    if (s) patch('sch', s.id, { ...v, edited: now() });
    else add('sch', { id, notes: '', created: now(), ...v });
    patch('hab', r.id, { sch: id });
  };

  const schGone = (r: any) => list('hab').filter((h: any) => String(h.sch) === String(r.id)).forEach((h: any) => patch('hab', h.id, { isSch: false, sch: null }));
  const habGone = (r: any) => { if (r.sch) patch('sch', r.sch, { isHab: false }); };
  return { fromSch, fromHab, schGone, habGone };
}

/**
 * A task ticked "Also in current schedule?" is time-blocked there as a one-off activity on its due date (from its start to
 * its end time), and an activity ticked "Also a todo?" becomes a task; editing either updates the other (name, day, times,
 * place, category). Unticking or deleting one unlinks them and keeps the other.
 */
/**
 * ✏️ A task's edit pop-up anywhere (e.g. Vision and Goals › All): the Todo list's own form and what it does on saving,
 * with no list drawn. Put the element on the page; call the function with a task to open it.
 */
export function useTodoEditor(): [ReactNode, (r: any) => void, (defaults?: Record<string, string>) => void] {
  const api = useRef<any>(null);
  const { patch } = useStore();
  const tlink = useTodoSchLink();
  const el = (
    <div className="crud-ghost">
      <Crud k="todo" editable noAdd filter={() => false} empty="" confirmDelete="task" parentField="parent" childLabel="sub-task" onChange={todoFormChange} onAdded={(r) => { fillHorizon(patch, r); tlink.fromTodo(r); }} onEdited={(_, r) => { fillHorizon(patch, r); tlink.fromTodo(r); }} controller={(a) => (api.current = a)} />
    </div>
  );
  return [el, (r: any) => api.current?.edit(r), (d?: Record<string, string>) => api.current?.add(d)];
}

/** 🔭 A task's time horizon from its due date: due within a day → 1 day, a week → 1 week, … more than 10 years → Lifetime (overdue: 1 day). */
export const horizonFor = (due: string, t = today()): string => {
  if (!/^\d{4}-\d{2}-\d{2}/.test(due || '')) return '';
  const days = Math.round((new Date(due.slice(0, 10) + 'T12:00').getTime() - new Date(t + 'T12:00').getTime()) / 864e5);
  return days <= 1 ? '1 day' : days <= 7 ? '1 week' : days <= 31 ? '1 month' : days <= 92 ? '1 quarter' : days <= 366 ? '1 year' : days <= 3 * 366 ? '3 years' : days <= 5 * 366 ? '5 years' : days <= 10 * 366 ? '10 years' : 'Lifetime';
};
/** In a task's form: setting or changing its due date sets its time horizon to match (you can still change it after). */
export const todoFormChange = (form: HTMLFormElement, name: string) => {
  if (name !== 'due') return;
  const due = (form.elements.namedItem('due') as HTMLInputElement | null)?.value || '';
  const h = form.elements.namedItem('horizon') as HTMLSelectElement | null;
  const want = horizonFor(due);
  if (h && want && h.value !== want) h.value = want;
};
/** On saving: a task with a due date and no horizon gets one. */
const fillHorizon = (patch: (k: string, id: any, ch: any) => void, r: any) => { const h = horizonFor(r?.due); if (h && !r.horizon) patch('todo', r.id, { horizon: h }); };

/**
 * 🎯 A habit as one line for the tracker: "Do Meditation after Brushing teeth before Breakfast at 7:00 AM for 10 min in
 * Bedroom to stay calm" — each part only when it's set; '' when none is (the name alone says it).
 */
export const habitSentence = (h: any, placeName = '') => {
  const why = String(h?.why || '').trim().replace(/^to\s+/i, '');
  const parts = [
    String(h?.after || '').trim() && `after ${String(h.after).trim()}`,
    String(h?.before || '').trim() && `before ${String(h.before).trim()}`,
    h?.from && h?.to ? `from ${fmtTime(h.from)} to ${fmtTime(h.to)}` : h?.from && `at ${fmtTime(h.from)}`,
    placeName.trim() && `in ${placeName.trim()}`,
    (spanMins(h?.from, h?.to) || +h?.minDur > 0) && `for ${fmtSpan(spanMins(h?.from, h?.to) || +h.minDur)}`,
    why && `to ${why}`,
  ].filter(Boolean);
  return parts.length ? `Do ${String(h?.name || '').trim()} ${parts.join(' ')}` : '';
};

/**
 * ✍️ A todo as a sentence, under its name: "Do <name> on or before <date> <time> (from … to …) in <place> by <me / who
 * it's delegated to> to <why>". Shown when it has a date, time, place, delegate or reason; what you set in bold.
 */
export function TodoSentence({ r, fallback }: { r: any; fallback?: string }) {
  const { list } = useStore();
  const place = r.plc ? placeTitle(list, r.plc) : '';
  const who = r.deleg ? delegName(list, r.deleg) : '';
  const why = String(r.why || '').trim().replace(/^to\s+/i, '');
  const work = summaryWorkName(list, r);
  const tags = summaryTagsText(r.tags);
  if (!r.due && !r.dueT && !r.from && !place && !who && !why && !work) {
    if (!tags) return fallback ? String(r.text || '').trim() || fallback : null;
    return <span className="hab-line todo-line">{fallback ? `${String(r.text || '').trim() || fallback} · ${tags}` : tags}</span>;
  }
  return (
    <span className="hab-line todo-line">
      {startsWithAction(String(r.text || '')) ? null : 'Do '}<b>{String(r.text || '').trim() || 'this'}</b>
      {r.due || r.dueT ? <> on or before <b>{[r.due ? fmtDate(r.due) : '', r.dueT ? fmtTime(r.dueT) : ''].filter(Boolean).join(', ')}</b></> : null}
      {r.from && r.to ? <> from <b>{fmtTime(r.from)}</b> to <b>{fmtTime(r.to)}</b></> : r.from ? <> at <b>{fmtTime(r.from)}</b></> : null}
      {place ? <> in <b>{place}</b></> : null}
      {' '}by <b>{who || 'me'}</b>
      {why ? <> to <b>{why}</b></> : null}
      {work ? <> for <b>{work}</b></> : null}
      {tags ? ` · ${tags}` : null}
    </span>
  );
}

function useTodoSchLink() {
  const { list, add, patch } = useStore();
  const now = () => new Date().toISOString();
  const fromTodo = (r: any) => {
    const s = list('sch').find((x: any) => String(x.todo) === String(r.id));
    if (!r.isSch) { if (s) patch('sch', s.id, { isTodo: false, todo: null }); return; }
    const v = { title: r.text || 'Untitled task', rec: 'Once', start: r.due || today(), days: [], from: r.from || '', to: r.dueT || r.to || '', cat: r.cat || '', plc: s && (!r.plc || placesOf(s.plc).includes(String(r.plc))) && placesOf(s.plc).length ? placesOf(s.plc) : placesOf(r.plc), isTodo: true, todo: r.id };
    if (s) patch('sch', s.id, { ...v, edited: now() });
    else add('sch', { id: Date.now() + 1, notes: '', created: now(), ...v });
  };
  const fromSch = (r: any) => {
    const t = r.todo ? list('todo').find((x: any) => String(x.id) === String(r.todo)) : null;
    if (!r.isTodo) { if (t) patch('todo', t.id, { isSch: false }); if (r.todo) patch('sch', r.id, { todo: null }); return; }
    const v = { text: r.title || 'Untitled', due: r.rec === 'Once' ? r.start || '' : t?.due || r.start || '', from: r.from || '', to: r.to || '', cat: r.cat || '', plc: placesOf(r.plc)[0] || '', isSch: true };
    if (t) { patch('todo', t.id, { ...v, edited: now() }); return; }
    const id = Date.now() + 2;
    add('todo', { id, status: 'Not started', created: now(), ...v });
    patch('sch', r.id, { todo: id });
  };
  const todoGone = (r: any) => list('sch').filter((s: any) => String(s.todo) === String(r.id)).forEach((s: any) => patch('sch', s.id, { isTodo: false, todo: null }));
  const schGone = (r: any) => { if (r.todo) patch('todo', r.todo, { isSch: false }); };
  return { fromTodo, fromSch, todoGone, schGone };
}

/** Current-schedule activities and habits linked to an ideal activity follow its category, photo, place, why, duration and notes (activities its name too); deleting it unlinks them. */
function useIdealLink() {
  const { list, patch, add } = useStore();
  const linked = (id: number) => (['sch', 'hab'] as const).flatMap((k) => list(k).filter((r: any) => String(r.ideal) === String(id)).map((r: any) => [k, r] as const));
  const idealEdited = async (r: any) => {
    for (const [k, x] of linked(r.id)) patch(k, x.id, { ...(k === 'sch' ? { title: r.title } : {}), cat: r.cat ?? '', ...detailsOf(r), photo: await copyAtt(r.photo, `${k}-${x.id}-photo`, x.photo), edited: new Date().toISOString() });
  };
  const idealGone = (r: any) => linked(r.id).forEach(([k, x]) => patch(k, x.id, { ideal: '' }));
  // "Track it as a habit also?": ticked, it gets a habit (or takes the one with its name) that follows its name, repeat, times and category; unticked, the habit stays but stops following
  const idealHabit = async (r: any) => {
    const habs = list('hab').filter((h: any) => String(h.ideal) === String(r.id));
    if (!r.isHab) { habs.forEach((h: any) => patch('hab', h.id, { ideal: '' })); return; }
    const same = (h: any) => !h.ideal && String(h.name || '').trim().toLowerCase() === String(r.title || '').trim().toLowerCase();
    const rows = habs.length ? habs : list('hab').filter(same).slice(0, 1);
    const now = new Date().toISOString();
    const v = { ...Object.fromEntries(ROLLED.map((k) => [k, r[k] ?? (k === 'days' ? [] : '')])), ...detailsOf(r), name: r.title, ideal: r.id };
    for (const h of rows) patch('hab', h.id, { ...v, photo: await copyAtt(r.photo, `hab-${h.id}-photo`, h.photo), edited: now });
    if (!rows.length) { const id = Date.now() + 5; add('hab', { id, log: {}, created: now, ...v, photo: await copyAtt(r.photo, `hab-${id}-photo`) }); }
  };
  // opens ticked when a habit is following it
  const prepIdeal = (r: any) => ({ ...r, isHab: list('hab').some((h: any) => String(h.ideal) === String(r.id)) });
  return { idealEdited, idealGone, idealHabit, prepIdeal };
}

type HabView = 'day' | 'week' | 'month' | 'quarter' | 'year';
const HAB_VIEWS: HabView[] = ['day', 'week', 'month', 'quarter', 'year'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Archived habits are paused: off the tracker, Overview, reminders and contacts, history kept. Sub-habits follow their parent. */
/**
 * A habit's schedule: a sub-habit always follows its main habit's (Repeats, days, start, monthly weekday), the way Manage
 * habits lists it — its own copy, taken when it was added, can be out of date (a weekly-on-Sunday main habit's sub-habit
 * still "Daily" showed every day).
 */
export const habSchedule = (h: any, all: any[]) => {
  const top = habTop(h, all);
  const recOf = (r: any) => (Array.isArray(r) && r.length ? r : (r || 'Daily'));
  if (top === h) return { ...h, rec: recOf(h.rec) };
  return { ...h, rec: recOf(top.rec), days: top.days || [], start: top.start || '', mby: top.mby, mnth: top.mnth, mwd: top.mwd };
};
/** Whether a habit is due on a day (a sub-habit when its main habit is). */
export const habDueOn = (h: any, d: string, all: any[]) => occursOn(habSchedule(h, all), d);
const habTop = (h: any, all: any[]) => {
  let top = h; const seen = new Set<string>();
  while (top?.parent && !seen.has(String(top.id))) { seen.add(String(top.id)); const up = all.find((p: any) => String(p.id) === String(top.parent)); if (!up) break; top = up; }
  return top;
};

export const habArchived = (h: any, all: any[]) => {
  for (let x = h, n = 0; x && n < 20; n++) {
    if (x.arch) return true;
    x = x.parent ? all.find((y: any) => String(y.id) === String(x.parent)) : null;
  }
  return false;
};
export const activeHabits = (all: any[]) => all.filter((h: any) => !habArchived(h, all));
/** "No sugar", "No phone after 10 pm": habits of not doing something (listed after the others, and never timed). */
export const isNoHabit = (h: any) => /^\s*no\b/i.test(String(h?.name || ''));

const ANYTIME = '🕒 Anytime';

export function Habits() {
  const { S, list, patch, add, setKey, readOnly } = useStore();
  const actFill = useActivityFill('hab', 'name');
  const link = useSchHabLink();
  // budgets that pay for a habit (Budget › 🎯 Habit) follow its repeat and days
  // …and take its life area and photo (each keeps its own copy of the photo)
  // "Make it a budget also?": ticked, the habit gets (or keeps) a budget at its cost each time, repeating on its days (Qty = times per
  // period), with its life area and photo; unticked, they're unlinked (both kept)
  const budgetsFollow = async (h: any) => {
    const linked = list('bud').filter((b: any) => String(b.hab) === String(h.id));
    const now = new Date().toISOString();
    if (!h.isBud) { linked.forEach((b: any) => patch('bud', b.id, { hab: '', isHab: false })); return; }
    if (!linked.length) {
      const id = Date.now() + 4;
      const b: any = { id, name: h.name, ideal: h.cost || '', qty: '1', isHab: true, hab: h.id, area: h.cat || '', created: now };
      add('bud', { ...b, ...(habBudgetPatch(b, h) || {}), photo: await copyAtt(h.photo, `bud-${id}-photo`) });
      return;
    }
    for (const b of linked) {
      const nb = { ...b, ideal: h.cost === undefined || h.cost === '' ? b.ideal : h.cost };
      patch('bud', b.id, { ...(habBudgetPatch(nb, h) || {}), ideal: nb.ideal, isHab: true, area: h.cat || '', photo: await copyAtt(h.photo, `bud-${b.id}-photo`, b.photo), edited: now });
    }
  };
  const budgetsUnlink = (h: any) => list('bud').filter((b: any) => String(b.hab) === String(h.id)).forEach((b: any) => patch('bud', b.id, { hab: '', isHab: false }));
  // 🧱 "Is it a problem also?": ticked, the habit gets (or keeps) a problem in Lists › Problems with its name; unticked or
  // deleted, they're unlinked (the problem stays, with what you wrote in it)
  const problemFollow = (h: any) => {
    const linked = list('prob').filter((p: any) => String(p.fromHab) === String(h.id));
    if (!h.isProb) { linked.forEach((p: any) => patch('prob', p.id, { fromHab: '' })); return; }
    const now = new Date().toISOString();
    if (!linked.length) add('prob', { id: Date.now() + 5, title: h.name, ...(h.cat ? { area: h.cat } : {}), status: PROB_STATUS[0], since: today(), share: h.share || 'Personal', ...(h.biz ? { biz: h.biz } : {}), fromHab: h.id, created: now });
    else linked.forEach((p: any) => { if (p.title !== h.name) patch('prob', p.id, { title: h.name, edited: now }); });
  };
  const problemUnlink = (h: any) => list('prob').filter((p: any) => String(p.fromHab) === String(h.id)).forEach((p: any) => patch('prob', p.id, { fromHab: '' }));
  // habits linked before the question existed open with it ticked, and their budget's cost
  const prepHab = (h0: any) => {
    const b = list('bud').find((x: any) => String(x.hab) === String(h0.id));
    const h = h0.isProb === undefined && list('prob').some((p: any) => String(p.fromHab) === String(h0.id)) ? { ...h0, isProb: true } : h0;
    return b && h.isBud === undefined ? { ...h, isBud: true, cost: b.ideal ?? '' } : h;
  };
  // ▶ starts the Time Tracker on a habit, like a Todo task's (time entries link to it as "hab:<id>")
  const timing = (h: any) => String(S[RUN_KEY]?.todoId || '') === habLink(h);
  const startTimer = (h: any) => startTimerForHabit(h, S[RUN_KEY], add, setKey);
  const tracked = (h: any) => list('tt').filter((r: any) => String(r.todoId) === habLink(h));
  const play = (h: any) => isNoHabit(h) ? null : timing(h)
    ? <span className="mu" style={{ fontSize: 12 }} title="The timer is running on this habit">⏺</span>
    : <button type="button" className="ttplay" title={`Start the timer on “${h.name}”`} aria-label={`Start the timer on ${h.name}`} onClick={() => startTimer(h)}>▶</button>;
  // active habits in parent → sub-habit order, with each one's depth for indenting; 👤 Personal / 💼 Work keeps that side's
  // habits (a sub-habit goes with its main habit)
  const scope = useScope();
  const rawHabs = list('hab');
  const inSide = (h: any, seen = new Set<string>()): boolean => {
    if (inScope(C.hab, h, scope)) return true;
    const up = rawHabs.find((x: any) => String(x.id) === String(h.parent ?? ''));
    return !!up && !seen.has(String(h.id)) && inSide(up, seen.add(String(h.id)));
  };
  const every = scope === 'all' ? rawHabs : rawHabs.filter((h: any) => inSide(h));
  // in the order set by dragging them in Manage habits (main habits, and sub-habits under each)
  const all = activeHabits(every).map((h: any, i: number) => [h, i] as const).sort((a, b) => (a[0].ord ?? 1e9) - (b[0].ord ?? 1e9) || a[1] - b[1]).map(([h]) => h);
  const archivedN = every.length - all.length;
  const habRec = (h: any) => (h.parent ? every.find((p: any) => String(p.id) === String(h.parent))?.rec : null) || h.rec || 'Daily';
  // "Every 5 years" gets a tab only when a habit uses it
  const recTabs = ['All', 'Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly', ...(every.some((h: any) => [].concat(habRec(h)).includes('Every 5 years')) ? ['Every 5 years'] : [])];
  const hDepth = new Map<any, number>();
  const hs = (() => {
    const ids = new Set(all.map((h: any) => String(h.id)));
    const kids = new Map<string, any[]>();
    const tops: any[] = [];
    all.forEach((h: any) => { const p = String(h.parent ?? ''); if (p && p !== String(h.id) && ids.has(p)) kids.set(p, [...(kids.get(p) || []), h]); else tops.push(h); });
    const out: any[] = [], seen = new Set<string>();
    const walk = (h: any, d: number) => { if (seen.has(String(h.id))) return; seen.add(String(h.id)); hDepth.set(h.id, d); out.push(h); (kids.get(String(h.id)) || []).forEach((c) => walk(c, d + 1)); };
    // daily habits first, then weekly, monthly, quarterly, yearly…, then the "No …" ones (sub-habits stay under their main habit)
    const recAt = (h: any) => { const i = recTabs.indexOf([].concat(habRec(h))[0]); return i < 0 ? 99 : i; };
    const yes = tops.filter((h) => !isNoHabit(h)).map((h, i) => [h, i] as const).sort((x, z) => recAt(x[0]) - recAt(z[0]) || x[1] - z[1]).map(([h]) => h);
    [...yes, ...tops.filter(isNoHabit)].forEach((h) => walk(h, 0));
    all.forEach((h: any) => { if (!seen.has(String(h.id))) walk(h, 0); });
    return out;
  })();
  // where the "No …" habits start (a small divider goes there), and how many there are
  const noTop = new Set<any>();
  { let inNo = false; hs.forEach((h: any) => { if (!hDepth.get(h.id)) inNo = isNoHabit(h); if (inNo) noTop.add(h.id); }); }
  const divider = (text: string) => <div className="hdiv" role="separator"><span>{text}</span></div>;
  // the rows to show, each with the divider above it (if any): the "No …" habits last, and in 💼 Work the others by time of day.
  // A habit done at several times is listed under each; a sub-habit goes with its main habit.
  // ▾ / ▸ a main habit's sub-habits fold away (remembered in this browser, like a schedule's sub-activities)
  const folds = useFolded(true);
  const hasKids = new Set(all.filter((h: any) => h.parent).map((h: any) => String(h.parent)));
  const foldKey = (h: any) => `hab-${h.id}`;
  const folded = (h: any) => { let p = h.parent ? all.find((x: any) => String(x.id) === String(h.parent)) : null; const seen = new Set<string>(); while (p && !seen.has(String(p.id))) { if (folds.is(foldKey(p))) return true; seen.add(String(p.id)); p = p.parent ? all.find((x: any) => String(x.id) === String(p.parent)) : null; } return false; };
  const mainsWithSubs = hs.filter((h: any) => hasKids.has(String(h.id)));
  const foldAllBtn = mainsWithSubs.length ? (mainsWithSubs.some((h: any) => !folds.is(foldKey(h)))
    ? <button type="button" className="fclear" onClick={() => foldAll(mainsWithSubs.map(foldKey), true)} title="Hide every habit's sub-habits">⊟ {tr('Collapse all')}</button>
    : <button type="button" className="fclear" onClick={() => foldAll(mainsWithSubs.map(foldKey), false)} title="Show every habit's sub-habits">⊞ {tr('Expand all')}</button>) : null;
  const trackerRows = (all0: any[]) => {
    const rows = all0.filter((h: any) => !folded(h));
    const noAt = rows.findIndex((h: any) => noTop.has(h.id));
    const yes = noAt < 0 ? rows : rows.slice(0, noAt), no = noAt < 0 ? [] : rows.slice(noAt);
    // weekly, monthly, quarterly, yearly… habits each under their own divider, after the daily ones (like the "No …" ones)
    // a sub-habit (at any depth) goes with its top habit
    let top: any = null;
    const grpRec = new Map<any, string>();
    yes.forEach((h: any) => { if (!hDepth.get(h.id) || !top) top = h;     grpRec.set(h, [].concat(habRec(top))[0]); });
    const later = recTabs.slice(2);
    const main = yes.filter((h: any) => !later.includes(grpRec.get(h)!));
    const others = later.map((r) => [r, yes.filter((h: any) => grpRec.get(h) === r)] as const).filter(([, g]) => g.length);
    const out: { h: any; key: string; head: string }[] = [];
    // the daily ones by time of day (🕒 Anytime first, then 🌅 Morning, ☀️ Afternoon…), each under a divider, in every mode
    {
      const groups = new Map<string, any[]>([ANYTIME, ...TIMES_OF_DAY].map((x) => [x, []]));
      let times: string[] = [];
      main.forEach((h: any) => {
        if (!hDepth.get(h.id) || !times.length) { const got = habTimes(h, S.prof?.dayHorizon).filter((x) => TIMES_OF_DAY.includes(x)); times = got.length ? got : [ANYTIME]; }
        times.forEach((x) => groups.get(x)!.push(h));
      });
      const used = [...groups].filter(([, g]) => g.length);
      used.forEach(([label, g]) => g.forEach((h, i) => out.push({ h, key: `${label}|${h.id}`, head: i || (used.length === 1 && label === ANYTIME && !others.length && !no.length) ? '' : `${label} (${g.length})` })));
    }
    const REC_ICON: Record<string, string> = { Weekly: '📅', Monthly: '🗓️', Quarterly: '📆', Yearly: '🎯', 'Every 5 years': '⏳' };
    others.forEach(([r, g]) => g.forEach((h: any, i: number) => out.push({ h, key: String(h.id), head: i || !out.length ? '' : `${REC_ICON[r] || '🔁'} ${r} habits (${g.length})` })));
    no.forEach((h: any, i: number) => out.push({ h, key: String(h.id), head: i || !out.length ? '' : `🚫 “No” habits (${no.length})` }));
    return out;
  };
  const t = today();

  // the tracker and the list of habits are two tabs of this page; the list shows active or archived habits
  // one row of tabs: 📈 Tracker · 🎯 Manage · 📊 Analytics
  const [htab, setHtab] = useState<'track' | 'manage' | 'an'>('track');
  const [showArch, setShowArch] = useState(false);
  const [habitPageId, setHabitPageId] = useState<number | null>(null);
  const habitPage = habitPageId == null ? undefined : every.find((habit) => habit.id === habitPageId);
  const habitParent = habitPage?.parent ? every.find((habit) => String(habit.id) === String(habitPage.parent)) : undefined;
  // Manage habits is split by how often a habit repeats; a sub-habit goes with its main habit
  const [recTab, setRecTab] = useState('All');
  // view (remembered, like the calendar's) and the selected day it's built around
  const [view, setViewState] = useState<HabView>('week');
  useEffect(() => {
    try { const v = localStorage.getItem('lifemgr-hab-view') as HabView; if (HAB_VIEWS.includes(v)) setViewState(v); } catch {}
  }, []);
  const setView = (v: HabView) => { setViewState(v); try { localStorage.setItem('lifemgr-hab-view', v); } catch {} };
  const [sel, setSel] = useState(t);
  const s = new Date(sel + 'T12:00'), y = s.getFullYear(), m = s.getMonth(), q = Math.floor(m / 3);
  const at = (yy: number, mm: number, dd: number) => ld(new Date(yy, mm, dd, 12));
  const move = (n: number) => {
    if (view === 'day') setSel(at(y, m, s.getDate() + n));
    else if (view === 'week') setSel(at(y, m, s.getDate() + 7 * n));
    else if (view === 'month') setSel(at(y, m + n, 1));
    else if (view === 'quarter') setSel(at(y, q * 3 + 3 * n, 1));
    else setSel(at(y + n, 0, 1));
  };
  const [from, to] =
    view === 'day' ? [sel, sel]
    : view === 'week' ? [at(y, m, s.getDate() - weekPos(s)), at(y, m, s.getDate() - weekPos(s) + 6)]
    : view === 'month' ? [at(y, m, 1), at(y, m + 1, 0)]
    : view === 'quarter' ? [at(y, q * 3, 1), at(y, q * 3 + 3, 0)]
    : [at(y, 0, 1), at(y, 11, 31)];
  const dates: string[] = [];
  for (const d = new Date(from + 'T12:00'); ld(d) <= to; d.setDate(d.getDate() + 1)) dates.push(ld(d));
  const title =
    view === 'day' ? `${fmtDate(sel)} · ${new Date(sel + 'T12:00').toLocaleDateString('en-IN', { weekday: 'long' })}`
    : view === 'week' ? `${fmtDate(from)} – ${fmtDate(to)}`
    : view === 'month' ? `${MONTH_NAMES[m]} ${y}`
    : view === 'quarter' ? `Q${q + 1} ${y}` : String(y);

  // missed: only when marked ✕ by hand — a day left unmarked stays empty, however long ago it was
  const dueOn = (h: any, d: string) => habDueOn(h, d, every);
  const missed = (h: any, d: string) => hMissed(h, d);
  const toggle = (h: any, d: string) => {
    // each click: blank → ✓ done → ✕ missed → blank
    const log = { ...(h.log || {}) };
    if (hDone(h, d)) log[d] = 'x'; else if (hMissed(h, d)) delete log[d]; else log[d] = 1;
    patch('hab', h.id, { log });
  };
  /** One tick box: green ✓ done, red ✕ missed, faded when not due; future days can't be ticked. */
  const tick = (h: any, d: string, cls = '') => {
    const done = hDone(h, d), miss = !done && missed(h, d), due = dueOn(h, d);
    return (
      <button
        key={d}
        className={`hk ${cls} ${done ? 'on' : miss ? 'miss' : ''} ${!due ? 'off' : ''} ${d === t ? 'tdy' : ''}`}
        disabled={d > t}
        data-past={cls === 'hm' && d < t || undefined}
        title={`${fmtDate(d)} — ${done ? 'done, click to mark missed' : miss ? (hMissed(h, d) ? 'missed, click to clear' : 'missed, click to mark done') : !due ? 'not due' : d > t ? 'upcoming' : 'not done yet, click to mark done'}`}
        aria-label={`${h.name}, ${fmtDate(d)}: ${done ? 'done' : miss ? 'missed' : 'not done'}`}
        onClick={() => toggle(h, d)}
      >
        {cls === 'hm' ? '' : done ? '✓' : miss ? '✕' : ''}
      </button>
    );
  };
  // done out of due days in the period, counting only days up to today
  const score = (h: any) => {
    const due = dates.filter((d) => d <= t && dueOn(h, d));
    const done = dates.filter((d) => d <= t && hDone(h, d)).length;
    return { done, due: due.length, pct: due.length ? Math.round((Math.min(done, due.length) / due.length) * 100) : 0 };
  };
  // the tracker only ticks and times habits: editing, deleting and archiving are on the Manage habits tab
  const acts = (h: any) => <span className="hacts">{play(h)}</span>;
  // ✍️ the habit as a sentence, under its name
  // like the schedules' line: plain words, what you set in bold; how long from its times, else its minimum duration
  const habSpan = (h: any) => spanMins(h.from, h.to) || (+h.minDur > 0 ? +h.minDur : 0);
  const habitLine = (h: any) => {
    const place = h.plc ? placeTitle(list, h.plc) : '';
    if (!habitSentence(h, place)) return null;
    const why = String(h.why || '').trim().replace(/^to\s+/i, '');
    return (
      <span className="hab-line">
        Do <b><ActivityColorDot value={h.activityColor} />{h.name}</b>
        {String(h.after || '').trim() ? <> after <b>{String(h.after).trim()}</b></> : null}
        {String(h.before || '').trim() ? <> before <b>{String(h.before).trim()}</b></> : null}
        {h.from && h.to ? <> from <b>{fmtTime(h.from)}</b> to <b>{fmtTime(h.to)}</b></> : h.from ? <> at <b>{fmtTime(h.from)}</b></> : null}
        {place.trim() ? <> in <b>{place.trim()}</b></> : null}
        {habSpan(h) ? <> for <b>{fmtSpan(habSpan(h))}</b></> : null}
        {why ? <> to <b>{why}</b></> : null}
      </span>
    );
  };
  const habitName = (h: any) => (
    <>
      <span className="withpic" style={hDepth.get(h.id) ? { paddingLeft: hDepth.get(h.id)! * 22 } : undefined}>{hasKids.has(String(h.id)) ? (
        <button type="button" className="chk-fold hab-fold" aria-expanded={!folds.is(foldKey(h))} title={folds.is(foldKey(h)) ? 'Show its sub-habits' : 'Hide its sub-habits'} onClick={(e) => { e.stopPropagation(); folds.flip(foldKey(h)); }}>
          {folds.is(foldKey(h)) ? '▸' : '▾'}{folds.is(foldKey(h)) ? <span className="mu"> {all.filter((x: any) => String(x.parent) === String(h.id)).length}</span> : null}
        </button>
      ) : null}{hDepth.get(h.id) ? <span className="subarrow" aria-hidden="true">↳ </span> : null}{h.photo ? <AttImg att={h.photo} alt="" className="logo" /> : null}{h.icon ? h.icon + ' ' : ''}<button type="button" className="lk act-page-link" aria-label={`Open ${h.name}`} onClick={() => setHabitPageId(h.id)}>{habitLine(h) || h.name}</button></span>
      {/* a work habit shows its work category (e.g. 🍳 Kitchen › Prep) rather than just "Work" */}
      {h.cat === 'Work' && workName(list, h.work) ? <span className="tag" style={{ marginLeft: 6 }} title="Business or job">{workName(list, h.work)}</span> : null}
      {h.cat === 'Work' && h.wcat ? <span className="tag" style={{ marginLeft: 6 }} title="Business area">{wcatIcon(list, h.wcat) ? `${wcatIcon(list, h.wcat)} ` : '🧩 '}{h.wcat}</span>
        : h.cat ? <span className="tag" style={{ marginLeft: 6 }}>{prodLabel(list(PROD_CATS_KEY), h.cat)}</span> : null}
      {h.deleg ? <span className="tag" style={{ marginLeft: 6 }} title="Delegated to">🤝 {delegName(list, h.deleg) || '—'}</span> : null}
      {list('bud').filter((b: any) => String(b.hab) === String(h.id)).map((b: any) => <span key={b.id} className="tag" style={{ marginLeft: 6 }} title={`Budget: ${b.name}`}>💰 {+b.ideal ? `${money(b.ideal)} each time` : b.name}</span>)}
      <span className="mu" style={{ fontSize: 11, marginLeft: 6 }}>{Array.isArray(h.rec) ? h.rec.join(', ') : (h.rec || 'Daily')}{h.from ? ` · ${timeOfDay(h.from, S.prof?.dayHorizon)} · ${fmtTime(h.from)}${h.to ? ' ~ ' + fmtTime(h.to) : ''}` : [].concat(h.todSet || []).length ? ` · ${[].concat(h.todSet || []).join(', ')}` : ''}{h.isSch ? ' · 🗓️ in schedule' : ''}</span>
    </>
  );
  const openDay = (d: string) => { setSel(d); setView('day'); };

  const rate = hs.length
    ? Math.round(
        (hs.reduce((a: number, h: any) => {
          let c = 0;
          for (let i = 0; i < 30; i++) { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - i); if (hDone(h, ld(d))) c++; }
          return a + c;
        }, 0) / (hs.length * 30)) * 100
      )
    : 0;

  let body: ReactNode = null;
  if (!hs.length) body = <Empty>No habits yet. <button type="button" className="fclear" onClick={() => setHtab('manage')}>🎯 Add your first habit</button></Empty>;
  else if (view === 'day') {
    // only the habits due that day (e.g. a Sundays-only habit isn't listed on a Monday)
    const dayHs = hs.filter((h: any) => dueOn(h, sel));
    const card = (h: any, due: boolean) => (
      <div className={'card hday-c' + (hDone(h, sel) ? ' done' : '') + (!due ? ' off' : '')}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600 }}>{habitName(h)}{acts(h)}</div>
          <small className="mu">🔥 {hStreak(h)} day streak{!due ? ' · not due this day' : ''}</small>
        </div>
        {tick(h, sel, 'big')}
      </div>
    );
    body = (
      <div className="hday">
        {trackerRows(dayHs).map(({ h, key, head }) => <Fragment key={key}>{head ? divider(head) : null}{card(h, true)}</Fragment>)}
        {!dayHs.length ? <Empty>No habits due {sel === t ? 'today' : 'on this day'}.</Empty> : null}
      </div>
    );
  } else if (view === 'week' || view === 'month') {
    const sm = view === 'month';
    // a day shows a habit's box only when it's due then (or was marked anyway): a Sundays-only habit has no box on a
    // Saturday; a habit not due on any day shown isn't listed
    const shows = (h: any, d: string) => dueOn(h, d) || hDone(h, d) || hMissed(h, d);
    // with today in view, only today's habits are listed (a Sundays-only habit isn't, on a Saturday); another week or
    // month lists those due on any of its days
    const hasToday = dates.includes(t);
    const weekHs = hs.filter((h: any) => (hasToday ? shows(h, t) : dates.some((d) => shows(h, d))));
    body = !weekHs.length ? <Empty>No habits due {hasToday ? 'today' : sm ? 'this month' : 'this week'}.</Empty> : (
      <div className="card tw">
        <table className={sm ? 'habit-calendar hmonth' : 'habit-calendar'}>
          <thead>
            <tr>
              <th>Habit</th>
              {dates.map((d) => {
                const wd = DAYS[(new Date(d + 'T12:00').getDay() + 6) % 7];
                return (
                  <th key={d} className={d === t ? 'tdy' : ''} data-past={d < t || undefined} style={{ textAlign: 'center', cursor: 'pointer' }} title={`Open ${fmtDate(d)}`} onClick={() => openDay(d)}>
                    {sm ? wd[0] : wd}<br /><small>{+d.slice(8)}</small>
                  </th>
                );
              })}
              <th>Streak</th><th>{sm ? 'Month' : 'Week'}</th>
            </tr>
          </thead>
          <tbody>
            {trackerRows(weekHs).map(({ h, key, head }) => {
              const sc = score(h);
              return (
                <Fragment key={key}>
                {head ? <tr className="hdivrow"><td colSpan={dates.length + 3}>{divider(head)}</td></tr> : null}
                <tr>
                  <td className="hname">{habitName(h)}{acts(h)}</td>
                  {dates.map((d) => <td key={d} className={shows(h, d) ? undefined : 'hk-none'} data-past={d < t || undefined} style={{ textAlign: 'center', padding: sm ? '4px 1px' : undefined }}>{shows(h, d) ? tick(h, d, sm ? 'sm' : '') : null}</td>)}
                  <td style={{ whiteSpace: 'nowrap' }}>🔥 {hStreak(h)}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{sc.done}/{sc.due}</td>
                </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  } else {
    // quarter / year: a heat map per habit — one square per day, weeks as columns (the week's first day at the top)
    const lead = weekPos(from);
    const monthStarts = dates.map((d, i) => ({ d, col: Math.floor((i + lead) / 7) })).filter((x) => x.d.endsWith('-01'));
    body = (
      <div className="hheat">
        {trackerRows(hs).map(({ h, key, head }) => {
          const sc = score(h);
          return (
            <Fragment key={key}>
            {head ? divider(head) : null}
            <div className="card">
              <div className="row" style={{ marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                <span style={{ fontWeight: 600 }}>{habitName(h)}{acts(h)}</span>
                <span className="mu" style={{ fontSize: 13 }}>✓ {sc.done}/{sc.due} due days · <b style={{ color: 'var(--tx)' }}>{sc.pct}%</b> · 🔥 {hStreak(h)}</span>
              </div>
              <div className="hmap-wrap">
                <div className="hmap-m" style={{ gridTemplateColumns: `repeat(${Math.ceil((dates.length + lead) / 7)}, 13px)` }}>
                  {monthStarts.map((x) => <span key={x.d} style={{ gridColumn: x.col + 1 }}>{MONTHS_SHORT[+x.d.slice(5, 7) - 1]}</span>)}
                </div>
                <div className="hmap">
                  {[...Array(lead)].map((_, i) => <span key={'o' + i} />)}
                  {dates.map((d) => tick(h, d, 'hm'))}
                </div>
              </div>
            </div>
            </Fragment>
          );
        })}
        <div className="hlegend mu">
          <span><i className="hk hm on" /> Done</span><span><i className="hk hm miss" /> Missed</span><span><i className="hk hm" /> Not done yet</span><span><i className="hk hm off" /> Not due</span>
        </div>
      </div>
    );
  }

  // ⭐ Top 3: the habits you most want to keep, picked here (synced), each a card of its own above the tracker
  const top: string[] = (S.habTop || []).map(String).filter(Boolean);
  // 👤 Personal keeps its side's habits; 💼 Work doesn't show them at all, and any picks made there stay saved
  const topPool = activeHabits(every);
  const topHere = top.map((id) => topPool.find((x: any) => String(x.id) === id)).filter(Boolean).slice(0, 3);
  const setTop = (ids: string[]) => setKey('habTop', ids);
  const last7 = Array.from({ length: 7 }, (_, i) => at(new Date(t + 'T12:00').getFullYear(), new Date(t + 'T12:00').getMonth(), new Date(t + 'T12:00').getDate() - 6 + i));
  const topHabits = (
    <div className="htop" aria-label="Top 3 habits">
      {[0, 1, 2].map((slot) => {
        const h: any = topHere[slot];
        if (!h) {
          const free = topPool.filter((x: any) => !top.includes(String(x.id)) && !isNoHabit(x));
          return (
            <div key={slot} className="htop-c empty">
              <b>⭐ Top habit {slot + 1}</b>
              {/* 🔎 type to find one */}
              <SearchPick className="htop-pick" value="" none="🔎 Search or pick a habit…" label={`Pick top habit ${slot + 1}`} opts={free.map((x: any) => ({ v: String(x.id), l: String(x.name), img: x.photo }))} onPick={(v) => { if (v) setTop([...top, v]); }} />
            </div>
          );
        }
        const done = hDone(h, t), miss = !done && hMissed(h, t), st = hStreak(h);
        return (
          <div key={slot} className={'htop-c' + (done ? ' done' : '')}>
            <div className="htop-h">
              {h.photo ? <AttImg att={h.photo} alt="" className="logo" /> : <span aria-hidden="true">⭐</span>}
              <b>{h.name}</b>
              <button type="button" className="x" title="Remove from top 3" aria-label={`Remove ${h.name} from top 3`} onClick={() => setTop(top.filter((id) => id !== String(h.id)))}>✕</button>
            </div>
            {h.cat === 'Work' && workName(list, h.work) ? <small className="mu">{workName(list, h.work)}</small> : null}
            {h.cat === 'Work' && h.wcat ? <small className="mu">{wcatIcon(list, h.wcat) || '🧩'} {h.wcat}</small> : h.cat ? <small className="mu">{prodLabel(list(PROD_CATS_KEY), h.cat)}</small> : null}
            <button type="button" className={'htop-today' + (done ? ' on' : miss ? ' miss' : '')} onClick={() => toggle(h, t)} aria-label={`${h.name} today: ${done ? 'done' : miss ? 'missed' : 'not done'}`}>
              {done ? '✓ Done today' : miss ? '✕ Missed today' : dueOn(h, t) ? '○ Mark done today' : '○ Not due today'}
            </button>
            <div className="htop-f">
              <span title="Current streak">🔥 {st} day{st === 1 ? '' : 's'}</span>
              <span className="htop-w" aria-label="Last 7 days">{last7.map((d) => tick(h, d))}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
  return (
        <>
          <div className="sub" role="tablist" aria-label="Habits">
            <button role="tab" aria-selected={htab === 'track'} className={htab === 'track' ? 'on' : ''} onClick={() => setHtab('track')}>📈 Tracker</button>
            <button role="tab" aria-selected={htab === 'manage'} className={htab === 'manage' ? 'on' : ''} onClick={() => setHtab('manage')}>🎯 Manage ({every.length})</button>
            <button role="tab" aria-selected={htab === 'an'} className={htab === 'an' ? 'on' : ''} onClick={() => setHtab('an')}>📊 Analytics</button>
          </div>
          {htab === 'an' ? (
            <>
            <Stats>
              <Stat l="Done today" v={`${hs.filter((h: any) => hDone(h, t)).length} / ${hs.length}`} />
              <Stat l="Best current streak" v={`${Math.max(0, ...hs.map(hStreak))} days`} />
              <Stat l="Last 30 days" v={`${rate}%`} />
            </Stats>
            <div className="pie-grid"><Pie title="🤝 Delegatable vs non-delegatable — habits" data={delegationCounts(hs)} /><Pie title="🤝 Completed today by delegatability" data={delegationCounts(hs.filter((h: any) => hDone(h, t)))} /></div>
            </>
          ) : null}
          {htab === 'track' ? <>
          {/* not asked in 💼 Work */}
          {scope === 'work' ? null : topHabits}
          {foldAllBtn ? <div style={{ margin: '0 0 8px' }}>{foldAllBtn}</div> : null}
          <div className="cn">
            <button onClick={() => move(-1)} aria-label="Previous">‹</button>
            <b>{title}</b>
            <button onClick={() => move(1)} aria-label="Next">›</button>
            <button onClick={() => setSel(t)}>Today</button>
            <div className="vtog" role="group" aria-label="Tracker view" style={{ marginLeft: 'auto' }}>
              {HAB_VIEWS.map((v) => (
                <button key={v} type="button" className={view === v ? 'on' : ''} aria-pressed={view === v} onClick={() => setView(v)}>{v[0].toUpperCase() + v.slice(1)}</button>
              ))}
            </div>
          </div>
          {body}
          </> : <>
          <div className="sub" role="tablist" aria-label="Active or archived habits">
            <button role="tab" aria-selected={!showArch} className={!showArch ? 'on' : ''} onClick={() => setShowArch(false)}>✅ Active ({all.length})</button>
            <button role="tab" aria-selected={showArch} className={showArch ? 'on' : ''} onClick={() => setShowArch(true)}>🗄️ Archived ({archivedN})</button>
          </div>
          <div className="sub" role="tablist" aria-label="Repeats">
            {recTabs.map((r) => (
              <button key={r} role="tab" aria-selected={recTab === r} className={recTab === r ? 'on' : ''} onClick={() => setRecTab(r)}>{r} ({every.filter((h: any) => habArchived(h, every) === showArch && (r === 'All' || [].concat(habRec(h)).includes(r))).length})</button>
            ))}
          </div>
          <Hint>{showArch
            ? 'Archived habits are paused: they’re off the tracker, Overview and reminders, and their ticks and streaks are kept. Restore one to track it again.'
            : 'Tick “Also in current schedule?” to add a habit to your Current schedule too. Its photo, repeat, days, start date, start / end time and category stay the same in both places. Archive a habit to pause it without losing its history.'}</Hint>
          </>}
          {htab === 'manage' ? (
          <Crud
            k="hab"
            editable
            openInTable="Open habit"
            onOpen={(habit) => setHabitPageId(habit.id)}
            // the tick box and Name stay put while the table scrolls sideways
            freeze
            photoInTitle
            reorderable
            confirmDelete="habit"
            duplicable
            // a copy starts with no history and isn't tied to the original's schedule activity or budget
            dupReset={{ log: {}, isSch: false, sch: null, isBud: false, cost: '', arch: false }}
            // added on a tab, it repeats as that tab says (All: daily)
            defaults={{ rec: recTab === 'All' ? 'Daily' : [recTab === 'All' ? 'Daily' : recTab] }}
            onChange={actFill.onChange}
            onAdded={(r) => { link.fromHab(r); habToAlbum(r); budgetsFollow(r); problemFollow(r); actFill.onAdded(r); }}
            onEdited={(_, r) => { link.fromHab(r); habToAlbum(r); budgetsFollow(r); problemFollow(r); }}
            onDeleted={(r) => { link.habGone(r); budgetsUnlink(r); problemUnlink(r); }}
            prepEdit={prepHab}
            parentField="parent"
            // a sub-habit is added with ↳＋ Sub-habit on its main habit, not by picking one in the form
            formHide={['parent']}
            inheritFromParent={['share', 'biz', 'rec', 'mby', 'mnth', 'mwd', 'days', 'start', 'from', 'to', 'todSet', 'minDur', 'cat', 'work', 'wcat']}
            childLabel="sub-habit"
            collapsibleChildren
            // the table shows only these, in this order (Added / edited is always last)
            tableOrder={HAB_COLS}
            tableHide={C.hab.f.map((x) => x.n).filter((n) => !HAB_COLS.includes(n))}
            filter={(r) => habArchived(r, every) === showArch && (recTab === 'All' || [].concat(habRec(r)).includes(recTab))}
            empty={showArch ? 'No archived habits.' : 'No habits yet.'}
            extra={[{ l: 'Duration', ic: '⏳', cell: (r) => fmtSpan(spanMins(r.from, r.to)) || null }, { l: 'Timer', ic: '⏱️', cell: (r) => <span className="ttime">{fmtDur(totalMins(tracked(r)))}{habArchived(r, every) ? null : play(r)}</span> }, { l: 'Archive', cell: (r) => (
              r.arch ? <button type="button" className="fclear" onClick={() => patch('hab', r.id, { arch: false, edited: new Date().toISOString() })}>♻️ Restore</button>
              : habArchived(r, every) ? <span className="mu" title="Its main habit is archived">🗄️ with its main habit</span>
              : <button type="button" className="fclear" onClick={() => patch('hab', r.id, { arch: true, edited: new Date().toISOString() })}>🗄️ Archive</button>
            ) }]}
          />
          ) : null}
          {habitPage ? <ActivityDetailView title={habitPage.name} meta={habitParent?.name} onClose={() => setHabitPageId(null)}
            cover={habitPage.photo ? <AttImg att={habitPage.photo} alt="" className="prj-cover" /> : null}
            onEdit={readOnly ? undefined : () => {
              setShowArch(habArchived(habitPage, every));
              setRecTab('All');
              setHtab('manage');
              findInList('hab', habitPage.name, habitPage.id, 'edit');
              setHabitPageId(null);
            }}
            facts={[
              ['Duration', habSpan(habitPage) ? fmtMinsShort(habSpan(habitPage)) : null],
              ['Category', habitPage.cat ? prodLabel(list(PROD_CATS_KEY), habitPage.cat) : null],
              ['Assigned to', delegName(list, habitPage.deleg)],
              ['Related to', habitPage.share],
              ['Repeats', Array.isArray(habRec(habitPage)) ? habRec(habitPage).join(', ') : habRec(habitPage)],
              ['Place', habitPage.plc ? placeTitle(list, habitPage.plc) : null],
              ['Purpose', habitPage.why],
              ['Notes', habitPage.notes ? <RichText text={habitPage.notes} /> : null],
            ]}>
            {every.some((habit) => String(habit.parent) === String(habitPage.id) && !habit.arch) ? <Card title="↳ Sub-activities">
              <ul>{every.filter((habit) => String(habit.parent) === String(habitPage.id) && !habit.arch).map((habit) =>
                <li key={habit.id}><button type="button" className="lk act-page-link" onClick={() => setHabitPageId(habit.id)}>{habit.name}</button></li>
              )}</ul>
            </Card> : null}
          </ActivityDetailView> : null}
        </>
  );
}

const HAB_COLS = ['name', 'cat', 'wcat', 'from', 'to', 'Duration', 'Timer', 'rec', 'days', 'share', 'Archive'];

/* ---------- Calendar ---------- */

// what can appear on a day; each kind gets a categorical colour (legend below the calendar), text stays in normal ink
const KINDS: Record<string, [string, string]> = {
  fest: ['Festival / holiday', 'var(--s1)'], ev: ['Event', 'var(--s2)'], mt: ['Meeting', 'var(--s3)'], todo: ['Task due', 'var(--s4)'], sch: ['Scheduled (once)', 'var(--s5)'],
  bday: ['Birthday', 'var(--s6)'], anniv: ['Marriage anniversary', 'var(--s7)'], death: ['Death anniversary', 'var(--s8)'], meal: ['Planned meal', 'var(--ac)'], wp: ['Workout', 'var(--mu)'],
  goal: ['Goal', 'var(--s3)'], hab: ['Habit', 'var(--s5)'], bud: ['Budget payment', 'var(--s7)'],
};
/** What the calendar can show, with the default visibility for each browser. */
const CAL_SHOW: [string, string, boolean, boolean?][] = [['ev', '📅 Events', true], ['goal', '🏔️ Goals', true], ['fest', '🎊 Festivals & holidays', true], ['todo', '☐ Todo', false], ['meal', '🍽️ Meal plan', false, true], ['wp', '🏋️ Workout plan', false, true], ['hab', '🔁 Habits', false], ['bud', '💳 Budget payments', true],
  ['bday', '🎂 Birthday', true, true], ['anniv', '💍 Marriage anniversary', true, true], ['death', '🕊️ Death anniversary', true, true]];
const CAL_SHOW_KEY = 'lifemgr-cal-show';
// 🎨 a distinct background colour per day column in the Week view (remembered in this browser); `i` is the day's index in weekDays()
const CAL_DAY_COLORS_KEY = 'lifemgr-cal-day-colors';
const DEFAULT_DAY_COLORS = ['#f87171', '#fb923c', '#facc15', '#4ade80', '#22d3ee', '#60a5fa', '#a78bfa'];
const dayColorBg = (c: string) => `color-mix(in srgb, ${c} 16%, var(--bg))`;
type CalItem = { k: keyof typeof KINDS; t: string; id?: unknown; date?: string };

const yearsSince = (iso: string, d: string) => +d.slice(0, 4) - +iso.slice(0, 4);

const isContentEvent = (event: { content?: boolean }) => event.content === true;
const todIcon = (time?: string) => time ? timeOfDay(time).split(' ')[0] + ' ' : '';

type CalendarEvent = {
  id: unknown; date: string; title: string; kind?: string; rec?: string; time?: string; end?: string;
  status?: string; occurrenceStatus?: Record<string, string>; content?: boolean;
};

export function eventOccursOn(event: CalendarEvent, date: string) {
  return !!event.date && (event.date === date || (REPEAT.includes(event.rec || '') && occursOn({ start: event.date, rec: event.rec }, date)));
}

const eventStatusOn = (event: CalendarEvent, date: string) => {
  const status = (date === event.date ? event.status : event.occurrenceStatus?.[date]) || '';
  return EV_STATUS.includes(status) ? status : 'Scheduled';
};

function eventChip(event: CalendarEvent, date: string): CalItem {
  const time = event.time ? todIcon(event.time) + fmtTime(event.time) + (event.end ? ' ~ ' + fmtTime(event.end) : '') + ' ' : '';
  const festival = event.kind === 'Festival';
  const icon = festival ? '🎊 ' : isContentEvent(event) ? '📣 ' : time ? '' : '📅 ';
  const occurrenceStatus = eventStatusOn(event, date);
  const status = occurrenceStatus === 'Done' || occurrenceStatus === 'Missed' ? ' ' + EV_STATUS_IC[occurrenceStatus] : '';
  return { k: festival ? 'fest' : 'ev', id: event.id, date, t: icon + time + event.title + status };
}

/** Everything on a date, festivals included, tagged by kind. */
export function calItems(d: string, list: (k: string) => any[], me?: any, prof?: any, personal = true): CalItem[] {
  const md = d.slice(5), out: CalItem[] = [];
  const fest = festivalOn(d, prof);
  if (fest) out.push({ k: 'fest', t: '🎊 ' + fest });
  if (FIXED_DAYS[md]) out.push({ k: 'fest', t: '🎊 ' + FIXED_DAYS[md] });
  if (personal && me?.dob && me.dob.slice(5) === md && yearsSince(me.dob, d) >= 0) out.push({ k: 'bday', t: `🎂 Your birthday (${yearsSince(me.dob, d)})` });
  list('ev').filter((e) => eventOccursOn(e, d)).forEach((e) => out.push(eventChip(e, d)));
  list('mt').filter((m) => m.date === d).forEach((m) => out.push({ k: 'mt', t: '💼 ' + (m.time ? fmtTime(m.time) + ' ' : '') + m.title }));
  // a task with a start time shows as a time block (start – end), else at its due time
  const block = (a?: string, b?: string) => (a ? todIcon(a) + fmtTime(a) + (b ? '–' + fmtTime(b) : '') + ' ' : '');
  list('todo').filter((t) => t.due === d && todoOpen(t)).forEach((t) => out.push({ k: 'todo', t: '☐ ' + (t.from ? block(t.from, t.dueT || t.to) : t.dueT ? todIcon(t.dueT) + fmtTime(t.dueT) + ' ' : '') + t.text }));
  // one-off current-schedule activities (not the ones that are a task too, shown above)
  list('sch').filter((s) => s.rec === 'Once' && s.start === d && !s.todo).forEach((s) => out.push({ k: 'sch', t: '🗓️ ' + block(s.from, s.to) + s.title }));
  // books, courses and videos with a due date, until they're finished
  ([['bk', '📖', 'Finished'], ['crs', '🎓', 'Completed'], ['video', '▶️', 'Watched']] as const).forEach(([k, i, doneSt]) =>
    list(k).filter((x) => x.due === d && x.status !== doneSt).forEach((x) => out.push({ k: 'todo', t: `${i} ${x.title}` }))
  );
  if (personal) list('con').forEach((c) => {
    if (c.bday && !c.died && c.bday.slice(5) === md && yearsSince(c.bday, d) >= 0) out.push({ k: 'bday', t: `🎂 ${c.name}’s birthday (${yearsSince(c.bday, d)})` });
    if (c.anniv && c.anniv.slice(5) === md && yearsSince(c.anniv, d) > 0) out.push({ k: 'anniv', t: `💍 ${c.name}’s anniversary (${yearsSince(c.anniv, d)} yrs)` });
    // death anniversaries come round every year on the same date (not in the year itself)
    if (c.died && c.died.slice(5) === md && yearsSince(c.died, d) > 0) out.push({ k: 'death', t: '🕊️ Remembering ' + c.name });
  });
  return out;
}

/** Day items without festivals, as text (used by the Overview banner, which shows festivals itself). */
export function dayItems(d: string, list: (k: string) => any[]) {
  return calItems(d, list).filter((x) => x.k !== 'fest').map((x) => x.t);
}

const Chip = ({ x, onOpen }: { x: CalItem; onOpen?: (event: { id: unknown; date: string }) => void }) => (onOpen && x.id != null && x.date
  // 📌 an event opens its page
  ? <button type="button" className={`cchip cchip-open ${x.k}`} title={`Open: ${x.t}`} onClick={(e) => { e.stopPropagation(); onOpen({ id: x.id, date: x.date! }); }}><i style={{ background: KINDS[x.k][1] }} />{x.t}</button>
  : <span className={`cchip ${x.k}`} title={`${KINDS[x.k][0]}: ${x.t}`}><i style={{ background: KINDS[x.k][1] }} />{x.t}</span>
);

/** 📌 A calendar event as its own page: when and what it's for, its 🔖 status (one tap: Scheduled / Done / Missed) and notes. */
export function EventPage({ id, occurrence, onClose, onEdit }: { id: unknown; occurrence?: string; onClose: () => void; onEdit?: () => void }) {
  const { list, patch } = useStore();
  const e = list('ev').find((x: any) => String(x.id) === String(id));
  if (!e) return null;
  const date = occurrence && eventOccursOn(e, occurrence) ? occurrence : e.date;
  const status = eventStatusOn(e, date);
  const when = [fmtDate(date), e.time ? fmtTime(e.time) + (e.end ? ' – ' + fmtTime(e.end) : '') : ''].filter(Boolean).join(' · ');
  const forWhat = e.share === 'Work' ? `💼 ${bizIds(e).map((b: string) => (b.startsWith('wk:') ? jobLabel(list('wk').find((j: any) => `wk:${j.id}` === b) || {}) : list('biz').find((x: any) => String(x.id) === b)?.name)).filter(Boolean).join(', ') || 'Work'}` : '👤 Personal';
  return (
    <FullView title={<span>{e.kind === 'Festival' ? '🎊' : '📌'} {safeText(e.title) || 'Event'}</span>} onClose={onClose} onEdit={onEdit}
      meta={<span className="mu">{when}</span>}>
      <div className="catpage ev-page">
        <div className="vtog ev-status" role="group" aria-label="Status">
          {EV_STATUS.map((v) => <button key={v} type="button" className={status === v ? 'on' : ''} aria-pressed={status === v} onClick={() => patch('ev', e.id, date === e.date ? { status: v } : { occurrenceStatus: { ...e.occurrenceStatus, [date]: v } })}>{EV_STATUS_IC[v]} {v}</button>)}
        </div>
        <dl className="kv">
          <div><dt>📅 When</dt><dd>{when || '—'}</dd></div>
          {e.rec && e.rec !== 'Once' ? <div><dt>🔁 Repeats</dt><dd>{e.rec}</dd></div> : null}
          <div><dt>👥 It’s for</dt><dd>{forWhat}</dd></div>
          {e.tod ? <div><dt>🌗 Time of day</dt><dd>{String(e.tod)}</dd></div> : null}
        </dl>
        {e.notes ? <p className="mu" style={{ whiteSpace: 'pre-wrap' }}>{String(e.notes)}</p> : null}
      </div>
    </FullView>
  );
}

type CalView = 'week' | 'month' | 'quarter' | 'year' | 'years' | 'months' | 'weeks';
const iso = (y: number, m: number, d: number) => ld(new Date(y, m, d));
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const CAL_VIEW_LABEL: Record<CalView, string> = { week: 'Week', month: 'Month', quarter: 'Quarter', year: 'Year', years: 'All years', months: 'All months', weeks: 'All weeks' };

export function Calendar({ contentOnly = false, contentOwner = '' }: { contentOnly?: boolean; contentOwner?: string } = {}) {
  const { S, list, add, patch } = useStore();
  const nav = useContext(NavCtx);
  const birthYear = S?.me?.dob ? new Date(S.me.dob).getFullYear() : null;
  const [view, setViewState] = useState<CalView>('month');
  useEffect(() => {
    try { const v = localStorage.getItem('lifemgr-cal-view'); if (v === 'month' || v === 'week' || v === 'quarter' || v === 'year' || v === 'years' || v === 'months' || v === 'allmonths' || v === 'all-months' || v === 'all months') setViewState(v === 'allmonths' || v === 'all-months' || v === 'all months' ? 'months' : v); } catch {}
  }, []);
  const setView = (v: CalView) => { setViewState(v); try { localStorage.setItem('lifemgr-cal-view', v); } catch {} };
  const [yearsMore, setYearsMore] = useState(0);
  const [yearSearch, setYearSearch] = useState('');
  const [monthSearch, setMonthSearch] = useState('');
  const [monthsPrev, setMonthsPrev] = useState(0);
  const [monthsMore, setMonthsMore] = useState(0);
  const [weeksPrev, setWeeksPrev] = useState(0);
  const [weeksMore, setWeeksMore] = useState(0);
  const [weekSearch, setWeekSearch] = useState('');
  const [allViewMode, setAllViewMode] = useState<'grid' | 'list' | 'table'>('grid');
  const [yearPage, setYearPage] = useState<number | null>(null);
  const [monthPage, setMonthPage] = useState<{ year: number; month: number } | null>(null);
  const [yearTplOpen, setYearTplOpen] = useState(false);
  const [monthTplOpen, setMonthTplOpen] = useState(false);
  useEffect(() => {
    if (typeof add === 'function' && !list('yeartpl').length) add('yeartpl', { id: Date.now(), name: 'Year', html: DEFAULT_YEAR_TEMPLATE, def: true, created: new Date().toISOString() });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (typeof add === 'function' && !list('monthtpl').length) add('monthtpl', { id: Date.now(), name: 'Month', html: DEFAULT_MONTH_TEMPLATE, def: true, created: new Date().toISOString() });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const scope = useScope();
  const side: Side = scope === 'all' ? '*' : scope;
  const yearNotes = list('yearnote');
  const yearNoteOf = (yr: number) => yearNotes.find((x: any) => String(x.year) === String(yr) && (x.scope || 'all') === scope && cleanHtml(x.html || '').trim());
  const monthNotes = list('monthnote');
  const monthNoteOf = (yr: number, mo: number) => monthNotes.find((x: any) => String(x.year) === String(yr) && String(x.month) === String(mo) && (x.scope || 'all') === scope);
  const monthHasNotes = (yr: number, mo: number) => { const n = monthNoteOf(yr, mo); return !!(n && cleanHtml(n.html || '').trim()); };
  const [sel, setSel] = useState(today());
  const currentDay = today();
  const evApi = useRef<{ add: (d?: Record<string, string>) => void; edit: (r: any) => void } | null>(null);
  const [openEv, setOpenEv] = useState<{ id: unknown; date: string } | null>(null);
  // planned meals come last, after what's only on that day; they're personal, so Work mode leaves them out
  const personal = useScope() !== 'work';
  // 🏋️ that weekday's workout plan; it opens from the day below
  const workoutChip = (d: string): CalItem[] => {
    const dayName = DAYS[(new Date(d + 'T12:00').getDay() + 6) % 7];
    const ex = workoutOn(d, dayName, list('wp'), today());
    if (!ex.length) return [];
    const groups = new Map<string, string[]>();
    list('wp').forEach((row: any) => {
      if (!workoutDay(row, dayName)) return;
      const name = String(row.ex || '').trim();
      if (!name) return;
      const muscle = String(row.mus || '').trim() || 'Other';
      if (!groups.has(muscle)) groups.set(muscle, []);
      if (!groups.get(muscle)!.includes(name)) groups.get(muscle)!.push(name);
    });
    const lines = [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([muscle, names]) => `${muscle}\n  - ${names.join('\n  - ')}`).join('\n');
    return [{ k: 'wp', t: `🏋️\n${lines}` }];
  };
  const [shown, setShownState] = useState<Record<string, boolean>>(() => Object.fromEntries(CAL_SHOW.map(([k, , on]) => [k, on])));
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem(CAL_SHOW_KEY) || 'null'); if (v && typeof v === 'object') setShownState((cur) => ({ ...cur, ...v })); } catch {} }, []);
  const flipShown = (k: string) => setShownState((cur) => { const next = { ...cur, [k]: !cur[k] }; try { localStorage.setItem(CAL_SHOW_KEY, JSON.stringify(next)); } catch {} return next; });
  // 🎨 each day column's background colour in the Week view
  const [dayColors, setDayColors] = useState<string[]>(DEFAULT_DAY_COLORS);
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem(CAL_DAY_COLORS_KEY) || 'null'); if (Array.isArray(v) && v.length === 7 && v.every((c) => typeof c === 'string')) setDayColors(v); } catch {} }, []);
  const setDayColor = (i: number, c: string) => setDayColors((cur) => { const next = cur.slice(); next[i] = c; try { localStorage.setItem(CAL_DAY_COLORS_KEY, JSON.stringify(next)); } catch {} return next; });
  const resetDayColors = () => { setDayColors(DEFAULT_DAY_COLORS); try { localStorage.removeItem(CAL_DAY_COLORS_KEY); } catch {} };
  // 👤 / 💼 events for this mode only (personal ones, or a business's / job's)
  const evScoped = (k: string) => (k === 'ev' ? list('ev').filter((e: any) => inScope(C.ev, e, scope)) : list(k));
  // 🏔️ a goal on its target date (and its start date); 🔁 the habits due that day
  const goalChips = (d: string): CalItem[] => list('goal').filter((g: any) => !g.arch && g.status !== 'Completed' && onSide(g, side)).flatMap((g: any) => [
    ...(g.by === d ? [{ k: 'goal' as const, t: `🏔️ ${safeText(g.title) || 'Goal'} (target)` }] : []),
    ...(g.start === d ? [{ k: 'goal' as const, t: `▶️ ${safeText(g.title) || 'Goal'} starts` }] : []),
    ...checkItems(g.steps).filter((step) => step.date === d && !step.d).map((step) => ({
      k: 'goal' as const,
      t: `🪜 ${step.time ? fmtTime(step.time) + ' ' : ''}${step.t}`,
    })),
  ]);
  const habs = activeHabits(list('hab'));
  const habChips = (d: string): CalItem[] => habs.filter((h: any) => habDueOn(h, d, list('hab'))).map((h: any) => ({ k: 'hab', t: `🔁 ${h.from ? fmtTime(h.from) + ' ' : ''}${h.name}` }));
  const budgetPayments = !contentOnly && shown.bud ? list('bud').filter((b) => !b.arch && b.rec !== 'Daily' && onSide(b, side)) : [];
  const budgetChips = (d: string): CalItem[] => {
    const date = new Date(d + 'T12:00');
    return budgetPayments.filter((b) => buyToday(b, date)).map((b) => ({ k: 'bud', t: `💳 ${safeText(b.name) || 'Budget payment'}` }));
  };
  const matchesContent = (event: any) => isContentEvent(event) && (!contentOwner || inBiz(event, contentOwner));
  const contentEvents = contentOnly ? evScoped('ev').filter(matchesContent) : [];
  const items = (d: string): CalItem[] => contentOnly
    ? contentEvents.filter((event) => eventOccursOn(event, d)).map((event) => eventChip(event, d))
    : [
        ...calItems(d, evScoped, S.me, S.prof, personal).filter((x) => !(x.k in shown) || shown[x.k] || (x.k === 'mt' && shown.ev)),
        ...budgetChips(d),
        ...(shown.goal ? goalChips(d) : []),
        ...(shown.hab ? habChips(d) : []),
        ...(personal && shown.wp ? workoutChip(d) : []),
        ...(personal && shown.meal ? mealsOn(d, S.mealPlan, today()).map((x) => ({ k: 'meal' as const, t: `🍽️ ${x.slot}: ${x.food}` })) : []),
      ];
  const showHijri = S.prof?.islamicCal !== 'off';
  const s = new Date(sel + 'T12:00'), y = s.getFullYear(), m = s.getMonth();
  const [monthTheme, setMonthTheme] = useState('');
  useEffect(() => { const n = monthNoteOf(y, m); setMonthTheme(n?.theme || ''); }, [y, m, monthNotes, scope]);
  const saveMonthTheme = (v: string) => {
    const existing = monthNoteOf(y, m);
    if (existing) patch('monthnote', existing.id, { theme: v, edited: new Date().toISOString(), scope });
    else add('monthnote', { id: Date.now(), year: y, month: m, theme: v, scope, created: new Date().toISOString(), edited: new Date().toISOString() });
  };
  const q = Math.floor(m / 3);
  // move the selected day by a week, a month, a quarter or a year, depending on the view
  const move = (n: number) => {
    if (view === 'week') setSel(iso(y, m, s.getDate() + 7 * n));
    else if (view === 'year') setSel(iso(y + n, m, 1));
    else if (view === 'quarter') setSel(iso(y, q * 3 + 3 * n, 1));
    else if (view === 'years' || view === 'months' || view === 'weeks') return;
    else setSel(iso(y, m + n, 1));
  };
  const monday = new Date(y, m, s.getDate() - weekPos(s)); // the week's first day (Settings › Start week on)
  const week = Array.from({ length: 7 }, (_, i) => iso(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
  const currentYear = new Date().getFullYear();
  const yearsStart = currentYear - 90;
  const yearsEnd = currentYear + 100 + yearsMore * 100;
  const years = Array.from({ length: yearsEnd - yearsStart + 1 }, (_, i) => yearsStart + i);
  const yearSearchTerm = yearSearch.trim().toLowerCase();
  const visibleYears = years.filter((yr) => {
    if (!yearSearchTerm) return true;
    if (String(yr).includes(yearSearchTerm)) return true;
    const note = yearNoteOf(yr);
    return !!note?.theme && String(note.theme).toLowerCase().includes(yearSearchTerm);
  });
  const allMonthsList = Array.from({ length: 24 + monthsMore * 12 }, (_, i) => {
    const d = new Date(s.getFullYear(), s.getMonth() + i - monthsPrev * 12, 1);
    return { year: d.getFullYear(), month: d.getMonth(), label: `${MONTH_NAMES[d.getMonth()]} (${d.getFullYear()})`, alt: `${MONTH_NAMES[d.getMonth()]} ( ${d.getFullYear()} )` };
  });
  const monthSearchTerm = monthSearch.trim().toLowerCase();
  const visibleMonths = allMonthsList.filter((mo) => {
    if (!monthSearchTerm) return true;
    return mo.label.toLowerCase().includes(monthSearchTerm) || String(mo.year).includes(monthSearchTerm) || MONTH_NAMES[mo.month].toLowerCase().includes(monthSearchTerm);
  });
  const birthDob = S.me?.dob ? new Date(String(S.me.dob) + 'T12:00') : null;
  const currentWeekNo = birthDob ? Math.floor((new Date(today() + 'T12:00').getTime() - birthDob.getTime()) / 604800000) + 1 : 1;
  const allWeeksList = Array.from({ length: 52 + weeksMore * 52 }, (_, i) => {
    const n = currentWeekNo - weeksPrev * 52 + i;
    if (n < 1 || !birthDob) return null;
    const start = new Date(birthDob.getTime() + (n - 1) * 604800000);
    const end = new Date(start.getTime() + 6 * 864e5);
    return { no: n, start: iso(start.getFullYear(), start.getMonth(), start.getDate()), end: iso(end.getFullYear(), end.getMonth(), end.getDate()), label: `Week #${n}` };
  }).filter(Boolean) as { no: number; start: string; end: string; label: string }[];
  const weekSearchTerm = weekSearch.trim().toLowerCase();
  const visibleWeeks = allWeeksList.filter((wk) => {
    if (!weekSearchTerm) return true;
    return String(wk.no).includes(weekSearchTerm) || wk.start.includes(weekSearchTerm) || wk.end.includes(weekSearchTerm) || fmtDate(wk.start).toLowerCase().includes(weekSearchTerm) || fmtDate(wk.end).toLowerCase().includes(weekSearchTerm);
  });
  const title =
    view === 'years' ? `All years (${yearsStart} – ${yearsEnd})` : view === 'months' ? 'All months' : view === 'weeks' ? 'All weeks' : view === 'year' ? String(y) : view === 'quarter' ? `Q${q + 1} ${y}` : view === 'week' ? `${fmtDate(week[0])} – ${fmtDate(week[6])}` : `${MONTH_NAMES[m]} ${y}`;

  // days left in the week / month / quarter / year on screen, counted from today
  const [pStart, pEnd] =
    view === 'week' ? [week[0], week[6]]
    : view === 'month' ? [iso(y, m, 1), iso(y, m + 1, 0)]
    : view === 'quarter' ? [iso(y, q * 3, 1), iso(y, q * 3 + 3, 0)]
    : view === 'years' ? [iso(y, 0, 1), iso(y, 11, 31)]
    : view === 'months' ? [iso(allMonthsList[0]?.year ?? y, allMonthsList[0]?.month ?? m, 1), iso(allMonthsList[allMonthsList.length - 1]?.year ?? y, (allMonthsList[allMonthsList.length - 1]?.month ?? m) + 1, 0)]
    : [iso(y, 0, 1), iso(y, 11, 31)];
  const dayN = (d: string) => Math.round(new Date(d + 'T12:00').getTime() / 864e5);
  const tn = dayN(today()), total = dayN(pEnd) - dayN(pStart) + 1;
  const unit = view === 'week' ? 'this week' : view === 'month' ? MONTH_NAMES[m] : view === 'quarter' ? `Q${q + 1} ${y}` : view === 'years' ? 'Years' : view === 'months' ? 'Months' : String(y);
  const plural = (n: number) => `${n} day${n === 1 ? '' : 's'}`;
  const st = tn > dayN(pEnd) ? 'over' : tn < dayN(pStart) ? 'ahead' : 'now';
  const leftN = dayN(pEnd) - tn, doneN = Math.min(total, Math.max(0, tn - dayN(pStart) + 1));
  const pct = Math.round((doneN / total) * 100);
  // weekdays / weekend days still to come after today
  let wkdays = 0, wkends = 0;
  if (st === 'now') for (let i = 1; i <= leftN; i++) { const d = new Date(today() + 'T12:00'); d.setDate(d.getDate() + i); if (d.getDay() % 6) wkdays++; else wkends++; }
  const countdown = (
    <div className={'dleft ' + st}>
      <div className="dln">
        <b>{st === 'now' ? leftN : st === 'ahead' ? dayN(pStart) - tn : '✓'}</b>
        <span>{st === 'now' ? <>day{leftN === 1 ? '' : 's'} left in<br /><strong>{unit}</strong></> : st === 'ahead' ? <>day{dayN(pStart) - tn === 1 ? '' : 's'} until<br /><strong>{unit}</strong></> : <><strong>{unit}</strong><br />is over</>}</span>
      </div>
      <div className="dlb">
        <div className="bar"><i style={{ width: pct + '%' }} /></div>
        <div className="dlm">
          <span>{st === 'now' ? `Day ${doneN} of ${total} · ${pct}% done` : st === 'over' ? `All ${total} days done` : `${plural(total)} long`}</span>
          <span>{st === 'now' ? (leftN ? `${plural(wkdays).replace('day', 'weekday')} · ${wkends} weekend day${wkends === 1 ? '' : 's'}` : 'Last day today') : `${fmtDate(pStart)} – ${fmtDate(pEnd)}`}</span>
        </div>
      </div>
    </div>
  );

  const monthGrid = (yy: number, mm: number, mini: boolean) => {
    const off = weekPos(new Date(yy, mm, 1)), dim = new Date(yy, mm + 1, 0).getDate();
    return (
      <div className={mini ? 'cal mini' : 'cal'}>
        {weekDays().map((d) => <div key={d} className="h">{mini ? d[0] : d}</div>)}
        {[...Array(off)].map((_, i) => <div key={'o' + i} />)}
        {[...Array(dim)].map((_, i) => {
          // the small quarter and year grids leave meals out: a plan that repeats would mark every day
          const ds = iso(yy, mm, i + 1), it = items(ds).filter((x) => !mini || (x.k !== 'meal' && x.k !== 'wp'));
          const cls = `d ${ds === currentDay ? 't' : ''} ${ds === sel ? 's' : ''} ${it.length ? 'has' : ''}`;
          if (mini)
            return (
              <button key={ds} className={cls} data-date={ds} data-past={ds < currentDay || undefined} title={it.length ? it.map((x) => x.t).join('\n') : fmtDate(ds)} onClick={() => { setSel(ds); setView('month'); }}>
                {i + 1}
                {it.length ? <i style={{ background: KINDS[it[0].k][1] }} /> : null}
              </button>
            );
          return (
            <div key={ds} className={cls} data-date={ds} data-past={ds < currentDay || undefined} onClick={() => setSel(ds)}>
              <b>{i + 1}</b>{showHijri ? <small className="hj">{hijri(ds, true)}</small> : null}
              {it.slice(0, 3).map((x, j) => <Chip key={j} x={x} onOpen={setOpenEv} />)}
              {it.length > 3 ? <span className="more">+{it.length - 3} more</span> : null}
            </div>
          );
        })}
      </div>
    );
  };

  if (yearPage != null) return <YearPage year={yearPage} onBack={() => setYearPage(null)}
    onCalendar={() => { setSel(iso(yearPage, 0, 1)); setView('year'); setYearPage(null); }} />;
  if (monthPage != null) return <MonthPage year={monthPage.year} month={monthPage.month} onBack={() => setMonthPage(null)}
    onCalendar={() => { setSel(iso(monthPage.year, monthPage.month, 1)); setView('month'); setMonthPage(null); }} />;
  const selItems = items(sel);
  return (
    <>
      <div className="card">
        <div className="cn">
          {view !== 'years' && view !== 'months' ? <button onClick={() => move(-1)} aria-label="Previous">‹</button> : <span />}
          <b>{title}</b>
          {view !== 'years' && view !== 'months' ? <button onClick={() => move(1)} aria-label="Next">›</button> : <span />}
          <button onClick={() => { setSel(today()); setYearsMore(0); setMonthsPrev(0); setMonthsMore(0); setWeeksPrev(0); setWeeksMore(0); }}>Today</button>
          <button type="button" className="btn addbtn" onClick={() => evApi.current?.add({ date: sel })} title={`Add ${contentOnly ? 'content' : 'an event'} on ${fmtDate(sel)}`}>＋ {contentOnly ? 'Add content' : 'Add event'}</button>
          <div className="vtog" role="group" aria-label="Calendar view" style={{ marginLeft: 'auto' }}>
            {(['week', 'month', 'quarter', 'year', 'years', 'months', 'weeks'] as CalView[]).map((v) => (
              <button key={v} type="button" className={view === v ? 'on' : ''} aria-pressed={view === v} onClick={() => setView(v)}>{CAL_VIEW_LABEL[v]}</button>
            ))}
          </div>
        </div>
        {!contentOnly && (
          <div className="cal-show" role="group" aria-label="Show on the calendar">
            <span className="mu">Show:</span>
            {CAL_SHOW.filter(([, , , personalOnly]) => !personalOnly || personal).map(([k, l]) => <button key={k} type="button" className={'cal-tog' + (shown[k] ? ' on' : '')} aria-pressed={!!shown[k]} onClick={() => flipShown(k)}>{shown[k] ? '✓ ' : ''}{l}</button>)}
          </div>
        )}
        {view === 'week' ? (
          <div className="cal-daycolors" role="group" aria-label="Week day background colours">
            <span className="mu">🎨 Day colours:</span>
            {weekDays().map((d, i) => (
              <label key={d} className="cal-daycolor" title={`${d} background colour`}>
                <input type="color" aria-label={`${d} background colour`} value={dayColors[i]} onChange={(e) => setDayColor(i, e.target.value)} />
                <span>{d}</span>
              </label>
            ))}
            <button type="button" className="fclear" onClick={resetDayColors}>Reset</button>
          </div>
        ) : null}
        {view !== 'years' && view !== 'weeks' ? countdown : null}
        {view === 'month' ? monthGrid(y, m, false) : null}
        {view === 'week' ? (
          <div className="wk">
            {week.map((ds, i) => {
              const it = items(ds);
              return (
                <div key={ds} className={`wkd ${ds === currentDay ? 't' : ''} ${ds === sel ? 's' : ''}`}
                  data-date={ds} data-past={ds < currentDay || undefined} style={{ '--calendar-day-bg': dayColorBg(dayColors[i]) } as CSSProperties} onClick={() => setSel(ds)}>
                  <div className="wkh"><span className="mu">{weekDays()[i]}</span> <b>{fmtDate(ds)}</b>{showHijri ? <div className="mu" style={{ fontSize: 11 }}>☪ {hijri(ds)}</div> : null}</div>
                  {it.length ? it.map((x, j) => <Chip key={j} x={x} onOpen={setOpenEv} />) : <span className="mu" style={{ fontSize: 12 }}>—</span>}
                </div>
              );
            })}
          </div>
        ) : null}
        {view === 'year' || view === 'quarter' ? (
          <>
          {view === 'year' ? <div className="cal-years-bar"><button type="button" className="btn now-btn" onClick={() => { const el = document.querySelector('.yrm.now'); if (el && typeof (el as any).scrollIntoView === 'function') (el as any).scrollIntoView({ block: 'center', behavior: 'smooth' }); }}>Now</button></div> : null}
          <div className="yr">
            {MONTH_NAMES.map((name, mm) => (view === 'quarter' && Math.floor(mm / 3) !== q ? null :
              <div key={name} className={'yrm' + (view === 'year' && y === new Date().getFullYear() && mm === new Date().getMonth() ? ' now' : '')}>
                <button className="yrt" onClick={() => { setSel(iso(y, mm, 1)); setView('month'); }}>{name}</button>
                {monthGrid(y, mm, true)}
              </div>
            ))}
          </div>
          </>
        ) : null}
        {view === 'years' ? (
          <>
            <div className="cal-years-bar">
              <input type="search" aria-label="Search years" placeholder="Search years" value={yearSearch} onChange={(e) => setYearSearch(e.target.value)} style={{ width: 220 }} />
              <button type="button" className="fclear" aria-expanded={yearTplOpen} onClick={() => setYearTplOpen((v) => !v)}>Notes templates</button>
              <button type="button" className="btn" onClick={() => { const el = document.querySelector('.cal-year-page.t'); if (el && typeof (el as any).scrollIntoView === 'function') (el as any).scrollIntoView({ block: 'center', behavior: 'smooth' }); }}>This year</button>
              <button type="button" className="btn" onClick={() => { setSel(today()); const el = document.querySelector('.cal-year-page.t'); if (el && typeof (el as any).scrollIntoView === 'function') (el as any).scrollIntoView({ block: 'center', behavior: 'smooth' }); }}>Now</button>
              <span className="vtog" role="group" aria-label="All years view" style={{ marginLeft: 'auto' }}>
                {(['grid', 'list', 'table'] as const).map((v) => <button key={v} type="button" className={allViewMode === v ? 'on' : ''} onClick={() => setAllViewMode(v)}>{v === 'grid' ? 'Grid' : v === 'list' ? 'List' : 'Table'}</button>)}
              </span>
            </div>
            {allViewMode === 'grid' ? (
            <div className="yr cal-years" aria-label="All years">
              {visibleYears.map((yr) => (
                <div key={yr} className={'cal-year cal-year-page' + (yr === currentYear ? ' t' : '') + (birthYear != null && yr >= birthYear && yr <= currentYear ? ' life' : '')} data-past={yr < currentYear || undefined}>
                  <button type="button" className={'cal-year-open' + (yr === y ? ' on' : '') + (yearNoteOf(yr) ? ' has' : '')} aria-label={`Open ${yr} page`} title={`Open ${yr} page`} onClick={() => setYearPage(yr)}>
                    <span className="cal-year-num">{yr}</span>
                    {birthYear != null && yr >= birthYear ? <span className="cal-year-no">#{yr - birthYear + 1}</span> : null}
                    <span className="cal-year-note-label">{yearNoteOf(yr) ? '📝 Notes added' : '🗒️ Add notes'}</span>
                  </button>
                  <button type="button" className="cal-year-cal" aria-label={`Open ${yr} calendar`} title={`Open ${yr} calendar`} onClick={() => { setSel(iso(yr, 0, 1)); setView('year'); }}>📅</button>
                </div>
              ))}
            </div>
            ) : allViewMode === 'list' ? (
            <ul className="cal-all-list">
              {visibleYears.map((yr) => (
                <li key={yr} className={yr === currentYear ? 't' : ''}>
                  <button type="button" onClick={() => setYearPage(yr)}>{yr}{birthYear != null && yr >= birthYear ? ` #${yr - birthYear + 1}` : ''} {yearNoteOf(yr) ? '📝 Notes added' : '🗒️ Add notes'}</button>
                  <button type="button" onClick={() => { setSel(iso(yr, 0, 1)); setView('year'); }}>📅</button>
                </li>
              ))}
            </ul>
            ) : (
            <div className="tw"><table><thead><tr><th>Year</th><th>Notes</th></tr></thead><tbody>{visibleYears.map((yr) => <tr key={yr} className={yr === currentYear ? 't' : ''}><td><button type="button" onClick={() => setYearPage(yr)}>{yr}{birthYear != null && yr >= birthYear ? ` #${yr - birthYear + 1}` : ''}</button></td><td>{yearNoteOf(yr) ? '📝 Notes added' : '🗒️ Add notes'}</td><td><button type="button" onClick={() => { setSel(iso(yr, 0, 1)); setView('year'); }}>📅</button></td></tr>)}</tbody></table></div>
            )}
            <div className="cal-years-bar">
              <button type="button" className="btn" onClick={() => setYearsMore((n) => n + 1)}>Load more years</button>
            </div>
            {yearTplOpen ? <YearNotesTemplates /> : null}
          </>
        ) : null}
        {view === 'months' ? (
          <>
          <div className="cal-years-bar">
            <input type="search" aria-label="Search months" placeholder="Search months" value={monthSearch} onChange={(e) => setMonthSearch(e.target.value)} style={{ width: 220 }} />
            <button type="button" className="btn" onClick={() => setMonthsPrev((n) => n + 1)}>Load previous months</button>
            <span className="vtog" role="group" aria-label="All months view" style={{ marginLeft: 'auto' }}>
              {(['grid', 'list', 'table'] as const).map((v) => <button key={v} type="button" className={allViewMode === v ? 'on' : ''} onClick={() => setAllViewMode(v)}>{v === 'grid' ? 'Grid' : v === 'list' ? 'List' : 'Table'}</button>)}
            </span>
          </div>
          {allViewMode === 'grid' ? (
          <div className="yr cal-months" aria-label="All months">
            {visibleMonths.map((mo) => {
              const now = new Date();
              const isCurrent = mo.year === now.getFullYear() && mo.month === now.getMonth();
              const isPast = mo.year < now.getFullYear() || (mo.year === now.getFullYear() && mo.month < now.getMonth());
              const has = monthHasNotes(mo.year, mo.month);
              return (
                <div key={mo.label} className={'cal-month cal-month-page' + (isCurrent ? ' t' : '')} data-past={isPast || undefined}>
                  <button type="button" className={'cal-month-open' + (has ? ' has' : '')} aria-label={`Open ${mo.label} page`} onClick={() => setMonthPage({ year: mo.year, month: mo.month })}>
                    <span className="cal-month-label">{mo.label}</span>
                    <span className="cal-month-note-label">{has ? 'Notes added' : 'Add notes'}</span>
                    <span className="cal-month-alt" style={{ display: 'none' }}>{mo.alt}</span>
                  </button>
                </div>
              );
            })}
          </div>
          ) : allViewMode === 'list' ? (
          <ul className="cal-all-list">
            {visibleMonths.map((mo) => (
              <li key={mo.label} className={mo.year === new Date().getFullYear() && mo.month === new Date().getMonth() ? 't' : ''}>
                <button type="button" onClick={() => setMonthPage({ year: mo.year, month: mo.month })}>{mo.label} {monthHasNotes(mo.year, mo.month) ? '📝 Notes added' : '🗒️ Add notes'}</button>
              </li>
            ))}
          </ul>
          ) : (
          <div className="tw"><table><thead><tr><th>Month</th><th>Notes</th></tr></thead><tbody>{visibleMonths.map((mo) => <tr key={mo.label} className={mo.year === new Date().getFullYear() && mo.month === new Date().getMonth() ? 't' : ''}><td><button type="button" onClick={() => setMonthPage({ year: mo.year, month: mo.month })}>{mo.label}</button></td><td>{monthHasNotes(mo.year, mo.month) ? '📝 Notes added' : '🗒️ Add notes'}</td></tr>)}</tbody></table></div>
          )}
          <div className="cal-years-bar">
            <button type="button" className="btn" onClick={() => setMonthsMore((n) => n + 1)}>Load more months</button>
          </div>
          </>
        ) : null}
        {view === 'weeks' ? (
          <>
            {!birthDob ? (
              <p className="mu">Add your date of birth in Profile to see your weeks.</p>
            ) : (
              <>
                <div className="cal-years-bar">
                  <input type="search" aria-label="Search weeks" placeholder="Search weeks" value={weekSearch} onChange={(e) => setWeekSearch(e.target.value)} style={{ width: 220 }} />
                  <button type="button" className="btn" onClick={() => { const el = document.querySelector('.cal-month-page.t'); if (el && typeof (el as any).scrollIntoView === 'function') (el as any).scrollIntoView({ block: 'center', behavior: 'smooth' }); }}>Now</button>
                  <button type="button" className="btn" onClick={() => setWeeksPrev((n) => n + 1)}>Load previous weeks</button>
                  <span className="vtog" role="group" aria-label="All weeks view" style={{ marginLeft: 'auto' }}>
                    {(['grid', 'list', 'table'] as const).map((v) => <button key={v} type="button" className={allViewMode === v ? 'on' : ''} onClick={() => setAllViewMode(v)}>{v === 'grid' ? 'Grid' : v === 'list' ? 'List' : 'Table'}</button>)}
                  </span>
                </div>
                {allViewMode === 'grid' ? (
                <div className="yr cal-months" aria-label="All weeks">
                  {visibleWeeks.map((wk) => {
                    const isCurrent = wk.start <= today() && today() <= wk.end;
                    const isPast = wk.end < today();
                    return (
                      <div key={wk.no} className={'cal-month cal-month-page' + (isCurrent ? ' t' : '')} data-past={isPast || undefined}>
                        <button type="button" className="cal-month-open" aria-label={`Open week ${wk.no}`} onClick={() => { setSel(wk.start); setView('week'); }}>
                          <span className="cal-month-label">Week #{wk.no}</span>
                          <span className="cal-month-note-label">{fmtDate(wk.start)} – {fmtDate(wk.end)}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
                ) : allViewMode === 'list' ? (
                <ul className="cal-all-list">
                  {visibleWeeks.map((wk) => (
                    <li key={wk.no} className={wk.start <= today() && today() <= wk.end ? 't' : ''}>
                      <button type="button" onClick={() => { setSel(wk.start); setView('week'); }}>Week #{wk.no} · {fmtDate(wk.start)} – {fmtDate(wk.end)}</button>
                    </li>
                  ))}
                </ul>
                ) : (
                <div className="tw"><table><thead><tr><th>Week</th><th>Dates</th></tr></thead><tbody>{visibleWeeks.map((wk) => <tr key={wk.no} className={wk.start <= today() && today() <= wk.end ? 't' : ''}><td><button type="button" onClick={() => { setSel(wk.start); setView('week'); }}>Week #{wk.no}</button></td><td>{fmtDate(wk.start)} – {fmtDate(wk.end)}</td></tr>)}</tbody></table></div>
                )}
                <div className="cal-years-bar">
                  <button type="button" className="btn" onClick={() => setWeeksMore((n) => n + 1)}>Load more weeks</button>
                </div>
              </>
            )}
          </>
        ) : null}
        {!contentOnly && (
          <div className="clegend">
            {Object.entries(KINDS).map(([k, [l, c]]) => <span key={k}><i style={{ background: c }} />{l}</span>)}
          </div>
        )}
      </div>
      {view === 'month' ? <div className="row" style={{ margin: '0 0 8px', alignItems: 'center', gap: 8 }}><span>🎨 {MONTH_NAMES[m]} {y} theme</span><input type="text" value={monthTheme} onChange={(e) => setMonthTheme(e.target.value)} onBlur={(e) => saveMonthTheme(e.target.value)} placeholder="e.g. Fitness" style={{ width: 200 }} /></div> : null}
      <Card title={<>{fmtDate(sel)}{showHijri ? <span className="mu" style={{ fontWeight: 400, marginLeft: 8, fontSize: 13 }}>☪ {hijri(sel)}</span> : null}</>}>{selItems.length ? selItems.map((x, i) => <div key={i} style={{ margin: '3px 0' }}>{x.k === 'wp' ? <button type="button" className="lk cal-go" title="Open the workout plan" onClick={() => nav('health', 'x')}><Chip x={x} /></button> : <Chip x={x} onOpen={setOpenEv} />}</div>) : <span className="mu">Nothing on this day.</span>}</Card>
      <Crud
        k="ev"
        defaults={contentOnly ? { date: sel, share: 'Work', content: '1', ...(contentOwner ? { biz: [contentOwner] } : {}) } : { date: sel }}
        key={sel}
        filter={contentOnly ? matchesContent : undefined}
        formHide={contentOnly ? ['content', 'kind', 'rec'] : undefined}
        hideCols={contentOnly ? ['content', 'kind', 'rec'] : undefined}
        addLabel={contentOnly ? 'Add content' : undefined}
        empty={contentOnly ? 'No content scheduled yet.' : undefined}
        confirmDelete={contentOnly ? 'content item' : 'event'}
        editable
        noAdd
        onOpen={(r) => setOpenEv({ id: r.id, date: r.date })}
        controller={(api) => (evApi.current = api)}
      />
      {openEv != null ? <EventPage id={openEv.id} occurrence={openEv.date} onClose={() => setOpenEv(null)} onEdit={() => { const r = list('ev').find((x: any) => String(x.id) === String(openEv.id)); if (r) evApi.current?.edit(r); }} /> : null}
    </>
  );
}

/* ---------- Schedule ---------- */

/** Which schedule is in use: the ideal one when "Ideal schedule on?" is ticked (Ideal Schedule page), else the current one. */
// 🗓️ one schedule now (the old Current schedule is retired): reminders and Now / Next follow it, with today's own times
// ⚙️ Schedule › Settings › Which schedule is on: 🦉 night owl, else ✨ early morning
export const activeSched = (prof?: any): 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht' => (prof?.schedOn === 'owl' ? 'scho' : prof?.schedOn === 'assist' ? 'scha' : prof?.schedOn === 'self' ? 'schs' : prof?.schedOn === 'owlself' ? 'schos' : prof?.schedOn === 'shiftself' ? 'schsn' : prof?.schedOn === 'temp' ? 'scht' : 'schi');
/** The ideal schedules include early morning, night owl, assisted, and self-dependent day plans, plus a temporary one. */
export const IDEAL_NAME: Record<'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht', string> = { schi: '✨ Ideal schedule (early morning)', scho: '🦉 Ideal schedule (night owl)', scha: '✨ Ideal schedule (early morning) (assisted)', schs: '✨ Ideal schedule (early morning) (self-dependent)', schos: '🦉 Ideal schedule (night owl) (self-dependent)', schsn: '🌙 Ideal schedule (night shift) (self-dependent)', scht: '⏱️ Temporary schedule' };
// The two base ideal schedules stay in stored data (Today/Tomorrow, comparisons and other variants use them),
// but their tabs and selectors are hidden.
export const HIDDEN_SCHED_TABS = new Set(['ideal', 'owl']);
const HIDDEN_SCHED_ON = new Set(['early', 'owl']);
const IDEAL_SHORT: Record<'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht', string> = { schi: 'early morning', scho: 'night owl', scha: 'early morning, assisted', schs: 'early morning, self-dependent', schos: 'night owl, self-dependent', schsn: 'night shift, self-dependent', scht: 'temporary' };
/**
 * 🔔 Which reminders are on (Settings › Reminders): each of the two schedules, habits, and to-dos & goals. Until a schedule's
 * switch is set, only the schedule in use reminds (the ideal one when "Ideal schedule on?" is ticked, else the current one).
 */
export type RemKind = 'sch' | 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht' | 'hab' | 'todo';
// (the 🗓️ schedule switch, remSchi, is for whichever ideal schedule is on)
export const REM_KEYS: Record<RemKind, string> = { sch: 'remSch', schi: 'remSchi', scho: 'remSchi', scha: 'remSchi', schs: 'remSchi', schos: 'remSchi', schsn: 'remSchi', scht: 'remSchi', hab: 'remHab', todo: 'remTodo' };
export const remOn = (prof: any, k: RemKind) => {
  const v = prof?.[REM_KEYS[k]];
  if (k === 'sch') return false; // the retired Current schedule never rings
  if (v === 'off') return false;
  // only the schedule that's on (⚙️ Schedule › Settings) reminds
  if (k === 'schi' || k === 'scho' || k === 'scha' || k === 'schs' || k === 'schos' || k === 'schsn' || k === 'scht') return activeSched(prof) === k;
  return true;
};

const scheduleSide = (row: any) => bizIds(row).length && row.share !== 'Both' ? 'Work' : row.share || 'Personal';

export function scheduleReminderOn(prof: any, row: any, customWork = false) {
  if (!remOn(prof, activeSched(prof))) return false;
  if (customWork) return prof?.remScheduleWork !== 'off';
  const side = scheduleSide(row);
  return (side !== 'Work' && prof?.remSchedulePersonal !== 'off')
    || (side !== 'Personal' && prof?.remScheduleWork !== 'off');
}

export function scheduleReminderRows(list: (k: string) => any[], prof: any, day: string) {
  const ideal = activeSched(prof);
  const activeWork = prof?.activeWorkSchedules ?? {};
  const workIds = new Set(list('workSchedule')
    .filter((schedule) => String(activeWork[schedule.owner] ?? '') === String(schedule.id))
    .map((schedule) => String(schedule.id)));
  return ([ideal, 'workScheduleActivity'] as const).flatMap((k) => list(k)
    .filter((row) => scheduleReminderOn(prof, row, k === 'workScheduleActivity') && !skippedOn(row, day))
    .filter((row) => k !== 'workScheduleActivity' || workIds.has(String(row.scheduleId)))
    .map((row) => onDay(row, day))
    .filter((row) => row.from && row.title && occursOn(row, day))
    .map((row) => ({ k, row })));
}

export function scheduleItems(list: (k: string) => any[], prof?: any) {
  const t = today();
  // `k`: which list it's from, so its reminder is judged by that list's own switch
  const it: { t: string; e?: string; i: string; n: string; c?: string; k: string; scheduleReminder?: boolean }[] = [];
  const sk = activeSched(prof);
  list(sk).filter((x) => !skippedOn(x, t)).map((x) => onDay(x, t)).forEach((x) => {
    if (occursOn(x, t)) it.push({ t: x.from || '', e: x.to || '', i: x.isHab ? '🎯' : '🗓️', n: x.title, c: x.cat, k: sk, scheduleReminder: scheduleReminderOn(prof, x) });
  });
  list('ev').filter((e) => eventOccursOn(e, t)).forEach((e) => it.push({ t: e.time || '', i: e.kind === 'Festival' ? '🎊' : '📅', n: e.title, c: e.kind === 'Festival' ? 'Festival' : 'Event', k: 'ev' }));
  list('mt').filter((m) => m.date === t).forEach((m) => it.push({ t: m.time || '', i: '💼', n: m.title, c: 'Meeting', k: 'mt' }));
  list('todo').filter((x) => todoOpen(x) && x.due === t).forEach((x) => it.push({ t: x.dueT || '', i: '✅', n: x.text, c: 'Todo', k: 'todo' }));
  return it.sort((a, b) => (a.t || '99:99').localeCompare(b.t || '99:99'));
}

/** Fixed strip at the top of every page: what's on right now and what's up next today (from scheduleItems). */
export function NowNext({ onOpen, right }: { onOpen: () => void; right?: ReactNode }) {
  const { S, list } = useStore();
  const [, tick] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const i = setInterval(() => tick((n) => n + 1), 30000);
    // on phones it sits just under the sticky top bar
    const place = () => { if (ref.current) ref.current.style.top = `${(document.querySelector('.mbar') as HTMLElement | null)?.offsetHeight || 0}px`; };
    place();
    window.addEventListener('resize', place);
    return () => { clearInterval(i); window.removeEventListener('resize', place); };
  }, []);
  const t = new Date().toTimeString().slice(0, 5);
  const items = scheduleItems(list, S.prof);
  // an end before the start runs past midnight (sleep 23:00 – 07:00)
  const now = items.filter((x) => x.t && x.e && (x.e > x.t ? x.t <= t && t < x.e : t >= x.t || t < x.e));
  const next = items.find((x) => x.t && x.t > t);
  const span = (x: { t: string; e?: string }) => fmtTime(x.t) + (x.e ? ` – ${fmtTime(x.e)}` : '');
  const active = activeSched(S.prof);
  const scheduleName = active === 'scho' ? tr('Night owl schedule') : active === 'scha' ? tr('Assisted schedule') : active === 'schs' ? tr('Self-dependent schedule') : active === 'schos' ? tr('Night owl self-dependent schedule') : active === 'schsn' ? tr('Night shift self-dependent schedule') : active === 'scht' ? tr('Temporary schedule') : tr('Today’s schedule');
  // 🔔 up next rings a reminder: reminders are on for this schedule, and its time isn't in do-not-disturb hours
  // why it won't ring ('' when it will), in a few words: each kind by its own switch in Settings › Reminders
  const whyNot = (x: { t: string; k: string; scheduleReminder?: boolean }) => {
    const p = S.prof || {}, lead = p.remLead === undefined || p.remLead === '' || Number.isNaN(+p.remLead) ? 2 : +p.remLead;
    if (p.reminders === 'off') return tr('reminders off');
    if (x.k === 'mt') return tr('meetings don’t ring');
    if (x.k === 'todo' && !remOn(p, 'todo')) return tr('to-do reminders off');
    if (x.scheduleReminder === false) return tr('schedule reminders off');
    const [h, m] = x.t.split(':').map(Number), at = new Date(); at.setHours(h, m - lead, 0, 0);
    if (remindersQuiet(p, S[RUN_KEY])) return tr('do not disturb');
    return '';
  };
  const rings = (x: { t: string; k: string; scheduleReminder?: boolean }) => !whyNot(x);
  // 🔔 after Up next: whether its reminder will ring, with 🗣️ the voice too (Settings › Reminders › Speak), or 🔕 not
  const bell = (x: { t: string; k: string; scheduleReminder?: boolean }) => {
    const speaks = (S.prof || {}).remSpeak !== 'off';
    const why = whyNot(x);
    return !why
      ? <span className="nn-bell" title={speaks ? 'Its reminder will ring: beep and voice' : 'Its reminder will ring: beep only (voice is off in Settings › Reminders)'} aria-label={speaks ? 'Reminder: beep and voice' : 'Reminder: beep only'}>🔔{speaks ? '🗣️' : ''} </span>
      : <span className="nn-bell off" title={`No reminder will ring for it: ${why} (Settings › Reminders)`} aria-label={`No reminder: ${why}`}>🔕 <small className="nn-why">{why}</small> </span>;
  };
  return (
    // the top strip: Now / Up next (opens the schedule), and on the right whatever the app puts there (the timer, the time)
    <div ref={ref} className="nownext-bar">
    <button className="nownext" onClick={onOpen} title={`Open ${scheduleName}`}>
      <span><b>🗓️ {scheduleName}:</b></span>
      <span><b>▶ {tr('Now')}:</b> {now.length ? now.map((x) => `${x.i} ${x.n} (${span(x)})`).join(', ') : <span className="mu">{tr('Nothing scheduled')}</span>}</span>
      <span><b>⏭ {tr('Up next')}:</b> {next ? <>{bell(next)}{`${next.i} ${next.n} · ${span(next)}`}</> : <span className="mu">{tr('Nothing more today')}</span>}</span>
      <span aria-hidden="true">→</span>
    </button>
    {right ? <div className="nownext-right">{right}</div> : null}
    </div>
  );
}

/** Minutes from start to end time; an end before the start runs past midnight, e.g. sleep 23:00 – 07:00. */
const spanMins = (from?: string, to?: string) => {
  if (!from || !to) return 0;
  const [h1, m1] = from.split(':').map(Number), [h2, m2] = to.split(':').map(Number);
  const mins = h2 * 60 + m2 - (h1 * 60 + m1);
  return mins < 0 ? mins + 1440 : mins;
};
// the Duration column on both schedule lists
/** A task's name, life area and time left in List view, with its summary beneath. */
function TodoLine({ r }: { r: any }) {
  const { list } = useStore();
  const left = todoLeft(r);
  return (
    <>
      {/* (its sentence, Do … on or before … in … by … to …, is under it: TodoSentence) */}
      <b>{r.text || 'Untitled task'}</b>
      {r.cat ? <span className="tag todo-cat" style={{ fontWeight: 400 }} title="Category"> {todoCatLabel(list, r)}</span> : null}
      {left ? <span className="mu" style={{ fontWeight: 400, fontSize: 12, color: left.endsWith('overdue') ? 'var(--rd)' : undefined }}> · ⌛ {left}</span> : null}
    </>
  );
}
const todoLine = (r: any) => <TodoLine r={r} />;

/** ▶ starts the Time Tracker on a schedule activity, linked to it (to its habit, when it's also one), or ⏺ while it's running. */
function SchPlay({ r }: { r: any }) {
  const { S, list, add, setKey } = useStore();
  const { k } = useContext(ListCtx);
  const schedule = SCHED_KEYS.find((key) => key === k) ?? 'sch';
  const run = S[RUN_KEY];
  const hab = list('hab').find((h: any) => h.sch != null && !h.arch && String(h.sch) === String(r.id));
  const task = String(r.title || '').trim() || 'Untitled', cat = r.cat || 'Other';
  const link = schLink(schedule, r);
  const on = (hab && run?.todoId === habLink(hab)) || scheduleMainTimerMatches(run, schedule, r);
  if (on) return <span className="mu" style={{ fontSize: 12 }} title="The timer is running on this activity">⏺ Running</span>;
  const start = () => { if (hab) startTimerForHabit(hab, run, add, setKey); else startTimerFor(task, cat, link, run, add, setKey, schPlanMins(r)); };
  return <button type="button" className="ttplay sch-play" title={`Start the timer on “${task}”`} aria-label={`Start the timer on ${task}`} onClick={(e) => { e.stopPropagation(); start(); }}>▶</button>;
}

function ScheduleActivitySentence({ row, list }: { row: any; list: (key: string) => any[] }) {
  const using = linkedItems(C.sch.f.find((field) => field.n === 'uses')!, row.uses, list).map((item) => item.name);
  const minutes = spanMins(row.from, row.to) || (+row.minDur > 0 ? +row.minDur : 0);
  return <ScheduleSentence name={<><ActivityColorDot value={row.activityColor} />{row.title || 'Untitled'}</>} from={row.from} to={row.to}
    {...scheduleSentencePlaces(list, row.plc, row.room)} minutes={minutes} using={using} why={String(row.why || '')}
    assignedTo={delegName(list, row.deleg)} />;
}

/** The activity sentence and timer action in the List view. */
export function SchLine({ r }: { r: any }) {
  const { list } = useStore();
  return <><ScheduleActivitySentence row={r} list={list} />{' '}<SchPlay r={r} /></>;
}
const schLine = (r: any) => <SchLine r={r} />;

const DURATION_COL = [{
  l: 'Duration', ic: '⏱️', after: 'to', cell: (x: any) => fmtSpan(spanMins(x.from, x.to)) || null,
  // the heading shows the total of the activities listed (filters and tabs included)
  total: (rows: any[]) => { const m = rows.reduce((a, x) => a + spanMins(x.from, x.to), 0); return m ? `Total ${fmtSpan(m)}` : null; },
}, { l: 'Timer', ic: '▶️', after: 'title', cell: (x: any) => <SchPlay r={x} /> }];

/** Hours a week an activity takes: its length × how often it repeats. */
const weeklyHours = (x: any) => (spanMins(x.from, x.to) / 60) * perWeek(x);
const fmtH = (h: number) => (Math.round(h * 10) / 10).toLocaleString('en-IN') + ' h';

function ScheduleActivityHours({ rows, hoursOf, mode }: {
  rows: { title?: string; activityColor?: string }[];
  hoursOf: (row: any) => number;
  mode: 'pie' | 'bar';
}) {
  const hours = new Map<string, { label: string; value: number; color: string }>();
  for (const row of rows) {
    const value = hoursOf(row);
    if (value <= 0) continue;
    const label = row.title?.trim() || 'Untitled';
    const key = actNorm(label);
    const activity = hours.get(key) || { label, value: 0, color: '' };
    activity.value += value;
    activity.color ||= validActivityColor(row.activityColor);
    hours.set(key, activity);
  }
  const entries = [...hours.values()];
  return <Pie title="🗓️ Hours by activity" mode={mode} fmt={fmtH} showAllSlices
    data={Object.fromEntries(entries.map(({ label, value }) => [label, value]))}
    colors={Object.fromEntries(entries.map(({ label, color }) => [label, color]))} />;
}

/**
 * Where a schedule's time goes in an average 24-hour day: hours per category (weekly hours ÷ 7), and what's left
 * unscheduled, as a pie or bars.
 */
function ScheduleByCategory({ k, title }: { k: string; title: string }) {
  const list = useScopedList();
  const [mode, setMode] = useChartMode('sched-cat-' + k);
  const by: Record<string, number> = {};
  const activeRows = list(k).filter((row: any) => !row.arch && !row.off);
  list(k).forEach((x: any) => { const h = weeklyHours(x) / 7, c = prodLabel(list(PROD_CATS_KEY), x.cat || 'Other'); if (h) by[c] = (by[c] || 0) + h; });
  const delegation: Record<string, number> = {};
  const subDelegation: Record<string, number> = {};
  list(k).filter((r: any) => !r.arch).forEach((r: any) => {
    const label = delegationLabel(!!r.delegatable);
    delegation[label] = (delegation[label] || 0) + 1;
    checkItems(r.sub).forEach((x) => { const label = delegationLabel(!!x.delegatable); subDelegation[label] = (subDelegation[label] || 0) + 1; });
  });
  const planned = Object.values(by).reduce((a, v) => a + v, 0);
  Object.keys(by).forEach((c) => (by[c] = Math.round(by[c] * 10) / 10));
  if (planned > 0 && planned < 24) by['⬜ Unscheduled'] = Math.round((24 - planned) * 10) / 10;
  return (
    <>
      <div className="an-bar">
        <span className="mu" style={{ fontSize: 13 }}>Show charts as</span>
        <ChartModeToggle mode={mode} setMode={setMode} />
      </div>
      <div className="pie-grid">
        <Pie mode={mode} title={title} data={by} fmt={fmtH} />
        <ScheduleActivityHours mode={mode} rows={activeRows} hoursOf={(row) => weeklyHours(row) / 7} />
        <Pie mode={mode} title="🤝 Delegatable vs non-delegatable — activities" data={delegation} />
        <Pie mode={mode} title="🤝 Delegatable vs non-delegatable — sub-activities" data={subDelegation} />
      </div>
      {planned > 24 ? <p className="mu" style={{ fontSize: 12, color: 'var(--am)' }}>⚠️ Activities add up to {fmtH(planned)} a day — more than 24 hours, so some overlap.</p> : null}
    </>
  );
}

/**
 * 📊 Schedule › Analytics for one tab: an ideal day (each activity's hours a day, averaged over the week), or a day's
 * schedule (📅 Today's / 🌅 Tomorrow's: what's on that day, at that day's own times). Hours by category and by time of day,
 * how much is planned and free, delegatable activities, and (ideal, today) how much is done.
 */
function SchedAnalytics({ k, date, label, mine = () => true }: { k: 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht'; date?: string; label: string; mine?: (r: any) => boolean }) {
  const list = useScopedList();
  const { S } = useStore();
  const [mode, setMode] = useChartMode('sched-an-' + k);
  const all = list(k).filter((r: any) => !r.off && mine(r));
  const rows = date ? all.filter((r: any) => occursOn(r, date) && !skippedOn(r, date)).map((r: any) => onDay(r, date)) : all;
  const hoursOf = (x: any) => (date ? spanMins(x.from, x.to) / 60 : weeklyHours(x) / 7);
  const cats: Record<string, number> = {}, tod: Record<string, number> = {}, deleg: Record<string, number> = {};
  rows.forEach((x: any) => {
    const h = hoursOf(x);
    if (h) { const c = prodLabel(list(PROD_CATS_KEY), x.cat || 'Other'); cats[c] = (cats[c] || 0) + h; const t = timeOfDay(x.from, S.prof?.dayHorizon) || 'No time'; tod[t] = (tod[t] || 0) + h; }
    const d = delegationLabel(!!x.delegatable); deleg[d] = (deleg[d] || 0) + 1;
  });
  const planned = Object.values(cats).reduce((a, v) => a + v, 0);
  const round = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([a, v]) => [a, Math.round(v * 10) / 10]));
  const catPie = round(cats);
  if (planned > 0 && planned < 24) catPie['⬜ Unscheduled'] = Math.round((24 - planned) * 10) / 10;
  const subs = rows.reduce((a: number, x: any) => a + checkItems(x.sub).length, 0);
  const moved = date ? all.filter((r: any) => occursOn(r, date) && changedOn(r, date)).length : 0;
  const removed = date ? all.filter((r: any) => occursOn(r, date) && skippedOn(r, date)).length : 0;
  const longest = rows.reduce((a: any, x: any) => (!a || hoursOf(x) > hoursOf(a) ? x : a), null);
  // 👆 a slice clicked: its activities, listed under the charts
  const [picked, setPicked] = useState<{ by: 'cat' | 'tod' | 'deleg'; v: string } | null>(null);
  const keyOf = (by: 'cat' | 'tod' | 'deleg', x: any) => (by === 'cat' ? prodLabel(list(PROD_CATS_KEY), x.cat || 'Other') : by === 'tod' ? timeOfDay(x.from, S.prof?.dayHorizon) || 'No time' : delegationLabel(!!x.delegatable));
  const inSlice = picked ? rows.filter((x: any) => keyOf(picked.by, x) === picked.v).sort((a: any, b: any) => String(a.from || '99').localeCompare(String(b.from || '99'))) : [];
  const BY_L = { cat: '🧩 Category', tod: '🌗 Time of day', deleg: '🤝 Delegatable' };
  if (!rows.length) return <Empty>{date ? `Nothing in ${label} yet.` : `No activities in ${label} yet: add some to see its analytics.`}</Empty>;
  return (
    <>
      <Stats>
        <Stat l="🗓️ Activities" v={rows.length} s={subs ? `${subs} sub-activit${subs === 1 ? 'y' : 'ies'}` : ''} />
        <Stat l={date ? '⏱️ Planned that day' : '⏱️ Planned a day (average)'} v={fmtH(planned)} s={planned > 24 ? '⚠️ more than 24 h: some overlap' : `${fmtH(Math.max(0, 24 - planned))} free`} c={planned > 24 ? 'var(--am)' : undefined} />
        <Stat l="🏆 Longest" v={longest ? fmtH(hoursOf(longest)) : '—'} s={longest?.title || ''} />
        <Stat l="🤝 Delegatable" v={rows.filter((x: any) => x.delegatable).length} s={`of ${rows.length}`} />
        {date ? <Stat l="✏️ Changed for that day" v={moved + removed} s={`${moved} moved · ${removed} removed`} /> : null}
      </Stats>
      <div className="an-bar">
        <span className="mu" style={{ fontSize: 13 }}>Show charts as</span>
        <ChartModeToggle mode={mode} setMode={setMode} />
      </div>
      <div className="pie-grid">
        <Pie mode={mode} title={`🧩 Hours by category${date ? '' : ' (a day)'}`} data={catPie} fmt={fmtH} onPick={(v) => setPicked({ by: 'cat', v })} />
        <ScheduleActivityHours mode={mode} rows={rows.filter((row: any) => !row.arch)} hoursOf={hoursOf} />
        <Pie mode={mode} title="🌗 Hours by time of day" data={round(tod)} fmt={fmtH} onPick={(v) => setPicked({ by: 'tod', v })} />
        <Pie mode={mode} title="🤝 Delegatable vs non-delegatable — activities" data={deleg} onPick={(v) => setPicked({ by: 'deleg', v })} />
      </div>
      {picked ? (
        <Card title={`${BY_L[picked.by]}: ${picked.v}`}>
          <div className="lbar" style={{ justifyContent: 'space-between', margin: '0 0 6px' }}>
            <span className="mu" style={{ fontSize: 13 }}>{inSlice.length ? `${inSlice.length} activit${inSlice.length === 1 ? 'y' : 'ies'} · ${fmtH(inSlice.reduce((a: number, x: any) => a + hoursOf(x), 0))}${date ? '' : ' a day'}` : ''}</span>
            <button type="button" className="fclear" onClick={() => setPicked(null)}>✕ Close</button>
          </div>
          {inSlice.length ? (
            <ul className="sched-slice">{inSlice.map((x: any) => (
              <li key={x.id}>{x.photo ? <AttImg att={x.photo} alt="" className="logo" /> : null}<b><ActivityColorDot value={x.activityColor} />{x.title || '—'}</b>
                <span className="mu">{x.from ? ` · ${fmtTime(x.from)}${x.to ? ` – ${fmtTime(x.to)}` : ''}` : ''}{hoursOf(x) ? ` · ${fmtH(hoursOf(x))}` : ''}{date || perWeek(x) >= 7 ? '' : ` · ${fmtH(spanMins(x.from, x.to) / 60)} on its days`}</span></li>
            ))}</ul>
          ) : <p className="mu" style={{ margin: 0 }}>{picked.v === '⬜ Unscheduled' ? 'Time with no activity planned.' : 'No activities here.'}</p>}
        </Card>
      ) : null}
    </>
  );
}

/** 🗺️ Schedule › Overview: a card for each schedule tab (like Lists › Overview); a card opens its tab */
function SchedOverview({ mine = () => true, open }: { mine?: (r: any) => boolean; open: (w: any) => void }) {
  const { S, list } = useStore();
  const on = activeSched(S.prof);
  const ideal = (k: 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht') => list(k).filter((r: any) => !r.off && mine(r));
  const perDay = (rs: any[]) => fmtH(rs.reduce((a: number, x: any) => a + weeklyHours(x) / 7, 0));
  const day = (d: string) => list(on).filter((r: any) => !r.off && mine(r) && occursOn(r, d) && !skippedOn(r, d)).map((r: any) => onDay(r, d));
  const t = today(), tm = (() => { const d = new Date(); d.setDate(d.getDate() + 1); return ld(d); })();
  const todays = day(t), tomorrows = day(tm);
  const hrs = (rs: any[]) => fmtH(rs.reduce((a: number, x: any) => a + spanMins(x.from, x.to) / 60, 0));
  const key = (r: any) => String(r.title || '').trim().toLowerCase();
  const allNames = new Set((['schi', 'scho', 'scha', 'schs', 'schos', 'schsn', 'scht'] as const).flatMap((k) => ideal(k).map(key)).filter(Boolean));
  const done = todays.filter((r: any) => r.done).length;
  const idealCard = (tab: 'ideal' | 'owl' | 'assist' | 'self' | 'owlself' | 'shiftself' | 'temp', k: keyof typeof IDEAL_NAME, icon: string) => (
    <HomeCard bare={noInfo} onOpen={() => open(tab)} icon={icon} title={IDEAL_NAME[k].replace(/^\S+\s/, '')} rows={[['Activities', ideal(k).length], ['Planned a day', perDay(ideal(k))], ['On', on === k ? '✓ Today follows it' : '—']]} />
  );
  // ℹ️ info on / off: each card's numbers, or just its title (remembered in this browser), as in Lists › Overview
  const [noInfo, setNoInfoState] = useState(false);
  useEffect(() => { try { setNoInfoState(localStorage.getItem('lifemgr-noinfo-schedov') === '1'); } catch {} }, []);
  const setNoInfo = (v: boolean) => { setNoInfoState(v); try { localStorage.setItem('lifemgr-noinfo-schedov', v ? '1' : '0'); } catch {} };
  return (
    <>
    <div className="lbar" style={{ justifyContent: 'flex-end', margin: '0 0 8px' }}>
      <button type="button" className={'fclear info-tog' + (noInfo ? '' : ' set')} aria-pressed={!noInfo} onClick={() => setNoInfo(!noInfo)}>{noInfo ? 'ℹ️ Info off' : 'ℹ️ Info on'}</button>
    </div>
    <div className="schedule-overview">
      <div className="hg">
        <HomeCard bare={noInfo} onOpen={() => open('today')} icon="📅" title="Today’s schedule" rows={[['Activities', todays.length], ['Planned', hrs(todays)], ['Done', `${done} of ${todays.length}`]]} />
        <HomeCard bare={noInfo} onOpen={() => open('tomorrow')} icon="🌅" title="Tomorrow’s schedule" rows={[['Activities', tomorrows.length], ['Planned', hrs(tomorrows)]]} />
      </div>
      <hr />
      <div className="hg">
        <HomeCard bare={noInfo} onOpen={() => open('both')} icon="✨" title="Ideal schedule (all)" rows={[['Activities (once each)', allNames.size], ['Ideal days', 7]]} />
      </div>
      <hr />
      <section aria-labelledby="schedule-assisted">
        <h2 id="schedule-assisted">Assisted</h2>
        <div className="hg">{idealCard('assist', 'scha', '🤝')}</div>
      </section>
      <hr />
      <section aria-labelledby="schedule-self-dependent">
        <h2 id="schedule-self-dependent">Self-dependent</h2>
        <div className="hg">
          {idealCard('self', 'schs', '💪')}
          {idealCard('owlself', 'schos', '🌙')}
          {idealCard('shiftself', 'schsn', '🌙')}
        </div>
      </section>
      <hr />
      <section aria-labelledby="schedule-temporary">
        <h2 id="schedule-temporary">Temporary</h2>
        <div className="hg">{idealCard('temp', 'scht', '⏱️')}</div>
      </section>
      <hr />
      <div className="hg">
        <HomeCard bare={noInfo} onOpen={() => open('set')} icon="⚙️" title="Settings" rows={[['Schedule that’s on', HIDDEN_SCHED_ON.has(S.prof?.schedOn ?? 'early') ? '—' : IDEAL_NAME[on].replace(/^\S+\s/, '')]]} />
      </div>
    </div>
    </>
  );
}

/** 📊 ✨ Ideal schedule (all): the ideal days side by side, hours a day in each category */
function IdealsCompare({ mine = () => true }: { mine?: (r: any) => boolean }) {
  const list = useScopedList();
  const KS: ['schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht', string][] = [['schi', '🌅 Early morning'], ['scho', '🦉 Night owl'], ['scha', '✨ Assisted'], ['schs', '💪 Self-dependent'], ['schos', '🦉 Night owl (self-dependent)'], ['schsn', '🌙 Night shift (self-dependent)'], ['scht', '⏱️ Temporary']];
  const by = Object.fromEntries(KS.map(([k]) => {
    const g: Record<string, number> = {};
    list(k).filter((r: any) => !r.off && mine(r)).forEach((x: any) => { const c = prodLabel(list(PROD_CATS_KEY), x.cat || 'Other'); g[c] = (g[c] || 0) + weeklyHours(x) / 7; });
    return [k, g];
  })) as Record<string, Record<string, number>>;
  const total = (k: string) => Object.values(by[k]).reduce((a, b) => a + b, 0);
  const cats = [...new Set(KS.flatMap(([k]) => Object.keys(by[k])))].sort((a, b) => (by.schi[b] || 0) - (by.schi[a] || 0) || a.localeCompare(b));
  if (!cats.length) return <Empty>Add activities to your ideal schedules to compare them.</Empty>;
  return (
    <>
      <Stats>{KS.map(([k, l]) => <Stat key={k} l={l} v={fmtH(total(k))} s={`${list(k).filter((r: any) => !r.off && mine(r)).length} activities · a day`} />)}</Stats>
      <Card title="🧩 Hours a day by category, in each ideal schedule">
        <div className="tw"><table>
          <thead><tr><th>Category</th>{KS.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
          <tbody>{cats.map((c) => <tr key={c}><td>{c}</td>{KS.map(([k]) => <td key={k} className={by[k][c] ? '' : 'mu'}>{by[k][c] ? fmtH(by[k][c]) : '—'}</td>)}</tr>)}</tbody>
          <tfoot><tr><th>Total</th>{KS.map(([k]) => <th key={k}>{fmtH(total(k))}</th>)}</tr></tfoot>
        </table></div>
      </Card>
    </>
  );
}

/** ✅ How much of a schedule is done, main and sub-activities, overall and by category. */
function ScheduleCompletion({ k }: { k: 'sch' | 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht' }) {
  const list = useScopedList();
  const t = today();
  const tracked = new Set<string>(list('tt').filter((x: any) => x.date === t && String(x.todoId || '').startsWith(`${k}:`)).map((x: any) => String(x.todoId).slice(k.length + 1)));
  const c = schCompletion(list(k), tracked, (r) => prodLabel(list(PROD_CATS_KEY), r.cat || 'Other'));
  if (!c.main.total) return null;
  const cell = (r: Rate) => (r.total ? `${pct(r)}% (${r.done} of ${r.total})` : '—');
  return (
    <>
      <Stats>
        <Stat l="✅ Main activities done" v={`${pct(c.main)}%`} s={`${c.main.done} of ${c.main.total}`} />
        <Stat l="✕ Missed" v={c.missed} s="marked by hand" c={c.missed ? 'var(--rd)' : undefined} />
        <Stat l="☑️ Sub-activities done" v={c.sub.total ? `${pct(c.sub)}%` : '—'} s={c.sub.total ? `${c.sub.done} of ${c.sub.total}` : 'none added yet'} />
      </Stats>
      <Card title="🧩 Completion by category">
        <div className="tw"><table>
          <thead><tr><th>Category</th><th>Main activities</th><th>Sub-activities</th></tr></thead>
          <tbody>{c.cats.map((x) => <tr key={x.cat}><td>{x.cat}</td><td>{cell(x.main)}</td><td>{cell(x.sub)}</td></tr>)}</tbody>
        </table></div>
        <p className="mu" style={{ margin: '8px 0 0', fontSize: 12 }}>A main activity counts as done when all its sub-activities are ticked or, with none, when it's ticked or its timer ran today. Ticks clear when a new day starts.</p>
      </Card>
    </>
  );
}

/** Weekly hours per category in the ideal schedule vs the current one, and the gap. */
function ScheduleCompare() {
  const list = useScopedList();
  const sum = (k: string) => {
    const g: Record<string, number> = {};
    list(k).forEach((x: any) => { const c = x.cat || 'Other'; g[c] = (g[c] || 0) + weeklyHours(x); });
    return g;
  };
  const ideal = sum('schi'), cur = sum('sch');
  const cats = [...new Set([...Object.keys(ideal), ...Object.keys(cur)])].sort((a, b) => (ideal[b] || 0) - (ideal[a] || 0) || a.localeCompare(b));
  if (!cats.length) return <Empty>Add activities to your current and ideal schedules to compare them.</Empty>;
  const tI = Object.values(ideal).reduce((a, b) => a + b, 0), tC = Object.values(cur).reduce((a, b) => a + b, 0);
  return (
    <>
      <Stats>
        <Stat l="Ideal week" v={fmtH(tI)} s={`${list('schi').length} activities`} />
        <Stat l="Current week" v={fmtH(tC)} s={`${list('sch').length} activities`} />
      </Stats>
      <div className="card tw">
        <table>
          <thead><tr><th>Category</th><th>Ideal / week</th><th>Current / week</th><th>Gap</th></tr></thead>
          <tbody>
            {cats.map((c) => {
              const d = (cur[c] || 0) - (ideal[c] || 0);
              return (
                <tr key={c}>
                  <td>{prodLabel(list(PROD_CATS_KEY), c)}</td>
                  <td>{fmtH(ideal[c] || 0)}</td>
                  <td>{fmtH(cur[c] || 0)}</td>
                  <td className={Math.abs(d) < 0.05 ? 'mu' : ''}>
                    {Math.abs(d) < 0.05 ? '✓ on target' : d > 0 ? `▲ ${fmtH(d)} more than ideal` : `▼ ${fmtH(-d)} less than ideal`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

// photos added to schedule activities and habits are also kept in Photos › Productivity (each picture once)
const PROD_ALBUM = 'Productivity';
const toAlbum = (where: string, from: string) => (r: any, known?: any[]) => photoToAlbum(r.photo, PROD_ALBUM, r.title || r.name || '', [r.title || r.name, where], {}, known, { from, fromId: r.id });
const schToAlbum = toAlbum('Schedule', 'sch'), idealToAlbum = toAlbum('Ideal schedule', 'schi'), habToAlbum = toAlbum('Habit', 'hab');
/** A journal entry's photo is also kept in Photos › Journal, linked to its entry. */
export const JOURNAL_ALBUM = 'Journal';

/**
 * Photos added to schedules, habits and page covers before they were copied to Productivity: copied once, the first
 * time the app opens. Each part is marked done only when every copy worked, so a failure (e.g. offline) tries again.
 */
let backfilling = false;
export function ProductivityAlbumBackfill() {
  const { S, list, setKey } = useStore();
  useEffect(() => {
    if ((S.prodAlbumFilled && S.coverAlbumFilled) || backfilling) return;
    backfilling = true;
    (async () => {
      let known: any[];
      try { known = await photoDB.where('album', PROD_ALBUM); } catch { return; }
      if (!S.prodAlbumFilled) {
        let ok = true;
        for (const [k, copy] of [['sch', schToAlbum], ['schi', idealToAlbum], ['hab', habToAlbum]] as const) {
          for (const r of list(k)) if (r.photo) ok = (await copy(r, known)) && ok;
        }
        if (ok) setKey('prodAlbumFilled', true);
      }
      // page covers you set yourself (uploaded or linked)
      if (!S.coverAlbumFilled) {
        let ok = true;
        for (const [page, cover] of Object.entries(S[COVERS_KEY] || {})) ok = (await coverToAlbum(page, cover, known)) && ok;
        if (ok) setKey('coverAlbumFilled', true);
      }
    })().finally(() => { backfilling = false; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

/** The day views both schedules open on: activities due today, tomorrow, the coming Saturday and Sunday (or all). */
const addDays = (d: string, n: number) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return ld(x); };
function scheduleDays(): [string, string, string][] {
  const t = today(), dow = (new Date(t + 'T12:00').getDay() + 6) % 7; // Mon = 0 … Sun = 6
  const next = (want: number) => addDays(t, (want - dow + 7) % 7);
  return [['yesterday', '⏪ Yesterday', addDays(t, -1)], ['today', '☀️ Today', t], ['tomorrow', '🌅 Tomorrow', addDays(t, 1)], ['sat', '🎉 Saturday', next(5)], ['sun', '🛋️ Sunday', next(6)]];
}
function useScheduleDays(k: string, first = 'today') {
  const { list } = useStore();
  // opened from the sidebar search: All, so the activity shows whatever day it's on
  const [view, setView] = useState(() => (findingIn(k) ? '' : first));
  const days = scheduleDays();
  const day = days.find((d) => d[0] === view);
  const rows = list(k).filter((x: any) => !x.off); // ⏸️ turned off: left out
  const due = (d: string) => rows.filter((x: any) => occursOn(x, d));
  const short = (d: string) => new Date(d + 'T12:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const tabs = (
    <div className="sub" role="tablist" aria-label="Day">
      {/* All first, then the days */}
      <button role="tab" aria-selected={view === ''} className={view === '' ? 'on' : ''} onClick={() => setView('')}>All ({rows.length})</button>
      {days.map(([v, l, d]) => (
        <button key={v} role="tab" aria-selected={view === v} className={view === v ? 'on' : ''} onClick={() => setView(v)} title={fmtDate(d)}>
          {l}{v === 'sat' || v === 'sun' || v === 'yesterday' ? ` · ${short(d)}` : ''} ({due(d).length})
        </button>
      ))}
    </div>
  );
  const date = day ? day[2] : '';
  // adding from Saturday / Sunday starts a weekly activity on that day; from the other views, a daily one
  const defaults: Record<string, any> = view === 'sat' || view === 'sun' ? { rec: 'Weekly', days: [DAYS[view === 'sat' ? 5 : 6]] } : { rec: 'Daily' };
  return {
    view, tabs, date, defaults,
    label: day ? `${day[1].replace(/^\S+ /, '')}${view === 'sat' || view === 'sun' ? ` (${short(date)})` : ''}` : '',
    filter: date ? (r: any) => occursOn(r, date) : undefined,
    // a day view lists what's on that day, so how each activity repeats isn't shown (All still shows it)
    hideCols: date ? ['rec', 'days', 'start'] : undefined,
    rows: date ? due(date) : rows,
  };
}

/**
 * 🔁 Same steps as: an activity following another takes its Sub steps (each keeps its own ticks, matched by the step's
 * text), and when an activity's steps change, every one following it gets them too.
 */
function useSameSteps(k: 'sch' | 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht') {
  const { list, patch } = useStore();
  const copy = (steps: any, r: any) => {
    // each follower keeps its own ✓ and ✕ missed marks
    const own = new Map(checkItems(r.sub).map((x) => [x.t, x]));
    return scheduleStepsFor(r, steps).map(({ d, x: _x, ...y }) => { const o = own.get(y.t); return { ...y, ...(o?.d ? { d: true } : {}), ...(o?.x ? { x: 1 as const } : {}) }; });
  };
  return (r: any) => {
    let steps = r.sub;
    const src = r.stepsOf && String(r.stepsOf) !== String(r.id) ? list(k).find((x: any) => String(x.id) === String(r.stepsOf)) : null;
    if (src) { steps = copy(src.sub, r); patch(k, r.id, { sub: steps }); }
    list(k).filter((x: any) => String(x.stepsOf || '') === String(r.id) && x.id !== r.id).forEach((x: any) => patch(k, x.id, { sub: copy(steps, x) }));
  };
}

/** The ideal schedules (each tab with its own list). */
const IDEAL_KEYS = ['schi', 'scho', 'scha', 'schs', 'schos', 'schsn', 'scht'] as const;
// what a linked activity shares across the schedule tabs (its start and end times are each tab's own)
const SYNCED = ['title', 'cat', 'notes', 'delegatable'] as const;
const stepsKey = (sub: any) => JSON.stringify(checkItems(sub).map(({ d: _d, x: _x, ...y }) => y));

/**
 * 🔗 An activity edited in one schedule tab: the same activity (same name) in every other ideal schedule takes its new
 * name, photo, category, notes, delegatability and sub-activities. Only what changed is passed on; each keeps its own
 * times and ticks.
 */
export function useSyncLinked() {
  const { list, patch } = useStore();
  return async (k: string, before: any, r: any) => {
    const key = actNorm(before?.title);
    if (!key) return;
    const ch: Record<string, any> = {};
    SYNCED.forEach((f) => { if ((before[f] ?? '') !== (r[f] ?? '')) ch[f] = r[f] ?? ''; });
    const photoChanged = (before.photo?.id || before.photo?.url || '') !== (r.photo?.id || r.photo?.url || '');
    const stepsChanged = stepsKey(before.sub) !== stepsKey(r.sub);
    if (!Object.keys(ch).length && !photoChanged && !stepsChanged) return;
    const now = new Date().toISOString();
    for (const o of IDEAL_KEYS) {
      if (o === k) continue;
      for (const x of list(o).filter((x: any) => actNorm(x.title) === key)) {
        const own = new Map(checkItems(x.sub).map((y) => [y.t, y]));
        const sub = stepsChanged ? scheduleStepsFor(x, r.sub).map(({ d: _d, x: _x, ...y }) => { const m = own.get(y.t); return { ...y, ...(m?.d ? { d: true } : {}), ...(m?.x ? { x: 1 as const } : {}) }; }) : undefined;
        const photo = photoChanged ? (r.photo ? await copyAtt(r.photo, `${o}-${x.id}-photo`, x.photo) : null) : undefined;
        patch(o, x.id, { ...ch, ...(sub ? { sub } : {}), ...(photo !== undefined ? { photo } : {}), edited: now });
      }
    }
  };
}

/** ✓ A schedule activity's own tick: its own, apart from its sub-activities (ticking one doesn't tick or clear the others). */
export const schDone = (r: any) => !!r.done;
function useSchTick(k: 'sch' | 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht' | 'workScheduleActivity') {
  const { S, patch, add, setKey } = useStore();
  return {
    get: schDone,
    // the activity alone: its sub-activities keep their own ticks
    set: (r: any, v: boolean) => {
      patch(k, r.id, { done: v, missed: false, edited: new Date().toISOString() });
      if (v && scheduleTimerMatches(S[RUN_KEY], k, r)) stopTimer(S[RUN_KEY], add, setKey);
    },
    missed: (r: any) => !!r.missed,
    setMissed: (r: any, missed: boolean) => patch(k, r.id, { missed, done: false, edited: new Date().toISOString() }),
  };
}

/** A day's ticks kept on the activity (`ticks[date]`) when the new day clears them, so ⏪ Yesterday can show and change them; the last 7 days are kept. */
export type DayTicks = { done?: boolean; missed?: boolean; sub?: { t: string; d?: boolean; x?: 1 }[] };
export const keepTicks = (r: any, day: string, t: DayTicks) => {
  const all = { ...(r.ticks || {}), [day]: t };
  return Object.fromEntries(Object.entries(all).sort(([a], [b]) => b.localeCompare(a)).slice(0, 7));
};
export const ticksOf = (r: any): DayTicks => ({ done: !!r.done, missed: !!r.missed, sub: checkItems(r.sub).map(({ t, d, x }) => ({ t, ...(d ? { d: true } : {}), ...(x ? { x: 1 as const } : {}) })) });

/** Ticks that a new day clears; a one-off activity's stays, as it isn't coming round again. */
export const ticksToClear = (rows: any[]) => rows.filter((r: any) => r.rec !== 'Once' && (r.done || r.missed || checkItems(r.sub).some((x) => x.d || x.x)));

/**
 * Each new day, the Current and Ideal Schedule's activities and sub-activities start unticked (habits and sub-habits already do:
 * their ticks are kept per date). The first run only notes the day, so nothing ticked today is lost.
 */
export function DailyTicksReset() {
  const { S, list, patch, setKey } = useStore();
  const latest = useRef({ S, list, patch, setKey });
  latest.current = { S, list, patch, setKey };
  useEffect(() => {
    const check = () => {
      const c = latest.current, day = today();
      if (c.S.schTickDay === day) return;
      // the day the ticks belong to is kept on each activity before they're cleared
      const was = c.S.schTickDay;
      if (was) (['sch', 'schi', 'scho', 'scha', 'schs', 'schos', 'schsn', 'scht'] as const).forEach((k) => ticksToClear(c.list(k)).forEach((r: any) => c.patch(k, r.id, { ticks: keepTicks(r, was, ticksOf(r)), sub: untick(r.sub), done: false, missed: false })));
      c.setKey('schTickDay', day);
    };
    check();
    const i = setInterval(check, 60000);
    return () => clearInterval(i);
  }, []);
  return null;
}

/** ⏪ A past day of a schedule, in the same list as today: each activity shows the ticks it had that day (kept when the day reset), and ticking changes that day's, not today's. */
function usePastDay(k: 'sch' | 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht', date: string) {
  const { list, patch } = useStore();
  if (!date || date >= today()) return {};
  const view = (r: any) => {
    const t: DayTicks = r.ticks?.[date] || {};
    const was = new Map((t.sub || []).map((x) => [x.t, x]));
    return { ...r, done: !!t.done, missed: !!t.missed, sub: checkItems(r.sub).map(({ d: _d, x: _x, ...y }) => ({ ...y, ...(was.get(y.t)?.d ? { d: true } : {}), ...(was.get(y.t)?.x ? { x: 1 as const } : {}) })) };
  };
  const save = (r: any, changes: Record<string, any>) => {
    const now = list(k).find((x: any) => x.id === r.id) || r;
    patch(k, r.id, { ticks: keepTicks(now, date, ticksOf({ ...view(now), ...changes })) });
  };
  return {
    asOf: { view, save },
    doneTick: {
      get: schDone,
      set: (r: any, v: boolean) => save(r, { done: v, missed: false }),
      missed: (r: any) => !!r.missed,
      setMissed: (r: any, missed: boolean) => save(r, { missed, done: false }),
    },
  };
}

/** ⊟ Collapse all / ⊞ Expand all: every listed activity's sub-activities at once, like the sidebar's sections. */
function FoldAllSubs({ rows }: { rows: any[] }) {
  const folds = useScheduleFolded(true);
  const keys = rows.filter((r: any) => checkItems(r.sub).length).map((r: any) => `sub-${r.id}`);
  if (!keys.length) return null;
  const anyOpen = keys.some((k) => !folds.is(k));
  return anyOpen
    ? <button type="button" className="fclear" onClick={() => folds.all(keys, true)} title="Hide every activity's sub-activities">⊟ {tr('Collapse all')}</button>
    : <button type="button" className="fclear" onClick={() => folds.all(keys, false)} title="Show every activity's sub-activities">⊞ {tr('Expand all')}</button>;
}

/** ↺ Unticks every activity and sub-activity in a schedule; asks once, as there's no undo. */
function ResetSubs({ k }: { k: 'sch' | 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht' }) {
  const { list, patch } = useStore();
  const [asking, setAsking] = useState(false);
  const ticked = list(k).filter((r: any) => r.done || r.missed || checkItems(r.sub).some((x) => x.d || x.x));
  if (!ticked.length) return null;
  if (!asking) return <button type="button" className="fclear" onClick={() => setAsking(true)}>↺ Reset ticks ({ticked.length})</button>;
  return (
    <span role="group" aria-label="Reset ticks">
      <span className="mu" style={{ fontSize: 13 }}>Untick {ticked.length} activit{ticked.length === 1 ? 'y' : 'ies'} and their sub-activities? </span>
      <button type="button" className="fclear" onClick={() => { ticked.forEach((r: any) => patch(k, r.id, { sub: untick(r.sub), done: false, missed: false })); setAsking(false); }}>Yes, reset</button>{' '}
      <button type="button" className="fclear" onClick={() => setAsking(false)}>Cancel</button>
    </span>
  );
}

export function ScheduleWeek() {
  const { S } = useStore();
  const actFill = useActivityFill('sch', 'title');
  const sameSteps = useSameSteps('sch');
  const schTick = useSchTick('sch');
  const link = useSchHabLink();
  const tlink = useTodoSchLink();
  const dv = useScheduleDays('sch');
  const past = usePastDay('sch', dv.date);
  const sunMarks = useSunMarks(dv.date || today());
  return (
    <Tabbed
      label="Current schedule"
      analytics={<><ScheduleCompletion k="sch" /><ScheduleByCategory k="sch" title="🧩 24-hour day — hours by category" /><ScheduleCompare /></>}
      main={
        <>
          {S.prof?.useIdeal ? <p className="card" role="status" style={{ padding: '10px 14px', borderLeft: '4px solid var(--rd)', margin: '0 0 10px' }}>⏸️ <b>Current schedule is off</b> — the Ideal schedule is on, so reminders and Now / Next follow it. Turn it off on the Ideal Schedule page to use this one again.</p> : null}
          <Hint>How your week actually runs. Pick how often an activity repeats (for weekly, tick its days). The Overview page shows what’s on today. Tick “Also a habit?” to track it in Habits too — photo, repeat, days, start date, start / end time and category stay the same in both.</Hint>
          <NowBtn />
          <div style={{ margin: '0 0 10px', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}><FoldAllSubs rows={dv.rows} />{past.asOf ? null : <ResetSubs k="sch" />}</div>
          {dv.tabs}
          {/* keyed by view so the add form starts on that view's repeat */}
          {/* 🌅 sunrise and 🌇 sunset as lines between the activities, like Now */}
          <Crud key={dv.view} k="sch" printRows={(rows) => printSchedule(rows.filter((r) => !r.off), 'Current schedule', dv.date, !dv.date)} timeMarks={sunMarks} timeSection={(row) => scheduleTimeSection(row, S.prof?.dayHorizon)} asOf={past.asOf} doneTick={past.doneTick || schTick} line={schLine} freeze editInName hideCols={dv.hideCols} nowLine={dv.view === 'today' || !dv.view ? 'from' : undefined} empty={dv.view ? `Nothing on your schedule for ${dv.label.toLowerCase()}.` : 'No activities yet.'} filter={dv.filter} editable confirmDelete="activity" extra={DURATION_COL} defaults={dv.defaults} onChange={actFill.onChange} onAdded={(r) => { sameSteps(r); link.fromSch(r); tlink.fromSch(r); schToAlbum(r); actFill.onAdded(r); }} onEdited={(_, r) => { sameSteps(r); link.fromSch(r); tlink.fromSch(r); schToAlbum(r); }} onDeleted={(r) => { link.schGone(r); tlink.schGone(r); }} />
        </>
      }
    />
  );
}

// 🕒 the Day view's grid: a line every 15, 30 or 45 minutes or every hour; finer steps get taller, so short blocks read
// 📱 on a phone / in the app the Day view starts at 15-minute steps; the step picked there is remembered apart from the computer's
const stepKey = () => (onMobile() ? 'lifemgr-dayv-step-m' : 'lifemgr-dayv-step');
export const DAY_STEPS: [number, string, number][] = [[15, '15 min', 176], [30, '30 min', 112], [45, '45 min', 80], [60, '1 hr', 52]];
const toMins = (t?: string) => (t && /^\d{1,2}:\d{2}/.test(t) ? +t.split(':')[0] * 60 + +t.split(':')[1].slice(0, 2) : -1);
const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
type Plans = { todo: boolean; goal: boolean; ev: boolean; hab?: boolean };

/**
 * ⏱️ For time blocking: a day's to-dos, goals and calendar events, as blocks (timed ones) and chips (untimed ones).
 * A to-do is due that day (open ones): Start–End time, else Start + Duration, else its Due time for 30 min. A calendar
 * event or meeting at its time, for 30 min. A goal is a chip on its target date or start date.
 */
export function plansOn(day: string, list: (k: string) => any[], want: Plans = { todo: true, goal: true, ev: true }) {
  const timed: { id: string; kind: 'todo' | 'ev' | 'goal' | 'hab'; title: string; s: number; e: number; ic: string; activityColor?: string }[] = [];
  const anytime: { id: string; kind: 'todo' | 'goal' | 'ev' | 'hab'; title: string }[] = [];
  if (want.todo) list('todo').filter((t: any) => t.due === day && todoOpen(t) && !t.arch).forEach((t: any) => {
    const title = safeText(t.text) || 'To-do', s = toMins(t.from) >= 0 ? toMins(t.from) : toMins(t.dueT);
    if (s < 0) return void anytime.push({ id: `todo-${t.id}`, kind: 'todo', title });
    // ⏰ the deadline time is when it ends (an End time saved before, when there's none)
    let e = toMins(t.from) >= 0 ? (toMins(t.dueT) >= 0 ? toMins(t.dueT) : toMins(t.to)) : -1;
    if (e <= s) e = s + (toMins(t.from) >= 0 && +t.dur > 0 ? +t.dur : 30);
    timed.push({ id: `todo-${t.id}`, kind: 'todo', title, s, e: Math.min(e, 1440), ic: '✅' });
  });
  if (want.ev) [['ev', '📌'], ['mt', '💼']].forEach(([k, ic]) => list(k).filter((x: any) => x.date === day).forEach((x: any) => {
    const title = safeText(x.title) || 'Event', s = toMins(x.time);
    if (s < 0) anytime.push({ id: `${k}-${x.id}`, kind: 'ev', title: `${ic} ${title}` });
    else { const e = toMins(x.end); timed.push({ id: `${k}-${x.id}`, kind: 'ev', title, s, e: Math.min(e > s ? e : s + 30, 1440), ic }); }
  }));
  if (want.goal) list('goal').filter((g: any) => !g.arch && g.status !== 'Completed').forEach((g: any) => {
    if (g.by !== day && g.start !== day) return;
    const title = safeText(g.title) || 'Goal';
    // ⏰ with a Start time (or a Deadline time) it's a block: Start–End, else 30 min up to the deadline
    const s0 = toMins(g.from), end = toMins(g.byT) >= 0 ? toMins(g.byT) : toMins(g.to); // ⏰ the deadline time is when it ends
    const s = s0 >= 0 ? s0 : end >= 0 && g.by === day ? Math.max(0, end - 30) : -1;
    if (s >= 0) return void timed.push({ id: `goal-${g.id}`, kind: 'goal', title, s, e: Math.min(end > s ? end : s + 30, 1440), ic: '🏔️' });
    anytime.push({ id: `goal-${g.id}`, kind: 'goal', title: g.by === day ? `🏔️ ${title} (target)` : `▶️ ${title} starts` });
  });
  // 🔁 habits due that day (not paused), at their time; one with no time is an anytime chip
  if (want.hab !== false) { const habs = list('hab'); activeHabits(habs).filter((h: any) => h.name && habDueOn(h, day, habs)).forEach((h: any) => {
    const title = safeText(h.name), s = toMins(h.from);
    if (s < 0) return void anytime.push({ id: `hab-${h.id}`, kind: 'hab', title: `🔁 ${title}` });
    const e = toMins(h.to);
    timed.push({ id: `hab-${h.id}`, kind: 'hab', title, s, e: Math.min(e > s ? e : s + (+h.minDur > 0 ? +h.minDur : 30), 1440), ic: '🔁', ...(h.activityColor ? { activityColor: h.activityColor } : {}) });
  }); }
  return { timed, anytime };
}

/**
 * ⏱️ Today's / Tomorrow's schedule: the day's to-dos, goals and calendar events that have a time, in time order, for
 * time blocking next to the activities. ✓ finishes a to-do or goal. Each rings a reminder at its start (Settings ›
 * Reminders › To-dos & goals), like the activities do.
 */
function TimeBlocks({ date, label }: { date: string; label: string }) {
  const list = useScopedList();
  const { patch } = useStore();
  // (habits have their own tracker on this page; the Day view shows them as blocks)
  const { timed } = plansOn(date, list, { todo: true, goal: true, ev: true, hab: false });
  if (!timed.length) return null;
  const rowOf = (id: string) => { const k = id.slice(0, id.indexOf('-')), rid = id.slice(id.indexOf('-') + 1); return [k, list(k).find((x: any) => String(x.id) === rid)] as const; };
  const nowM = new Date().getHours() * 60 + new Date().getMinutes();
  return (
    <Card title={`⏱️ Time blocks ${label}: to-dos, goals and events (${timed.length})`}>
      <ul className="tblocks">
        {[...timed].sort((a, b) => a.s - b.s).map((p) => {
          const [k, r] = rowOf(p.id);
          const now = label === 'today' && nowM >= p.s && nowM < p.e, over = label === 'today' && nowM >= p.e;
          return (
            <li key={p.id} className={(now ? 'now ' : '') + (over ? 'over' : '')}>
              {r && (k === 'todo' || k === 'goal') ? <input type="checkbox" checked={false} onChange={() => patch(k, r.id, { status: 'Completed', ...(k === 'todo' ? { done: true } : {}) })} aria-label={`Done: ${p.title}`} title="Mark it done" /> : <span aria-hidden="true" style={{ width: 16 }} />}
              <b className="tblocks-t">{fmtTime(hhmm(p.s))} ~ {fmtTime(hhmm(p.e))}</b>
              <span>{p.ic} {p.title}</span>
              <span className="mu" style={{ fontSize: 12 }}>{p.kind === 'todo' ? 'To-do' : p.kind === 'goal' ? 'Goal' : p.kind === 'hab' ? 'Habit' : 'Event'}{now ? ' · now' : ''}</span>
            </li>
          );
        })}
      </ul>
      <p className="mu" style={{ margin: '6px 0 0', fontSize: 12 }}>🔔 Each rings a reminder at its start time (Settings › Reminders › To-dos & goals). Give a to-do or goal a Start time to block it here.</p>
    </Card>
  );
}

// ＋ what can be added from the Day view, each with its own form, starting on that day (and the time clicked)
const DAY_ADDS = [
  ['todo', '✅', 'To-do', 'Something to do that day, blocked at a time'],
  ['goal', '🏔️', 'Goal', 'A target for that day, with a time to work on it'],
  ['hab', '🔁', 'Habit', 'Something to repeat, from that day on'],
  ['ev', '📌', 'Event', 'A calendar event at a time'],
] as const;
type DayAddKind = (typeof DAY_ADDS)[number][0];
/** The starting values for a to-do / goal / habit / event added on `day` from `at` (HH:MM) for `mins` minutes. */
export function dayAddDefaults(kind: DayAddKind, day: string, at?: string, mins = 30): Record<string, string> {
  const end = at ? hhmm(Math.min(toMins(at) + mins, 1439)) : '';
  if (kind === 'todo') return { due: day, ...(at ? { from: at, to: end } : {}) };
  if (kind === 'goal') return { kind: 'Goal', start: day, by: day, ...(at ? { from: at, to: end } : {}) };
  if (kind === 'hab') return { rec: 'Daily', start: day, ...(at ? { from: at, to: end } : {}) };
  return { date: day, ...(at ? { time: at, end } : {}) };
}

/**
 * ＋ Add from the Day view: pick a to-do, goal, habit or event, and its own form opens on that day (at the time clicked
 * on the grid, for one grid step). The lists' forms are kept here, hidden, so each saves exactly as it does on its page.
 */
function DayAdd({ day, at, mins, onClose, edit }: { day: string; at?: string; mins: number; onClose: () => void; edit?: { k: string; id: string } }) {
  const apis = useRef<Partial<Record<string, { add: (d?: Record<string, string>) => void; edit: (row: any) => void }>>>({});
  const [picked, setPicked] = useState<string | null>(edit ? edit.k : null);
  const { list } = useStore();
  // ✏️ a block clicked on the day: its own edit form straight away
  useEffect(() => {
    if (!edit) return;
    const row = list(edit.k).find((x: any) => String(x.id) === edit.id);
    if (row && apis.current[edit.k]) apis.current[edit.k]!.edit(row); else onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const actFill = useActivityFill('hab', 'name');
  useEffect(() => { if (picked) return; const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, [picked, onClose]);
  const pick = (kind: DayAddKind) => { setPicked(kind); apis.current[kind]?.add(dayAddDefaults(kind, day, at, mins)); };
  const when = `${new Date(day + 'T12:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}${at ? ` · ${fmtTime(at)} ~ ${fmtTime(hhmm(Math.min(toMins(at) + mins, 1439)))}` : ''}`;
  return (
    <>
      {picked ? null : (
        <div className="modal-bg" onClick={onClose}>
          <div className="modal dayadd" role="dialog" aria-modal="true" aria-label={`Add on ${when}`} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h3 style={{ margin: 0, marginRight: 'auto' }}>＋ Add to {when}</h3>
              <button type="button" className="x" aria-label="Close" onClick={onClose}>✕</button>
            </div>
            <div className="dayadd-grid">
              {DAY_ADDS.map(([kind, ic, l, hint]) => (
                <button key={kind} type="button" className="dayadd-opt" onClick={() => pick(kind)}>
                  <span className="dayadd-ic" aria-hidden="true">{ic}</span><b>{l}</b><small className="mu">{hint}</small>
                </button>
              ))}
            </div>
            {at ? null : <p className="mu" style={{ margin: '8px 0 0', fontSize: 12 }}>Tip: click an empty spot on the day to add at that time.</p>}
          </div>
        </div>
      )}
      {/* each list's own form; its list itself isn't shown here */}
      <div className="dayadd-forms">
        {[...DAY_ADDS.map(([kind]) => kind), 'mt'].map((kind) => (
          <Crud key={kind} k={kind} empty="" editable filter={() => false}
            controller={(api) => { apis.current[kind] = api; }}
            onChange={kind === 'hab' ? actFill.onChange : undefined}
            onAdded={(r) => { if (kind === 'hab') actFill.onAdded(r); onClose(); }}
            onEdited={() => onClose()}
            onFormReset={() => { if (picked === kind) onClose(); }} />
        ))}
      </div>
    </>
  );
}

/** ⏱ Now: scrolls to the now line (the schedule list's, or the Day view's) and what's on now, instead of scrolling by hand. */
export function scrollToNow(root: ParentNode = document) {
  const el = root.querySelector('[data-mark="now"]') as HTMLElement | null;
  if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  return !!el;
}
function NowBtn() {
  return <button type="button" className="fclear now-btn" onClick={() => scrollToNow()} title="Go to now: the current time and what's on">⏱ Now</button>;
}

/**
 * A 24-hour day of a schedule: each activity due that day is a card placed at its time, as tall as it lasts.
 * Overlapping activities sit side by side; one that runs past midnight shows at both ends of the day.
 * `fixed`: just that day (Today's / Tomorrow's schedule), at that day's own times, without the ones removed from it.
 * To-dos, goals and calendar events of the day can be shown with them, for time blocking.
 */
const DAY_BLOCK_COLOR = /^#[0-9a-f]{6}$/i;

function dayBlockStyle(background: string | undefined): CSSProperties | undefined {
  if (!background || !DAY_BLOCK_COLOR.test(background)) return;
  const [r, g, b] = [1, 3, 5].map((index) => {
    const channel = parseInt(background.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  // Pick the text color with the higher WCAG contrast ratio.
  const color = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000' : '#fff';
  return { background, color, '--mu': color } as CSSProperties;
}

type ScheduleActivityEditor = Pick<React.ComponentProps<typeof Crud>, 'prepEdit' | 'onChange' | 'onEdited'>;

function ScheduleEditButton({ row, onEdit, className = 'x' }: { row: any; onEdit: () => void; className?: string }) {
  return <button type="button" className={className} title="Edit activity" aria-label={`Edit ${row.title || 'activity'}`}
    onClick={(event) => { event.stopPropagation(); onEdit(); }} onKeyDown={(event) => event.stopPropagation()}>✏️</button>;
}

function ScheduleActivityEdit({ k, row, editor, onClose }: { k: Parameters<typeof schLink>[0]; row: any; editor: ScheduleActivityEditor; onClose: () => void }) {
  const open = useRef<(row: any) => void>(() => {});
  const initial = useRef(row);
  useEffect(() => { open.current(initial.current); }, []);
  return <div className="dayadd-forms">
    <Crud k={k} editable noAdd empty="" filter={() => false} {...editor}
      controller={(api) => { open.current = api.edit; }} onFormReset={onClose} />
  </div>;
}

function scheduleTimeSection(row: { from?: string }, starts?: unknown) {
  const period = horizonAt(row.from, starts);
  return period && { label: period.label, cls: `schedule-${period.color}` };
}

type DayBlockRange = { start: number; end: number };
type DayBlockAction = 'start' | 'end' | 'move';
type DayBlockDrag = { id: string; day: string; action: DayBlockAction; pointer: number; y: number; scroll: number; range: DayBlockRange; started: boolean };

const DAY_DRAG_STEP = 5;

function shiftDayBlock(range: DayBlockRange, action: DayBlockAction, delta: number): DayBlockRange {
  if (action === 'move') {
    const start = Math.max(0, Math.min(1439, range.start + delta));
    return { start, end: start + range.end - range.start };
  }
  if (action === 'start') {
    const start = Math.max(0, range.end - 1439, Math.min(1439, range.end - 1, range.start + delta));
    return { ...range, start };
  }
  const overnight = range.end > 1440;
  const end = Math.max(overnight ? 1440 : range.start + 1, Math.min(overnight ? Infinity : 1440, range.start + 1439, range.end + delta));
  return { ...range, end };
}

function DayTimeline({ k, only, fixed, printTitle, editor }: { k: keyof typeof IDEAL_NAME | 'workScheduleActivity'; only?: (r: any) => boolean; fixed?: string; printTitle?: string; editor: ScheduleActivityEditor }) {
  // 👤 Personal / 💼 Work (the switch): only that side's activities, to-dos, goals and events, like the list views
  const list = useScopedList();
  const { S, list: raw, patch, readOnly } = useStore();
  const { archive } = useScheduleSubArchive(k);
  const customWork = k === 'workScheduleActivity';
  const [picked, setDay] = useState(today());
  const day = fixed || picked;
  const box = useRef<HTMLDivElement>(null);
  const blockDrag = useRef<DayBlockDrag | null>(null);
  const suppressBlockClick = useRef(false);
  const [blockPreview, setBlockPreview] = useState<{ id: string; day: string; action: DayBlockAction; range: DayBlockRange } | null>(null);
  // ☑️ each block's sub-activities shown or not (its checkbox; shown unless unticked), remembered in this browser
  const folding = useScheduleFoldPreference();
  const [subsOff, setSubsOff] = useState<Record<string, boolean>>({});
  useEffect(() => { try { setSubsOff(JSON.parse(localStorage.getItem('lifemgr-dayv-subs') || '{}') || {}); } catch {} }, []);
  const subFolded = (id: string | number) => folding ? folding.is(`sub-${id}`) : !!subsOff[String(id)];
  const flipSubs = (id: string | number, show: boolean) => {
    if (folding) { folding.set([`sub-${id}`], !show); return; }
    setSubsOff((current) => {
      const next = { ...current };
      if (show) delete next[String(id)]; else next[String(id)] = true;
      try { localStorage.setItem('lifemgr-dayv-subs', JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const cats = raw(PROD_CATS_KEY);
  // ⏱️ the grid step, and which of to-dos / goals / events show: remembered in this browser
  const [step, setStepState] = useState(60);
  const [want, setWantState] = useState<Plans>({ todo: true, goal: true, ev: true, hab: true });
  useEffect(() => { try { const v = +(localStorage.getItem(stepKey()) || 0); if (DAY_STEPS.some(([m]) => m === v)) setStepState(v); else if (onMobile()) setStepState(15); const w = JSON.parse(localStorage.getItem('lifemgr-dayv-plans') || 'null'); if (w && typeof w === 'object') setWantState((x) => ({ ...x, ...w })); } catch {} }, []);
  const setStep = (v: number) => { setStepState(v); try { localStorage.setItem(stepKey(), String(v)); } catch {} };
  const toggle = (key: keyof Plans) => setWantState((x) => { const n = { ...x, [key]: !x[key] }; try { localStorage.setItem('lifemgr-dayv-plans', JSON.stringify(n)); } catch {} return n; });
  // ⤢ fit to screen: the whole day in view without scrolling (remembered too)
  const [anyOpen, setAnyState] = useState(false);
  useEffect(() => { try { setAnyState(localStorage.getItem('lifemgr-dayv-any') === '1'); } catch {} }, []);
  const setAnyOpen = (v: boolean) => { setAnyState(v); try { localStorage.setItem('lifemgr-dayv-any', v ? '1' : '0'); } catch {} };
  const [fit, setFitState] = useState(false);
  const [vh, setVh] = useState(800);
  useEffect(() => { try { setFitState(localStorage.getItem('lifemgr-dayv-fit') === '1'); } catch {} const r = () => setVh(window.innerHeight || 800); r(); window.addEventListener('resize', r); return () => window.removeEventListener('resize', r); }, []);
  const setFit = (v: boolean) => { setFitState(v); try { localStorage.setItem('lifemgr-dayv-fit', v ? '1' : '0'); } catch {} };
  const HOUR_PX = fit ? Math.max(14, (vh * 0.7 - 4) / 24) : DAY_STEPS.find(([m]) => m === step)?.[2] || 52;
  // ⏱️ the time tracker on any block: ▶ starts it (a running one is saved first), ⏹ stops the one running on it
  const { S: st, add: addRow, setKey } = useStore();
  const run = st[RUN_KEY];
  // `only`: just some of the activities (e.g. one business's, on the ideal schedule's business tabs)
  const due = list(k).filter((x: any) => occursOn(x, day) && (!only || only(x)) && (!fixed || !skippedOn(x, day))).map((x: any) => (fixed ? onDay(x, day) : x));
  const untimed = due.filter((x: any) => toMins(x.from) < 0);
  const plans0 = customWork ? { timed: [], anytime: [] } : plansOn(day, list, want);
  // a habit that is also one of the day's activities (Also a habit?) shows once, as the activity
  const actNames = new Set(due.map((x: any) => String(x.title || '').trim().toLowerCase()));
  const notAct = (p: { kind: string; title: string }) => p.kind !== 'hab' || !actNames.has(p.title.replace(/^🔁 /, '').trim().toLowerCase());
  const plans = { timed: plans0.timed.filter(notAct), anytime: plans0.anytime.filter(notAct) };
  // one segment per block on screen: [start, end) in minutes; a plan is a to-do or event block
  type Seg = { x: any; s: number; e: number; col: number; cols: number; range?: DayBlockRange; offset?: number; plan?: (typeof plans.timed)[number] };
  const segs: Seg[] = [];
  due.forEach((x: any) => {
    const s = toMins(x.from);
    if (s < 0) return;
    const clockEnd = toMins(x.to);
    const end = clockEnd < 0 || clockEnd === s ? s + 30 : clockEnd < s ? clockEnd + 1440 : clockEnd;
    const range = { start: s, end };
    segs.push({ x, s, e: Math.min(end, 1440), range, col: 0, cols: 1 });
    if (end > 1440) segs.push({ x, s: 0, e: end - 1440, range, offset: 1440, col: 0, cols: 1 });
  });
  plans.timed.forEach((p) => segs.push({ x: { id: p.id, title: p.title }, s: p.s, e: p.e, col: 0, cols: 1, plan: p }));
  segs.sort((a, b) => a.s - b.s || b.e - a.e);
  // side-by-side columns within each group of overlapping blocks
  let group: Seg[] = [], groupEnd = -1;
  const close = () => { const n = Math.max(1, ...group.map((g) => g.col + 1)); group.forEach((g) => (g.cols = n)); group = []; };
  segs.forEach((g) => {
    if (g.s >= groupEnd) { close(); groupEnd = -1; }
    const used = new Set(group.filter((o) => o.e > g.s).map((o) => o.col));
    let c = 0; while (used.has(c)) c++;
    g.col = c; group.push(g); groupEnd = Math.max(groupEnd, g.e);
  });
  close();
  const colorOf = (cat: string) => {
    const i = Math.max(0, prodCatNames(cats).indexOf(cat));
    return `var(--s${(i % 8) + 1})`;
  };
  const shift = (n: number) => { const d = new Date(picked + 'T12:00'); d.setDate(d.getDate() + n); setDay(ld(d)); };
  // the now line moves every minute
  const [nowM, setNowM] = useState(() => new Date().getHours() * 60 + new Date().getMinutes());
  useEffect(() => { const i = setInterval(() => setNowM(new Date().getHours() * 60 + new Date().getMinutes()), 30000); return () => clearInterval(i); }, []);
  // open scrolled to the first activity (or 6 am)
  useEffect(() => {
    // today opens at now (an hour before it); another day at its first activity (or 6 am)
    const first = day === today() ? Math.max(0, nowM - 60) : segs.length ? segs[0].s : 360;
    if (box.current) box.current.scrollTop = Math.max(0, (first / 60 - 0.5) * HOUR_PX);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, step]);
  const previewFor = (g: Seg) =>
    g.range && blockPreview?.id === String(g.x.id) && blockPreview.day === day ? blockPreview : null;
  const timedActivities = segs.filter(g => g.range && !g.offset);
  const total = timedActivities.reduce((sum, g) => {
    const range = previewFor(g)?.range || g.range;
    return sum + (range ? range.end - range.start : 0);
  }, 0);
  const lines = Array.from({ length: 1440 / step }, (_, i) => i * step);
  // ＋ add a to-do, goal, habit or event: from the button (no time), or by clicking an empty spot (that grid step's time)
  const [adding, setAdding] = useState<{ at?: string; edit?: { k: string; id: string } } | null>(null);
  // 📄 Today's / Tomorrow's: an activity opens as a page for that day (times, sub-activity ticks); the ideal one isn't changed
  const [editingActivity, setEditingActivity] = useState<any>(null);
  const editButton = (row: any) => fixed === today() && !readOnly ? <ScheduleEditButton
    className="x dayv-edit" row={row} onEdit={() => {
      const original = raw(k).find((activity) => String(activity.id) === String(row.id));
      if (original) setEditingActivity(original);
    }} /> : null;
  const [actPage, setActPage] = useState<any>(null);
  const [subPage, setSubPage] = useState<{ rowId: string; index: number } | null>(null);
  const subParent = subPage ? raw(k).find((row) => String(row.id) === subPage.rowId) : undefined;
  const subItem = subPage && subParent ? checkItems(subParent.sub)[subPage.index] : undefined;
  const [hoverM, setHoverM] = useState<number | null>(null);
  const slotAt = (e: React.MouseEvent<HTMLDivElement>) => { const y = e.clientY - e.currentTarget.getBoundingClientRect().top; return Math.max(0, Math.min(1440 - step, Math.floor(((y / HOUR_PX) * 60) / step) * step)); };
  const onCard = (e: React.MouseEvent) => !!(e.target as HTMLElement).closest('.dayv-card');
  const linkOf = (g: { x: any; plan?: { id: string; kind: string } }) => {
    if (!g.plan) return schLink(k, g.x);
    const i = g.plan.id.indexOf('-'), kk = g.plan.id.slice(0, i), id = g.plan.id.slice(i + 1);
    return kk === 'todo' ? id : kk === 'hab' ? habLink({ id }) : `${kk}:${id}`;
  };
  const saveBlockTimes = (g: Seg, range: DayBlockRange) => {
    if (readOnly || !g.range || (range.start === g.range.start && range.end === g.range.end)) return;
    const row = raw(k).find(item => String(item.id) === String(g.x.id));
    if (!row) return;
    const shown = fixed ? onDay(row, day) : row;
    if (shown.from !== g.x.from || shown.to !== g.x.to) return;
    const from = hhmm(range.start), to = hhmm(range.end);
    if (fixed) patch(k, row.id, { times: withDayTimes(row, day, from, to, today()) });
    else {
      const changes = { from, to, edited: new Date().toISOString() };
      patch(k, row.id, changes);
      editor.onEdited?.(row, { ...row, ...changes });
    }
  };
  const clearBlockDrag = () => { blockDrag.current = null; setBlockPreview(null); };
  const blockPointer = (g: Seg, action: DayBlockAction, body = false) => {
    const range = g.range;
    if (!range || readOnly) return {};
    const id = String(g.x.id);
    const activeFor = (event: React.PointerEvent<HTMLElement>) => {
      const active = blockDrag.current;
      return active?.id === id && active.day === day && active.action === action && active.pointer === event.pointerId ? active : null;
    };
    const deltaAt = (active: DayBlockDrag, y: number) => {
      const pixels = y - active.y + (box.current?.scrollTop || 0) - active.scroll;
      return Math.round(pixels * 60 / HOUR_PX / DAY_DRAG_STEP) * DAY_DRAG_STEP;
    };
    return {
      onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
        if (blockDrag.current || event.button !== 0) return;
        // Touch users can scroll on the block; the move handle is their drag target.
        if (body && (event.pointerType === 'touch' || (event.target as HTMLElement).closest('button, input, select, textarea, label, a'))) return;
        if (!body) {
          event.preventDefault();
          event.stopPropagation();
          event.currentTarget.focus({ preventScroll: true });
        }
        event.currentTarget.setPointerCapture(event.pointerId);
        blockDrag.current = { id, day, action, pointer: event.pointerId, y: event.clientY, scroll: box.current?.scrollTop || 0, range, started: action !== 'move' };
        if (action !== 'move') setBlockPreview({ id, day, action, range });
      },
      onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
        const active = activeFor(event);
        if (!active || (!active.started && Math.abs(event.clientY - active.y) < 4)) return;
        event.stopPropagation();
        active.started = true;
        setBlockPreview({ id, day, action, range: shiftDayBlock(active.range, action, deltaAt(active, event.clientY)) });
      },
      onPointerUp: (event: React.PointerEvent<HTMLElement>) => {
        const active = activeFor(event);
        if (!active) return;
        clearBlockDrag();
        if (!active.started) return;
        event.stopPropagation();
        suppressBlockClick.current = true;
        if (range.start === active.range.start && range.end === active.range.end) {
          saveBlockTimes(g, shiftDayBlock(active.range, action, deltaAt(active, event.clientY)));
        }
      },
      onPointerCancel: (event: React.PointerEvent<HTMLElement>) => { if (activeFor(event)) clearBlockDrag(); },
      onLostPointerCapture: (event: React.PointerEvent<HTMLElement>) => { if (activeFor(event)) clearBlockDrag(); },
    };
  };
  const blockHandle = (g: Seg, action: DayBlockAction) => {
    const range = g.range;
    if (!range || readOnly || (action === 'start' ? !!g.offset : action === 'end' && g.e + (g.offset || 0) !== range.end)) return null;
    const moving = action === 'move';
    return <button type="button" className={moving ? 'dayv-move' : `dayv-resize dayv-resize-${action}`}
      aria-label={moving ? `Move ${g.x.title || 'activity'}` : `Resize ${action} time for ${g.x.title || 'activity'}`}
      title={moving ? 'Drag to move the block, or use the up and down arrow keys' : `Drag to change the ${action} time, or use the up and down arrow keys`}
      onClick={event => event.stopPropagation()}
      {...blockPointer(g, action)}
      onKeyDown={event => {
        if (event.key === 'Escape' && blockDrag.current?.id === String(g.x.id)) {
          suppressBlockClick.current = blockDrag.current.started;
          clearBlockDrag();
          return;
        }
        if (blockDrag.current || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
        event.preventDefault();
        event.stopPropagation();
        const minutes = (event.shiftKey ? 15 : DAY_DRAG_STEP) * (event.key === 'ArrowUp' ? -1 : 1);
        saveBlockTimes(g, shiftDayBlock(range, action, minutes));
      }}
    >{moving ? '⠿' : null}</button>;
  };
  const timerFor = (g: { x: any; plan?: { id: string; kind: string; title: string } }) => {
    if (!g.plan) return startTimerFor(g.x.title, g.x.cat || 'Other', linkOf(g), run, addRow, setKey, schPlanMins(g.x));
    const i = g.plan.id.indexOf('-'), kk = g.plan.id.slice(0, i), id = g.plan.id.slice(i + 1);
    const row = list(kk).find((y: any) => String(y.id) === id);
    if (kk === 'todo' && row) return startTimerForTodo(row, run, addRow, setKey);
    if (kk === 'hab' && row) return startTimerForHabit(row, run, addRow, setKey);
    startTimerFor(g.plan.title, row?.cat || row?.area || 'Other', linkOf(g), run, addRow, setKey);
  };
  const ttBtn = (g: { x: any; plan?: { id: string; kind: string; title: string } }) => {
    const on = !!run && String(run.todoId || '') === linkOf(g);
    const name = g.plan ? g.plan.title : g.x.title;
    return <button type="button" className={'dayv-tt' + (on ? ' on' : '')} title={on ? `Stop the timer on ${name}` : `Start the timer on ${name}`} aria-label={on ? `Stop timer: ${name}` : `Start timer: ${name}`}
      onClick={(e) => { e.stopPropagation(); if (on) stopTimer(run, addRow, setKey); else timerFor(g); }} onKeyDown={(e) => e.stopPropagation()}>{on ? '⏹' : '▶'}</button>;
  };
  // ✏️ a to-do, goal, habit, event or meeting block opens its own form ("todo-12" → the to-do 12)
  const editPlan = (pid: string) => { const i = pid.indexOf('-'); setAdding({ edit: { k: pid.slice(0, i), id: pid.slice(i + 1) } }); };
  return (
    <div className="card">
      <div className="cn">
        {fixed ? null : <button onClick={() => shift(-1)} aria-label="Previous day">‹</button>}
        <b>{new Date(day + 'T12:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</b>
        {fixed ? null : <><button onClick={() => shift(1)} aria-label="Next day">›</button><button onClick={() => setDay(today())}>Today</button></>}
        {day === today() ? <NowBtn /> : null}
        {printTitle ? <PrintBtn label="Print schedule" onClick={() => printSchedule([...due].sort((a, b) => (a.from || '99').localeCompare(b.from || '99')), printTitle, day)} /> : null}
        {customWork ? null : <button type="button" className="btn addbtn dayv-add" onClick={() => setAdding({})} title="Add a to-do, goal, habit or event to this day">＋ Add</button>}
        <span className="mu" style={{ fontSize: 13, marginLeft: 'auto' }}>{timedActivities.length ? `${timedActivities.length} timed · ${fmtSpan(total)}` : 'Nothing timed on this day'}{plans.timed.length ? ` · ${plans.timed.length} to-do / goal / habit / event block${plans.timed.length === 1 ? '' : 's'}` : ''}</span>
      </div>
      <div className="dayv-tools">
        <span className="vtog" role="group" aria-label="Show a line every">
          {DAY_STEPS.map(([m, l]) => <button key={m} type="button" className={step === m ? 'on' : ''} aria-pressed={step === m} onClick={() => setStep(m)}>{l}</button>)}
        </span>
        <button type="button" className={'fclear' + (fit ? ' set' : '')} aria-pressed={fit} onClick={() => setFit(!fit)} title={fit ? 'Back to the full-size day (scrolls)' : 'Show the whole day on screen, no scrolling'}>{fit ? '⤡ Full size' : '⤢ Fit to screen'}</button>
        {customWork ? null : <span className="dayv-show" role="group" aria-label="Also show">
          {([['todo', '✅ To-dos'], ['goal', '🏔️ Goals'], ['hab', '🔁 Habits'], ['ev', '📌 Events']] as const).map(([key, l]) => <label key={key}><input type="checkbox" checked={want[key] !== false} onChange={() => toggle(key)} /> {l}</label>)}
        </span>}
      </div>
      {untimed.length || plans.anytime.length ? (
        <div className="dayv-any" style={{ marginBottom: 8 }}>
          {/* ▸ / ▾ Anytime folds away (closed to start; remembered in this browser) */}
          <button type="button" className="fclear dayv-any-tog" aria-expanded={anyOpen} onClick={() => setAnyOpen(!anyOpen)} title={anyOpen ? 'Hide what has no time' : 'Show what has no time'}>{anyOpen ? '▾' : '▸'} 🕒 Anytime ({untimed.length + plans.anytime.length})</button>
          {anyOpen ? <>
          {untimed.map((x: any) => {
            const notes = String(x.notes ?? '').trim();
            return <span key={x.id} className="dayv-any-entry"><button type="button" className={'tag dayv-chip' + (notes ? ' has-notes' : '')} style={dayBlockStyle(x.dayColor) || dayBlockStyle(x.activityColor)} onClick={() => setActPage(x.id)}>
              <ScheduleActivitySentence row={x} list={raw} />
              {notes ? <small className="dayv-notes" title={notes}>{notes}</small> : null}
            </button>{editButton(x)}</span>;
          })}
          {plans.anytime.map((p) => <button type="button" key={p.id} className={`tag dayv-chip dayv-${p.kind}`} onClick={() => editPlan(p.id)} title={p.kind === 'todo' ? '✏️ Edit: give it a start time to block it on the day' : '✏️ Edit'}>{p.kind === 'todo' ? '✅ ' : ''}{p.title}</button>)}
          </> : null}
        </div>
      ) : null}
      <div className={'dayv' + (fit ? ' fit' : '')} ref={box}>
        <div className="dayv-grid" style={{ height: 24 * HOUR_PX }} title={customWork ? undefined : "Click an empty spot to add a to-do, goal, habit or event at that time"}
          onPointerDownCapture={() => { suppressBlockClick.current = false; }}
          onClickCapture={event => {
            if (!suppressBlockClick.current || event.detail === 0) return;
            suppressBlockClick.current = false;
            event.stopPropagation();
          }}
          onClick={(e) => { if (!customWork && !onCard(e)) setAdding({ at: hhmm(slotAt(e)) }); }}
          onMouseMove={(e) => { const m = customWork || onCard(e) ? null : slotAt(e); if (m !== hoverM) setHoverM(m); }} onMouseLeave={() => setHoverM(null)}>
          {dayHorizon(S.prof?.dayHorizon).flatMap(({ label, color, start, end }) => {
            const first = horizonMinute(start), last = horizonMinute(end);
            const spans = last > first ? [[first, last]] : [[0, last], [first, 1440]];
            return spans.filter(([from, to]) => from < to).map(([from, to]) => (
              <div key={from} className={`dayv-period schedule-${color}`} style={{ top: from * HOUR_PX / 60, height: (to - from) * HOUR_PX / 60 }}>
                <span>{label}</span>
              </div>
            ));
          })}
          {hoverM !== null ? <div className="dayv-slot" style={{ top: (hoverM / 60) * HOUR_PX, height: (step / 60) * HOUR_PX }} aria-hidden="true"><span>＋ {fmtTime(hhmm(hoverM))}</span></div> : null}
          {lines.map((m) => (
            <div key={m} className={'dayv-hr' + (m === 0 ? ' dayv-midnight' : m % 60 ? ' dayv-sub' : '')} style={{ top: (m / 60) * HOUR_PX }}>{m % 60 && (step / 60) * HOUR_PX < 16 ? null : <span>{fmtTime(hhmm(m))}</span>}</div>
          ))}
          {day === today() ? <div className="dayv-now" data-mark="now" style={{ top: (nowM / 60) * HOUR_PX }} title="Now"><span>{fmtTime(hhmm(nowM))}</span></div> : null}
          <div className="dayv-lane">
            {segs.map((g, i) => {
              const preview = previewFor(g);
              const draft = preview?.range;
              const start = draft && !g.offset ? draft.start : g.s;
              const end = draft ? Math.min(1440, draft.end - (g.offset || 0)) : g.e;
              const h = ((end - start) / 60) * HOUR_PX;
              const pos = { top: (start / 60) * HOUR_PX, height: Math.max(h - 2, 18), left: `calc(${(g.col / g.cols) * 100}% + 2px)`, width: `calc(${100 / g.cols}% - 4px)` };
              if (g.plan) return (
                <div key={g.x.id + '-' + i} className={`dayv-card dayv-plan dayv-${g.plan.kind}` + (h < 40 ? ' tight' : '')} style={{ ...pos, ...dayBlockStyle(g.plan.activityColor) }} role="button" tabIndex={0}
                  onClick={() => editPlan(g.plan!.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); editPlan(g.plan!.id); } }} title={`✏️ Click to edit · ${g.plan.kind === 'todo' ? 'To-do' : g.plan.kind === 'goal' ? 'Goal' : g.plan.kind === 'hab' ? 'Habit' : 'Event'}: ${g.plan.title} · ${fmtTime(hhmm(g.s))} ~ ${fmtTime(hhmm(g.e))}`}>
                  {ttBtn(g)}<b>{g.plan.ic} {g.plan.title}</b>
                  <small>{fmtTime(hhmm(g.s))} ~ {fmtTime(hhmm(g.e))}{g.e > g.s ? ` (${fmtMinsShort(g.e - g.s)})` : ''} · {g.plan.kind === 'todo' ? 'To-do' : g.plan.kind === 'goal' ? 'Goal' : g.plan.kind === 'hab' ? 'Habit' : 'Event'}</small>
                </div>
              );
              const c = colorOf(g.x.cat);
              const shownActivity = draft ? { ...g.x, from: hhmm(draft.start), to: hhmm(draft.end) } : g.x;
              const duration = spanMins(shownActivity.from, shownActivity.to);
              const resizingEdge = preview && preview.action !== 'move';
              const notes = String(g.x.notes ?? '').trim();
              const tight = h < (notes ? 56 : 40);
              const subs = h >= 56 ? checkItems(g.x.sub) : [];
              const shownSubs = subs.length && !subFolded(g.x.id) ? resolveScheduleSubActivities(subs, raw, S[REMOVED_ACTIVITY_KEYS]) : [];
              const blockStyle = { '--dayv-block-accent': c, ...(dayBlockStyle(g.x.dayColor) || dayBlockStyle(g.x.activityColor)) } as CSSProperties;
              const extraOvernight = preview?.action === 'move' && !g.offset && g.range!.end <= 1440 && preview.range.end > 1440;
              return (
                <Fragment key={g.x.id + '-' + i}>
                <div
                  className={'dayv-card dayv-open' + (preview?.action === 'move' ? ' moving' : '') + (draft ? ' resizing' : '') + (tight ? ' tight' : '') + (notes ? ' has-notes' : '')}
                  style={{ ...pos, ...blockStyle, opacity: draft && g.offset && end <= 0 ? 0 : undefined }}
                  {...blockPointer(g, 'move', true)}
                  role="button" tabIndex={0} onClick={() => setActPage(g.x.id)} onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Escape' && blockDrag.current?.id === String(g.x.id)) { suppressBlockClick.current = blockDrag.current.started; clearBlockDrag(); } if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setActPage(g.x.id); } }}
                  title={`📄 Open · ${g.x.title} · ${fmtTime(shownActivity.from)}${shownActivity.to ? ' ~ ' + fmtTime(shownActivity.to) : ''} · ${fmtSpan(duration)}${g.x.cat ? ' · ' + g.x.cat : ''}`}
                >
                  {blockHandle(g, 'move')}{blockHandle(g, 'start')}{blockHandle(g, 'end')}
                  {ttBtn(g)}{editButton(g.x)}
                  <span className="dayv-sentence">{g.x.photo ? <AttImg att={g.x.photo} alt="" className="logo" /> : null}<ScheduleActivitySentence row={shownActivity} list={raw} /></span>
                  {resizingEdge ? <output className="dayv-resize-duration" aria-live="off">{fmtMinsShort(duration)}</output> : null}
                  {g.x.cat ? <small>{prodLabel(cats, g.x.cat)}</small> : null}
                  {notes ? <small className="dayv-notes" style={{ WebkitLineClamp: h >= 100 ? 2 : 1 }} title={notes}>{notes}</small> : null}
                  {dayDesc(g.x, day) ? <small className="dayv-desc">📝 {dayDesc(g.x, day)}</small> : null}
                  {/* ☑️ its sub-activities, as far as the block's height shows them (open it for all, to tick) */}
                  {subs.length ? (
                    <label className="dayv-subtog" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} title={subFolded(g.x.id) ? 'Show its sub-activities in this block' : 'Hide its sub-activities in this block'}>
                      <input type="checkbox" checked={!subFolded(g.x.id)} onChange={(e) => flipSubs(g.x.id, e.target.checked)} aria-label={`Show the sub-activities of ${g.x.title || 'this activity'}`} /> ☑️ Sub-activities ({subs.length})
                    </label>
                  ) : null}
                  {shownSubs.length ? <ul className="dayv-subs">{shownSubs.map((x, j) => <li key={j} className={(x.s ? 'chk-nested ' : '') + (x.d ? 'done' : x.x ? 'miss' : '')}><span aria-hidden="true">{x.d ? '✓' : x.x ? '✕' : '☐'}</span>{' '}
                    <ScheduleDepthMarker nested={!!x.s} />
                    <ScheduleSubActivityEditButton name={subs[j].t} />
                    <ScheduleSubActivitySentence item={x} list={raw} name={
                      <button type="button" className="lk chk-item-open" onClick={(e) => { e.stopPropagation(); setSubPage({ rowId: String(g.x.id), index: j }); }}>{x.t}</button>
                    } />
                  </li>)}</ul> : null}
                </div>
                {extraOvernight ? <div className="dayv-card dayv-move-preview resizing" aria-hidden="true"
                  style={{ ...pos, ...blockStyle, top: 0, height: Math.max((preview.range.end - 1440) * HOUR_PX / 60 - 2, 18) }}>
                  <strong>{g.x.title}</strong>
                </div> : null}
                </Fragment>
              );
            })}
          </div>
        </div>
      </div>
      {adding ? <DayAdd day={day} at={adding.at} edit={adding.edit} mins={step} onClose={() => setAdding(null)} /> : null}
      {subItem && subPage && subParent ? <ScheduleSubActivityPage item={subItem} parent={subParent.title} onClose={() => setSubPage(null)}
        onArchive={() => { archive(subParent.id, subPage.index, subItem.t); setSubPage(null); }} /> : null}
      {editingActivity ? <ScheduleActivityEdit k={k} row={editingActivity} editor={editor} onClose={() => setEditingActivity(null)} /> : null}
      {actPage != null ? <ActivityDayPage k={k} scheduleName={customWork ? printTitle : undefined} editor={editor} id={actPage} date={day} fixed={!!fixed} onClose={() => setActPage(null)} /> : null}
    </div>
  );
}

/** A preview for late starts; the recurring ideal remains the baseline. */
function useCompactTodaySchedule(isToday: boolean) {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    if (!isToday) return;
    const update = () => setMobile(onMobile());
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [isToday]);
  return isToday && mobile;
}

/** ⏰ One activity's time on Today's / Tomorrow's schedule: start, end and duration, just for that day. */
function DayTimeCell({ r, date, k = 'schi' }: { r: any; date: string; k?: 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht' | 'workScheduleActivity' }) {
  const { list, patch } = useStore();
  const raw = list(k).find((x: any) => x.id === r.id) || r;
  const v = onDay(raw, date);
  // what you're typing stays here, and is saved (and the list re-ordered) only when you leave these boxes or press Enter,
  // so a half-typed time doesn't move the activity away while you type
  const [draft, setDraft] = useState<{ from: string; to: string } | null>(null);
  const shown = draft || { from: v.from || '', to: v.to || '' };
  const dur = spanOf(shown.from, shown.to);
  const ok = (t: string) => t === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  const save = () => {
    if (!draft) return;
    setDraft(null);
    if (!ok(draft.from) || !ok(draft.to) || (draft.from === (v.from || '') && draft.to === (v.to || ''))) return;
    patch(k, raw.id, { times: withDayTimes(raw, date, draft.from, draft.to, today()) });
  };
  const keys = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); save(); (e.target as HTMLElement).blur(); } else if (e.key === 'Escape') setDraft(null); };
  return (
    <span className={date === today() ? "daytime daytime-today" : "daytime"} onClick={(e) => e.stopPropagation()} onKeyDown={keys}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) save(); }}>
      <input type="time" aria-label={`${raw.title}: start`} value={shown.from} onChange={(e) => { const f = e.target.value; setDraft({ from: f, to: f && ok(f) && dur !== null ? endAfter(f, dur) : shown.to }); }} />
      <span className="daytime-separator" aria-hidden="true">–</span>
      <input type="time" aria-label={`${raw.title}: end`} value={shown.to} onChange={(e) => setDraft({ from: shown.from, to: e.target.value })} />
      <label className="daytime-dur"><input type="number" min={0} step={5} aria-label={`${raw.title}: duration in minutes`} value={dur ?? ''} disabled={!shown.from} onChange={(e) => { if (shown.from && e.target.value !== '') setDraft({ from: shown.from, to: endAfter(shown.from, +e.target.value) }); }} /> min</label>
      {draft ? <small className="mu">Enter to save</small> : null}
      {!draft && changedOn(raw, date) ? <button type="button" className="fclear" title={`Back to the ideal time, ${fmtTime(raw.from || '')}${raw.to ? ` – ${fmtTime(raw.to)}` : ''}`} onClick={() => patch(k, raw.id, { times: withDayTimes(raw, date, raw.from || '', raw.to || '', today()) })}>↺ Ideal</button> : null}
    </span>
  );
}

/** 📝 An activity's description for one day (Today's / Tomorrow's schedule only; the ideal schedule's notes stay as they are). */
export const dayDesc = (r: any, date: string) => String(r?.dayNote?.[date] || '');
/** Set it (empty removes it); notes for days over a month old are dropped as it's saved. */
export const withDayDesc = (r: any, date: string, text: string, todayIs: string) => {
  const cut = (() => { const d = new Date(todayIs + 'T12:00'); d.setDate(d.getDate() - 31); return ld(d); })();
  const out: Record<string, string> = {};
  Object.entries(r?.dayNote || {}).forEach(([d, v]) => { if (d >= cut && d !== date && v) out[d] = String(v); });
  if (text.trim()) out[date] = text.trim();
  return out;
};

function DayBackgroundColor({ value, onSave }: { value: string; onSave: (color: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const saved = DAY_BLOCK_COLOR.test(value) ? value.toLowerCase() : '';
  const digits = (draft ?? saved).trim().replace(/^#/, '').toLowerCase();
  const valid = /^(?:[0-9a-f]{3}|[0-9a-f]{6})$/.test(digits);
  const apply = () => {
    if (!valid || draft === null) return;
    const color = '#' + (digits.length === 3 ? digits.replace(/./g, '$&$&') : digits);
    if (color !== saved) onSave(color);
    setDraft(null);
  };
  return (
    <section>
      <h3>Day view background</h3>
      <div className="actday-acts" style={{ alignItems: 'center' }}>
        <input type="color" aria-label="Day view background color" value={saved || '#5b8ff9'}
          onChange={(e) => { setDraft(null); onSave(e.target.value); }} />
        <input type="text" aria-label="Background hex code" placeholder="#5b8ff9" value={draft ?? saved}
          autoCapitalize="off" spellCheck={false} style={{ width: '9ch' }}
          aria-invalid={!!draft && !valid} onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } }} />
        <button type="button" className="fclear" disabled={draft === null || !valid} onClick={apply}>Apply hex</button>
        {saved ? <button type="button" className="fclear" onClick={() => { setDraft(null); onSave(''); }}>Reset to default</button> : null}
      </div>
    </section>
  );
}

/**
 * 📄 One activity on Today's / Tomorrow's schedule, as a page (from the Day view): that day's start, end and duration to
 * change, its sub-activities to tick (today), its own ✓ / ✕, the timer, and ✕ remove from that day. Only that day changes:
 * the ideal schedule and Activity list stay as they are.
 */
// `fixed` (📅 Today's / 🌅 Tomorrow's schedule): that day's own time, description and removal; otherwise (an ideal or the
// current schedule's Day view) the activity as it is, with its sub-activities to tick when the day shown is today
function ActivityDayPage({ k = 'schi', id, date, fixed = true, onClose, editor, scheduleName }: { k?: Parameters<typeof schLink>[0]; scheduleName?: string; id: any; date: string; fixed?: boolean; onClose: () => void; editor: ScheduleActivityEditor }) {
  const { S, list, patch, add, setKey } = useStore();
  const compactToday = useCompactTodaySchedule(fixed && date === today());
  const [editing, setEditing] = useState(false);
  const editActivity = useRef<(row: any) => void>(() => {});
  const raw = list(k).find((x: any) => String(x.id) === String(id));
  useEffect(() => { if (!raw) onClose(); }, [raw, onClose]);
  if (!raw) return null;
  const r = onDay(raw, date), isToday = date === today(), cats = list(PROD_CATS_KEY);
  const run = S[RUN_KEY], on = !!run && String(run.todoId || '') === schLink(k, raw);
  const subs = checkItems(raw.sub);
  const label = isToday ? 'today' : fixed ? 'tomorrow' : fmtDate(date);
  const listName = k === 'sch' ? 'Current schedule' : k === 'workScheduleActivity' ? scheduleName ?? 'Work schedule' : IDEAL_NAME[k];
  const facts: [string, ReactNode][] = ([
    ['🤝 Assigned to', delegName(list, raw.deleg) || null],
    ['🧩 Category', raw.cat ? prodLabel(cats, raw.cat) : null],
    ['✨ Ideal time', raw.from ? `${fmtTime(raw.from)}${raw.to ? ` – ${fmtTime(raw.to)}` : ''}` : null],
    ['💭 Why', raw.why || null],
    ['📍 Place', raw.plc ? placeTitle(list, raw.plc) : null],
  ] as [string, ReactNode][]).filter(([, v]) => v);
  return (
    <FullView title={<span className="withpic">{raw.photo ? <AttImg att={raw.photo} alt="" className="logo" /> : null}{raw.title || 'Activity'}</span>}
      meta={<span className="mu">{fmtDate(date)} · {fixed ? `${label}’s schedule` : listName}</span>} onClose={() => { if (!editing) onClose(); }}
      onEdit={() => { setEditing(true); editActivity.current(raw); }}>
      <div className="actday">
        <p><ScheduleActivitySentence row={fixed ? r : raw} list={list} /></p>
        {fixed ? null : <section><h3>⏰ Time</h3><p style={{ margin: 0 }}>{raw.from ? `${fmtTime(raw.from)}${raw.to ? ` – ${fmtTime(raw.to)}` : ''}` : 'Anytime'}{raw.from && raw.to ? <span className="mu"> · {fmtSpan(spanMins(raw.from, raw.to))}</span> : null}</p></section>}
        {fixed && (!compactToday || changedOn(raw, date)) ? <section>
          <h3>⏰ {isToday ? 'Today' : 'Tomorrow'}’s time</h3>
          <DayTimeCell k={k === 'sch' ? 'schi' : k} r={r} date={date} />
          {compactToday ? null : <p className="mu" style={{ fontSize: 12, margin: '6px 0 0' }}>Changes only {label}: your ideal schedule keeps its own time.</p>}
        </section> : null}
        <div className="actday-acts">
          {isToday && fixed ? (
            <>
              <button type="button" className={'fclear' + (raw.done ? ' set' : '')} aria-pressed={!!raw.done} onClick={() => patch(k, raw.id, { done: !raw.done, missed: false, edited: new Date().toISOString() })}>{raw.done ? '✓ Done' : '☐ Mark done'}</button>
              <button type="button" className={'fclear' + (raw.missed ? ' set' : '')} aria-pressed={!!raw.missed} onClick={() => patch(k, raw.id, { missed: !raw.missed, done: false, edited: new Date().toISOString() })}>✕ {raw.missed ? 'Missed' : 'Mark missed'}</button>
            </>
          ) : null}
          <button type="button" className={'fclear' + (on ? ' set' : '')} onClick={() => (on ? stopTimer(run, add, setKey) : startTimerFor(raw.title, raw.cat || 'Other', schLink(k, raw), run, add, setKey, schPlanMins(r)))}>{on ? '⏹ Stop timer' : '▶ Start timer'}</button>
          {fixed ? <button type="button" className="fclear" title={`Off ${label}’s schedule only (it stays in the ideal schedule)`} onClick={() => { patch(k, raw.id, { skip: withSkip(raw, date, true, today()) }); onClose(); }}>🗑️ Remove from {label}</button> : null}
        </div>
        <DayBackgroundColor key={raw.id} value={raw.dayColor || ''} onSave={(dayColor) => patch(k, raw.id, { dayColor, edited: new Date().toISOString() })} />
        {subs.length || scheduleSubArchive(raw).length ? (
          <section>
            <h3>☑️ Sub-activities ({fmtMinsShort(checklistMinutes(subs))}) <span className="mu">({subs.filter((x) => x.d).length} of {subs.length}{isToday ? ' done' : ''})</span></h3>
            {/* ticks are today's (a new day starts them unticked); tomorrow's show what's to do */}
            <ListCtx.Provider value={{ k, scheduleSummary: false }}><ChecklistView v={raw.sub} onSet={isToday && fixed ? (items) => patch(k, raw.id, { sub: items, edited: new Date().toISOString() }) : undefined} reset miss row={raw} independent /></ListCtx.Provider>
            {(isToday && fixed) || k === 'workScheduleActivity' ? null : <p className="mu" style={{ fontSize: 12 }}>{fixed ? 'Tick them tomorrow, on Today’s schedule.' : 'Tick them on 📅 Today’s schedule, or in the Today / Yesterday tab.'}</p>}
          </section>
        ) : null}
        {fixed ? <section>
          <h3>📝 {isToday ? 'Today' : 'Tomorrow'}’s description</h3>
          <textarea key={`desc-${raw.id}-${date}`} className="actday-desc" rows={3} defaultValue={dayDesc(raw, date)} placeholder={`What this is about ${label}, e.g. read chapter 4, call Ravi first…`} aria-label={`${isToday ? 'Today' : 'Tomorrow'}’s description`}
            onBlur={(e) => { if (e.target.value.trim() !== dayDesc(raw, date)) patch(k, raw.id, { dayNote: withDayDesc(raw, date, e.target.value, today()), edited: new Date().toISOString() }); }} />
          <p className="mu" style={{ fontSize: 12, margin: '4px 0 0' }}>Saved for {label} only; it shows on the activity in the Day view.</p>
        </section> : null}
        {facts.length ? <dl className="kv">{facts.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl> : null}
        {raw.notes ? <section><h3>🗒️ Notes</h3><p style={{ whiteSpace: 'pre-wrap' }}>{String(raw.notes)}</p></section> : null}
      </div>
      <div className="dayadd-forms">
        <Crud k={k} editable noAdd empty="" filter={() => false} {...editor}
          controller={(api) => { editActivity.current = api.edit; }}
          onFormReset={() => setEditing(false)} />
      </div>
    </FullView>
  );
}

/** 🔁 Habit tracker in short (Overview): today's habits by time, each with the tracker's tick (blank → ✓ done → ✕ missed → blank). */
export function TodayHabitsPanel({ onOpen }: { onOpen: () => void }) {
  const { list, patch } = useStore();
  const t = today(), all = list('hab');
  const rows = activeHabits(all).filter((h: any) => habDueOn(h, t, all)).sort((a: any, b: any) => String(a.from || '99').localeCompare(String(b.from || '99')));
  const toggle = (h: any) => {
    const log = { ...(h.log || {}) };
    if (hDone(h, t)) log[t] = 'x'; else if (hMissed(h, t)) delete log[t]; else log[t] = 1;
    patch('hab', h.id, { log });
  };
  const done = rows.filter((h: any) => hDone(h, t)).length;
  const scope = useScope();
  const title = scope === 'work' ? 'Daily tracker' : 'Habit tracker';
  return (
    <section className="card ov-sec" aria-label={title}>
      <div className="ov-h"><h3>🔁 {title} <span className="mu">({done} of {rows.length} done)</span></h3><button type="button" className="fclear" onClick={onOpen}>Open →</button></div>
      {rows.length ? (
        <ul className="ov-list">
          {rows.map((h: any) => {
            const ok = hDone(h, t), miss = !ok && hMissed(h, t);
            return (
              <li key={h.id} className={'ov-row ov-sched-row' + (ok ? ' done' : '')}>
                <button type="button" className={'hab-tick' + (ok ? ' on' : miss ? ' miss' : '')} aria-label={`${h.name}: ${ok ? 'done' : miss ? 'missed' : 'not marked'} — click to change`} title="Click: ✓ done → ✕ missed → blank" onClick={() => toggle(h)}>{ok ? '✓' : miss ? '✕' : ''}</button>
                <span className="ov-sched-time">{h.from ? fmtTime(h.from) : 'Anytime'}{h.to ? ` – ${fmtTime(h.to)}` : ''}</span>
                <span className="ov-sched-t">{h.name || 'Untitled habit'}</span>
              </li>
            );
          })}
        </ul>
      ) : <p className="mu">No habits due today.</p>}
    </section>
  );
}

/** 📅 Today's schedule in short (Overview): today's activities at today's own times, in day order, with a tick each;
 *  what's on now is marked, what's over is dimmed. Opens Schedule › Today's schedule. */
export function TodaySchedulePanel({ onOpen }: { onOpen: () => void }) {
  const { list } = useStore();
  const tick = useSchTick('schi');
  const t = today(), now = new Date().toTimeString().slice(0, 5);
  const rows = list('schi').filter((r: any) => occursOn(r, t) && !skippedOn(r, t)).map((r: any) => onDay(r, t));
  const start = dayStartOf(rows, '04:00');
  rows.sort((a: any, b: any) => scheduleDayMinute(a.from || '', start) - scheduleDayMinute(b.from || '', start));
  const isNow = (r: any) => !!r.from && !!r.to && (r.to > r.from ? r.from <= now && now < r.to : now >= r.from || now < r.to);
  const over = (r: any) => !!r.to && r.to > (r.from || '') && r.to <= now;
  const open = () => { try { localStorage.setItem('lifemgr-sched-day', 'today'); } catch {} onOpen(); };
  return (
    <section className="card ov-sec ov-sched" aria-label="Today’s schedule">
      <div className="ov-h"><h3>📅 Today’s schedule <span className="mu">({rows.length})</span></h3><button type="button" className="fclear" onClick={open}>Open →</button></div>
      {rows.length ? (
        <ul className="ov-list">
          {rows.map((r: any) => (
            <li key={r.id} className={'ov-row ov-sched-row' + (isNow(r) ? ' now' : '') + (over(r) && !schDone(r) ? ' over' : '') + (schDone(r) ? ' done' : '')}>
              <input type="checkbox" checked={schDone(r)} aria-label={`Done: ${r.title}`} onChange={(e) => tick.set(r, e.target.checked)} />
              <span className="ov-sched-time">{r.from ? fmtTime(r.from) : 'Anytime'}{r.to ? ` – ${fmtTime(r.to)}` : ''}</span>
              <span className="ov-sched-t">{r.title || 'Untitled'}{isNow(r) ? <small className="ov-now"> · now</small> : null}</span>
            </li>
          ))}
        </ul>
      ) : <p className="mu">Nothing in today’s schedule. <button type="button" className="fclear" onClick={open}>Open Schedule →</button></p>}
    </section>
  );
}

/**
 * 🛟 Ideal schedule activities that are gone now but are in a saved backup (Settings › Backups): pick and put them back,
 * with their links to habits and the old schedule. Only those activities come back; nothing else is overwritten.
 */
export function missingFromBackups(backups: { at: string; data: any }[], current: { schi: any[]; hab: any[]; sch: any[] }) {
  const have = new Set(current.schi.map((r: any) => String(r.id)));
  const found = new Map<string, { row: any; at: string; links: [string, any][] }>();
  // newest backup first: the latest copy of each activity wins
  for (const b of backups) {
    for (const row of [].concat(b.data?.schi || []) as any[]) {
      const id = String(row?.id);
      if (!row || row.id == null || have.has(id) || found.has(id)) continue;
      const links: [string, any][] = [];
      for (const k of ['hab', 'sch'] as const) for (const was of [].concat(b.data?.[k] || []) as any[]) {
        if (String(was?.ideal) !== id) continue;
        const now = current[k].find((x: any) => String(x.id) === String(was.id));
        if (now && !now.ideal) links.push([k, now]);
      }
      found.set(id, { row, at: b.at, links });
    }
  }
  return [...found.values()].sort((a, b) => String(a.row.from || '99').localeCompare(String(b.row.from || '99')));
}

function RecoverIdeal() {
  const { list, add, patch } = useStore();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState('');
  const [items, setItems] = useState<ReturnType<typeof missingFromBackups> | null>(null);
  const [pick, setPick] = useState<Set<string>>(new Set());
  const [note, setNote] = useState('');
  const look = async () => {
    setOpen(true); setItems(null); setNote(''); setBusy('Looking through your saved backups…');
    try {
      const all = await backupDB.list();
      const backups: { at: string; data: any }[] = [];
      for (const b of all) { try { const x = await readBackup(b.id); if (x?.data) backups.push({ at: x.at || b.at, data: x.data }); } catch {} }
      const found = missingFromBackups(backups, { schi: list('schi'), hab: list('hab'), sch: list('sch') });
      setItems(found); setPick(new Set(found.map((x) => String(x.row.id))));
      if (!all.length) setNote('No saved backups yet (Settings › Backups).');
    } catch { setNote('Could not read your backups. Check your connection and try again.'); }
    setBusy('');
  };
  const restore = () => {
    const chosen = (items || []).filter((x) => pick.has(String(x.row.id)));
    chosen.forEach(({ row, links }) => {
      if (!list('schi').some((r: any) => String(r.id) === String(row.id))) add('schi', row);
      links.forEach(([k, x]) => patch(k, x.id, { ideal: row.id }));
    });
    setItems((items || []).filter((x) => !pick.has(String(x.row.id))));
    setNote(`Put back ${chosen.length} activit${chosen.length === 1 ? 'y' : 'ies'} ✓`);
  };
  return (
    <>
      <button type="button" className="fclear" onClick={look} title="Find ideal schedule activities that were deleted, in your saved backups, and put them back">🛟 Recover deleted activities</button>
      {open ? (
        <div className="modal-bg" onClick={() => setOpen(false)}>
          <div className="modal wide" role="dialog" aria-modal="true" aria-labelledby="rec-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="rec-title" style={{ marginTop: 0 }}>🛟 Recover deleted activities</h3>
            {busy ? <p className="mu" role="status">{busy}</p> : null}
            {note ? <p role="status">{note}</p> : null}
            {items && !items.length && !busy ? <p className="mu">Nothing to recover: every activity in your saved backups is in your ideal schedule.</p> : null}
            {items && items.length ? (
              <>
                <p className="mu" style={{ marginTop: 0 }}>These were in your ideal schedule in a saved backup but aren’t now. Only the ones you tick come back; nothing else changes.</p>
                <label className="toggle" style={{ padding: '2px 0' }}><input type="checkbox" checked={pick.size === items.length} onChange={(e) => setPick(e.target.checked ? new Set(items.map((x) => String(x.row.id))) : new Set())} /><span className="sw" aria-hidden="true" /><span>Select all ({items.length})</span></label>
                <ul className="rec-list">
                  {items.map(({ row, at }) => {
                    const id = String(row.id);
                    return (
                      <li key={id}><label><input type="checkbox" checked={pick.has(id)} onChange={() => setPick((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; })} />
                        <b>{row.title || 'Untitled'}</b>{row.from ? <span className="mu"> · {fmtTime(row.from)}{row.to ? ` – ${fmtTime(row.to)}` : ''}</span> : null}<span className="mu"> · backup of {fmtDateTime(at)}</span></label></li>
                    );
                  })}
                </ul>
              </>
            ) : null}
            <div className="modal-act">
              <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => setOpen(false)}>Close</button>
              {items && items.length ? <button type="button" className="btn" disabled={!pick.size} onClick={restore}>↺ Put back {pick.size}</button> : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

/**
 * 📋 Copy from early morning: most of a night owl's day is the same activities, so pick them from ✨ Ideal schedule
 * (early morning) and they're added to 🦉 night owl as they are (unticked, with their sub-activities), to move to their
 * late times there. The ones night owl already has (same name) aren't picked to start with.
 */
export function CopyToOwl({ to = 'scho' }: { to?: 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht' }) {
  const { list, add } = useStore();
  const day = to === 'scho' ? 'night-owl' : to === 'schos' ? 'night-owl self-dependent' : to === 'schsn' ? 'night shift self-dependent' : to === 'scha' ? 'assisted' : to === 'scht' ? 'temporary' : 'self-dependent';
  // night-owl and night-shift self-dependent days start from the night-owl schedule; the others start from early morning
  const from = to === 'schos' || to === 'schsn' ? 'scho' : 'schi', fromName = from === 'scho' ? '🦉 Ideal schedule (night owl)' : '✨ Ideal schedule (early morning)', fromShort = from === 'scho' ? 'night owl' : 'early morning';
  const [open, setOpen] = useState(false);
  const src = list(from).filter((r: any) => String(r.title || '').trim());
  const name = (r: any) => String(r.title || '').trim().toLowerCase();
  const have = new Set(list(to).map(name));
  const [sel, setSel] = useState<Set<string>>(new Set());
  const start = () => { setSel(new Set(src.filter((r: any) => !have.has(name(r))).map((r: any) => String(r.id)))); setOpen(true); };
  const flip = (id: string) => setSel((cur) => { const n = new Set(cur); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const copy = () => {
    const now = new Date().toISOString();
    src.filter((r: any) => sel.has(String(r.id))).forEach((r: any, i: number) => {
      // this day's own marks (ticks, a day's times, removed days) and links to the early-morning list stay behind
      const { id: _id, done: _d, missed: _m, ticks: _t, times: _tm, skip: _s, edited: _e, stepsOf: _so, isHab: _h, ...rest } = r;
      add(to, { ...rest, id: Date.now() + i, sub: untick(r.sub), created: now });
    });
    setOpen(false);
  };
  if (!src.length) return null;
  const order = [...src].sort((a: any, b: any) => String(a.from || '99').localeCompare(String(b.from || '99')));
  return (
    <>
      <button type="button" className="fclear owl-copy" onClick={start} title={`Add activities from ${fromName} to this ${day} day`}>📋 Copy from {fromShort}</button>
      {open ? (
        <Popup title={`📋 Copy from ${fromName}`} onClose={() => setOpen(false)}>
          <p className="mu" style={{ marginTop: 0 }}>Tick the activities your {day} day has too: they’re added here as they are, and you change their times here (the {fromShort} schedule stays as it is).</p>
          <div style={{ display: 'flex', gap: 8, margin: '0 0 8px' }}>
            <button type="button" className="fclear" onClick={() => setSel(new Set(src.map((r: any) => String(r.id))))}>☑️ All</button>
            <button type="button" className="fclear" onClick={() => setSel(new Set())}>☐ None</button>
          </div>
          <div className="owl-copy-list" style={{ display: 'grid', gap: 4, maxHeight: '50vh', overflow: 'auto' }}>
            {order.map((r: any) => (
              <label key={r.id} className="mini-tick" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="checkbox" checked={sel.has(String(r.id))} onChange={() => flip(String(r.id))} aria-label={r.title} />
                <span style={{ flex: 1 }}>{r.title}{r.from ? <small className="mu"> · {fmtTime(r.from)}{r.to ? `–${fmtTime(r.to)}` : ''}</small> : null}</span>
                {have.has(name(r)) ? <small className="mu">{to === 'scho' ? '🦉' : to === 'scha' ? '✨' : to === 'schos' || to === 'schsn' ? '🌙' : to === 'scht' ? '⏱️' : '💪'} already here</small> : null}
              </label>
            ))}
          </div>
          <div className="modal-act">
            <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" className="btn" disabled={!sel.size} onClick={copy}>📋 Copy {sel.size} activit{sel.size === 1 ? 'y' : 'ies'}</button>
          </div>
        </Popup>
      ) : null}
    </>
  );
}

/**
 * ✨ Ideal schedule (all): each activity once (matched by name across the ideal lists), with its schedule-specific
 * start and end times to set side by side. A time set for a list that doesn't have the activity yet
 * adds it there (copied from another one, with that time).
 */
type IdealK = 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht';
const BOTH_COLS: [IdealK, string, string, string][] = [['schi', 'ib-early', '🌅 Early morning', 'early-morning'], ['scho', 'ib-owl', '🦉 Night owl', 'night-owl'], ['scha', 'ib-asst', '✨ Assisted', 'assisted'], ['schs', 'ib-self', '💪 Self-dependent', 'self-dependent'], ['schos', 'ib-owlself', '🦉 Night owl (self-dependent)', 'night-owl self-dependent'], ['schsn', 'ib-shiftself', '🌙 Night shift (self-dependent)', 'night-shift self-dependent'], ['scht', 'ib-temp', '⏱️ Temporary', 'temporary']];
export function IdealBothTimes({ mine = () => true }: { mine?: (r: any) => boolean }) {
  const { list, patch, add } = useStore();
  const key = (r: any) => String(r.title || '').trim().toLowerCase();
  const lists = Object.fromEntries(BOTH_COLS.map(([k]) => [k, list(k).filter((r: any) => key(r) && mine(r))])) as Record<IdealK, any[]>;
  const names = [...new Set(BOTH_COLS.flatMap(([k]) => lists[k].map(key)))];
  const rows = names.map((n) => ({ n, by: Object.fromEntries(BOTH_COLS.map(([k]) => [k, lists[k].find((r: any) => key(r) === n)])) as Record<IdealK, any> }))
    .map((x) => ({ ...x, any: BOTH_COLS.map(([k]) => x.by[k]).find(Boolean) }))
    .sort((a, b) => String(a.any?.from || '99').localeCompare(String(b.any?.from || '99')));
  const set = (k: IdealK, row: any, other: any, f: 'from' | 'to', v: string) => {
    if (row) { if ((row[f] || '') !== v) patch(k, row.id, { [f]: v, edited: new Date().toISOString() }); return; }
    if (!v || !other) return;
    // not in this list yet: added, as another list has it, at this time
    const { id: _id, done: _d, missed: _m, ticks: _t, times: _tm, skip: _s, edited: _e, stepsOf: _so, isHab: _h, ...rest } = other;
    add(k, { ...rest, id: Date.now(), sub: untick(other.sub), from: f === 'from' ? v : '', to: f === 'to' ? v : '', created: new Date().toISOString() });
  };
  const cell = (k: IdealK, row: any, other: any, f: 'from' | 'to', label: string) => (
    <td><input type="time" key={`${k}-${row?.id || 'new'}-${row?.[f] || ''}`} defaultValue={row?.[f] || ''} aria-label={label} className={row ? (row.off ? 'ib-dim' : '') : 'ib-new'} title={row ? undefined : 'Not in this schedule yet: setting a time adds it'}
      onBlur={(e) => set(k, row, other, f, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} /></td>
  );
  // ℹ️ More info is specific to each schedule: set it here per schedule, like its times
  const setInfo = (k: IdealK, row: any, other: any, name: string, w: string, v: string) => {
    const text = v.trim();
    if (row) { if ((row.moreInfo || '') !== text) patch(k, row.id, { moreInfo: text, edited: new Date().toISOString() }); return; }
    if (!text || !other) return;
    const { id: _id, done: _d, missed: _m, ticks: _t, times: _tm, skip: _s, edited: _e, stepsOf: _so, isHab: _h, off: _o, ...rest } = other;
    add(k, { ...rest, id: Date.now(), sub: untick(other.sub), moreInfo: text, created: new Date().toISOString() });
  };
  const infoCell = (k: IdealK, row: any, other: any, name: string, w: string) => (
    <td><textarea rows={1} key={`${k}-${row?.id || 'new'}-mi`} defaultValue={row?.moreInfo || ''} placeholder="More info…" aria-label={`${name}: ${w} more info`} className={'ib-more' + (row ? (row.off ? ' ib-dim' : '') : ' ib-new')}
      title={row ? undefined : 'Not in this schedule yet: writing more info adds it'}
      onBlur={(e) => setInfo(k, row, other, name, w, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); (e.target as HTMLTextAreaElement).blur(); } }} /></td>
  );
  const span = (r: any) => (r?.from && r?.to ? fmtSpan(spanMins(r.from, r.to)) : '');
  // ⏸️ on / off in each schedule: off keeps it (and its times) but leaves it out of that schedule; on for one it isn't
  // in yet adds it there, at another one's times
  const onIn = (row: any) => !!row && !row.off;
  const flip = (k: IdealK, row: any, other: any, on: boolean) => {
    if (row) { patch(k, row.id, { off: !on, edited: new Date().toISOString() }); return; }
    if (!on || !other) return;
    const { id: _id, done: _d, missed: _m, ticks: _t, times: _tm, skip: _s, edited: _e, stepsOf: _so, isHab: _h, off: _o, ...rest } = other;
    add(k, { ...rest, id: Date.now(), sub: untick(other.sub), created: new Date().toISOString() });
  };
  const tog = (k: IdealK, row: any, other: any, label: string) => (
    <td className="ib-on"><label className="ib-switch" title={onIn(row) ? 'On: in this schedule (untick to leave it out)' : 'Off: not in this schedule (tick to put it in)'}>
      <input type="checkbox" checked={onIn(row)} aria-label={label} onChange={(e) => flip(k, row, other, e.target.checked)} /> {onIn(row) ? 'On' : 'Off'}</label></td>
  );
  return (
    <>
      <Hint>Every activity of your ideal schedules, once each, with its start and end time and ℹ️ More info on an 🌅 early-morning day, a 🦉 night-owl day, an ✨ assisted day (when someone helps you), a 💪 self-dependent day (no help), a 🦉 night-owl self-dependent day, a 🌙 night-shift self-dependent day and an ⏱️ temporary day. Change them here; a time or more info set where the activity isn’t yet adds it to that schedule. Each schedule has its own More info, shown below Notes in its 📋 Activities list. Turn one Off for a schedule to leave it out of that schedule (its times are kept for when you turn it On again).</Hint>
      {rows.length ? (
        <div className="card tw">
          <table className="ideal-both" data-resize-key="ideal-both">
            <thead>
              <tr><th rowSpan={2}>Activity</th>{BOTH_COLS.map(([k, c, l]) => <th key={k} colSpan={5} className={c}>{l}</th>)}</tr>
              <tr>{BOTH_COLS.map(([k, c]) => <Fragment key={k}><th className={c}>On?</th><th className={c}>Start</th><th className={c}>End</th><th className={c}>⏱️</th><th className={c}>ℹ️ More info</th></Fragment>)}</tr>
            </thead>
            <tbody>
              {rows.map(({ n, by, any }) => {
                const name = any.title;
                return (
                  <tr key={n} className={(onIn(by.schi) ? '' : ' ib-off-e') + (onIn(by.scho) ? '' : ' ib-off-o') + (onIn(by.scha) ? '' : ' ib-off-a') + (onIn(by.schs) ? '' : ' ib-off-s') + (onIn(by.schos) ? '' : ' ib-off-os') + (onIn(by.schsn) ? '' : ' ib-off-shiftself') + (onIn(by.scht) ? '' : ' ib-off-temp')}>
                    <th scope="row">{any.photo ? <AttImg att={any.photo} alt="" className="logo" /> : null} {name}</th>
                    {BOTH_COLS.map(([k, , , w]) => { const row = by[k], other = BOTH_COLS.map(([o]) => (o === k ? null : by[o])).find(Boolean); return <Fragment key={k}>{tog(k, row, other, `${name}: in ${w.replace('-', ' ')}`)}{cell(k, row, other, 'from', `${name}: ${w} start`)}{cell(k, row, other, 'to', `${name}: ${w} end`)}<td className="mu">{span(row)}</td>{infoCell(k, row, other, name, w)}</Fragment>; })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <Empty>No activities in any ideal schedule yet.</Empty>}
    </>
  );
}

function ScheduleReminderSettings() {
  const { S, patchProfile, readOnly } = useStore();
  const prof = S.prof || {};
  const scheduleOn = remOn(prof, activeSched(prof));
  const personalOn = scheduleOn && prof.remSchedulePersonal !== 'off';
  const workOn = scheduleOn && prof.remScheduleWork !== 'off';
  const setReminder = (mode: 'all' | 'personal' | 'work', enabled: boolean) => {
    const personal = mode === 'work' ? personalOn : enabled;
    const work = mode === 'personal' ? workOn : enabled;
    const enabledForEither = personal || work;
    patchProfile({
      remSchi: enabledForEither ? 'on' : 'off',
      remSchedulePersonal: personal || !enabledForEither ? 'on' : 'off',
      remScheduleWork: work || !enabledForEither ? 'on' : 'off',
    });
  };
  return (
    <Card title="🔔 Schedule reminders">
      <div className="rem-kinds" role="group" aria-label="Schedule reminders">
        {([['all', 'All', personalOn && workOn], ['personal', 'Personal mode', personalOn], ['work', 'Work mode', workOn]] as const).map(([mode, label, checked]) => (
          <label key={mode} className="toggle">
            <input type="checkbox" role="switch" checked={checked} disabled={readOnly} onChange={(event) => setReminder(mode, event.target.checked)} />
            <span className="sw" aria-hidden="true" />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </Card>
  );
}

const scheduleOpeningView = (value: unknown) => value === 'day' || value === 'list' ? value : undefined;

function ScheduleOpeningViewSettings() {
  const { S, patchProfile, readOnly } = useStore();
  const selected = scheduleOpeningView(S.prof?.scheduleOpeningView) ?? 'day';
  return (
    <Card title="Which view to open">
      <div className="vtog" role="group" aria-label="Schedule opening view">
        {([['day', 'Day view'], ['list', 'Activities view']] as const).map(([view, label]) => (
          <button key={view} type="button" className={selected === view ? 'on' : ''}
            aria-pressed={selected === view} disabled={readOnly} onClick={() => patchProfile({ scheduleOpeningView: view })}>
            {label}
          </button>
        ))}
      </div>
    </Card>
  );
}

function ScheduleFoldSettings() {
  const { S, patchProfile, readOnly } = useStore();
  const selected = S.prof?.scheduleFoldDefault === 'collapse' ? 'collapse' : 'expand';
  return <Card title="Default sub-activity action">
    <div className="vtog" role="group" aria-label="Default sub-activity action">
      {([['collapse', 'Collapse all'], ['expand', 'Expand all']] as const).map(([value, label]) => (
        <button key={value} type="button" className={selected === value ? 'on' : ''}
          aria-pressed={selected === value} disabled={readOnly} onClick={() => patchProfile({ scheduleFoldDefault: value })}>
          {label}
        </button>
      ))}
    </div>
  </Card>;
}

/** ⚙️ Schedule › Settings: which ideal schedule is on; Today and Tomorrow follow it. */
export function ScheduleSettings() {
  const { S, setKey } = useStore();
  const on = S.prof?.schedOn === 'owl' ? 'owl' : S.prof?.schedOn === 'assist' ? 'assist' : S.prof?.schedOn === 'self' ? 'self' : S.prof?.schedOn === 'owlself' ? 'owlself' : S.prof?.schedOn === 'shiftself' ? 'shiftself' : S.prof?.schedOn === 'temp' ? 'temp' : 'early';
  const pick = (v: 'early' | 'owl' | 'assist' | 'self' | 'owlself' | 'shiftself' | 'temp') => setKey('prof', { ...(S.prof || {}), schedOn: v });
  return (
    <>
      <Card title="⚙️ Which schedule is on?">
        <p className="mu" style={{ margin: '0 0 8px', fontSize: 13 }}>📅 Today’s and 🌅 Tomorrow’s schedule, its reminders and Now / Up next follow the one that’s on.</p>
        {HIDDEN_SCHED_ON.has(S.prof?.schedOn ?? 'early') ? <p className="mu" style={{ margin: '0 0 8px', fontSize: 13 }}>Your saved schedule is still in use; pick one below to change it.</p> : null}
        {([['early', '🌅 Early bird', 'Ideal schedule (early morning)'], ['owl', '🦉 Night owl', 'Ideal schedule (night owl)'], ['assist', '🤝 Assisted', 'Ideal schedule (early morning) (assisted)'], ['self', '💪 Self-dependent', 'Ideal schedule (early morning) (self-dependent)'], ['owlself', '🦉 Night owl, self-dependent', 'Ideal schedule (night owl) (self-dependent)'], ['shiftself', '🌙 Night shift, self-dependent', 'Ideal schedule (night shift) (self-dependent)'], ['temp', '⏱️ Temporary', 'Temporary schedule']] as const).filter(([v]) => !HIDDEN_SCHED_ON.has(v)).map(([v, l, d]) => (
          <label key={v} className="mini-tick" style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '8px 0' }}>
            <input type="radio" name="sched-on" value={v} checked={on === v} onChange={() => pick(v)} /> <b>{l}</b> <small className="mu">· {d}</small>
          </label>
        ))}
      </Card>
      <ScheduleOpeningViewSettings />
      <ScheduleFoldSettings />
      <ScheduleReminderSettings />
    </>
  );
}

type ScheduleOwner = { key: string; label: string; match: (row: any) => boolean };

function WorkScheduleActivities({ ids, schedule, date, label }: { ids: Set<string>; schedule?: { id: number; name: string }; date?: string; label?: string }) {
  const { S, list, patch, readOnly } = useStore();
  const compactToday = useCompactTodaySchedule(date === today());
  const editActivity = useRef<(row: any) => void>(() => {});
  const selectedId = schedule ? String(schedule.id) : undefined;
  const [view, setView] = useState<'activities' | 'day'>(() => scheduleOpeningView(S.prof?.scheduleOpeningView) === 'day' ? 'day' : 'activities');
  const matches = (row: any) => ids.has(String(row.scheduleId)) && (!selectedId || String(row.scheduleId) === selectedId);
  const title = schedule?.name ?? 'Work schedules';
  const isDayView = !!date;
  const workTick = useSchTick('workScheduleActivity');
  const fillActivity = useActivityFill('workScheduleActivity', 'title');
  const sunMarks = useSunMarks(date || today());
  const orderOnDate = date ? dayStartOf(list('workScheduleActivity').filter((r: any) => matches(r) && occursOn(r, date)).map((r: any) => onDay(r, date)), '04:00') : undefined;

  if (isDayView) {
    // Today/Tomorrow view for the selected work schedule
    const dayActivities = list('workScheduleActivity').filter((r: any) => matches(r) && occursOn(r, date!)).map((r: any) => onDay(r, date!));
    const total = fmtSpan(dayActivities.reduce((a: number, x: any) => a + spanMins(x.from, x.to), 0));
    return (
      <>
        <div className="vtog" role="group" aria-label="Schedule view" style={{ marginBottom: 8 }}>
          <button type="button" className={view === 'activities' ? 'on' : ''} aria-pressed={view === 'activities'} onClick={() => setView('activities')}>📋 Activities</button>
          <button type="button" className={view === 'day' ? 'on' : ''} aria-pressed={view === 'day'} onClick={() => setView('day')}>🕒 Day</button>
        </div>
        <p className="mu" style={{ margin: '0 0 10px' }}>⏱️ Total time {label}: <b style={{ color: 'var(--tx)' }}>{total || '0 min (0 hr)'}</b> across {dayActivities.length} activit{dayActivities.length === 1 ? 'y' : 'ies'}</p>
        {view === 'day' ? (
          <DayTimeline key={selectedId ?? 'all'} k="workScheduleActivity" only={matches} fixed={date} printTitle={`${label === 'today' ? 'Today' : 'Tomorrow'}’s schedule`} editor={{}} />
        ) : (
          <Crud
            key={`${selectedId ?? 'all'}-${label}`}
            k="workScheduleActivity"
            controller={(api) => { editActivity.current = api.edit; }}
            rowAct={date === today() && !readOnly ? (row) => <ScheduleEditButton row={row} onEdit={() => editActivity.current(row)} /> : undefined}
            filter={(r) => matches(r) && occursOn(r, date!) && !skippedOn(r, date!)}
            defaults={selectedId ? { share: 'Work', scheduleId: selectedId } : undefined}
            noAdd={!selectedId}
            editable
            editInName
            freeze
            confirmDelete="activity"
            empty={schedule ? `Nothing in ${schedule.name}’s schedule for ${label}.` : `Nothing in your schedule for ${label}.`}
            printRows={(rows) => printSchedule(rows, `${label === 'today' ? 'Today' : 'Tomorrow'}’s schedule`, date!)}
            timeMarks={sunMarks} timeSection={(row) => scheduleTimeSection(row, S.prof?.dayHorizon)}
            asOf={{ view: (r: any) => onDay(r, date!), save: (r: any, changes: Record<string, any>) => patch('workScheduleActivity', r.id, changes) }}
            timeOrder={{ field: 'from', start: orderOnDate }}
            doneTick={label === 'today' ? workTick : undefined}
            lockTicks={label !== 'today'}
            line={(r: any) => <><SchLine r={r} />{compactToday ? null : <span className="daytime-line"><DayTimeCell k="workScheduleActivity" r={r} date={date!} /></span>}</>}
            hideCols={['rec', 'days', 'start', 'from', 'to', ...(compactToday ? ['minDur'] : [])]}
            nowLine={label === 'today' ? 'from' : undefined}
            extra={compactToday ? [DURATION_COL[1]] : [{ l: label === 'today' ? 'Today\'s time' : 'Tomorrow\'s time', ic: '⏰', after: 'title', cell: (x: any) => <DayTimeCell k="workScheduleActivity" r={x} date={date!} /> }, DURATION_COL[1]]}
          />
        )}
      </>
    );
  }

  return <>
    <div className="vtog" role="group" aria-label="Schedule view" style={{ marginBottom: 8 }}>
      <button type="button" className={view === 'activities' ? 'on' : ''} aria-pressed={view === 'activities'} onClick={() => setView('activities')}>📋 Activities</button>
      <button type="button" className={view === 'day' ? 'on' : ''} aria-pressed={view === 'day'} onClick={() => setView('day')}>🕒 Day</button>
    </div>
    {view === 'day' ? <DayTimeline key={selectedId ?? 'all'} k="workScheduleActivity" only={matches} printTitle={title} editor={{}} /> : <Crud
    key={selectedId ?? 'all'}
    k="workScheduleActivity"
    onAdded={fillActivity.onAdded}
    filter={matches}
    defaults={selectedId ? { share: 'Work', scheduleId: selectedId } : undefined}
    noAdd={!selectedId}
    editable
    editInName
    freeze
    confirmDelete="activity"
    empty={schedule ? 'No activities in this schedule yet.' : 'No activities in custom schedules yet.'}
    printRows={(rows) => printSchedule(rows, title, '', true)}
    extra={DURATION_COL}
    />}
  </>;
}

function WorkSchedule({ owner }: { owner: ScheduleOwner }) {
  const { S, list, add, patch, del, patchProfile, transaction, readOnly } = useStore();
  const workMode = useScope() === 'work';
  const ctx = useContext(WorkScheduleCtx);
  const [formMode, setFormMode] = useState<'create' | 'rename' | 'duplicate' | null>(null);
  const [name, setName] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const schedules = list('workSchedule').filter((row) => row.owner === owner.key);
  const selected = ctx?.selectedId && schedules.some((s) => String(s.id) === ctx.selectedId) ? ctx.selectedId : 'all';
  const schedule = schedules.find((row) => String(row.id) === selected);
  const active = schedule ? selected : selected === 'settings' ? 'settings' : 'all';
  const ids = new Set(schedules.map((row) => String(row.id)));
  const deleting = deletingId ? schedules.find((row) => String(row.id) === deletingId) : undefined;
  const deletingActivities = deleting
    ? list('workScheduleActivity').filter((row) => String(row.scheduleId) === deletingId)
    : [];
  const deleteTab = () => {
    if (!workMode || readOnly || !deleting) return;
    const remove = () => {
      deletingActivities.forEach((row) => del('workScheduleActivity', row.id));
      del('workSchedule', deleting.id);
      const activeSchedules = S.prof?.activeWorkSchedules;
      if (String(activeSchedules?.[owner.key]) === deletingId) {
        const next = { ...activeSchedules };
        delete next[owner.key];
        patchProfile({ activeWorkSchedules: next });
      }
    };
    if (transaction) transaction(remove); else remove();
    if (selected === deletingId) handleSelect('all');
    setDeletingId(null);
  };
  const handleSelect = (id: string) => {
    ctx?.setSelectedId(id);
  };
  const openForm = (mode: 'create' | 'rename' | 'duplicate') => {
    if (mode === 'duplicate' && schedule) {
      const base = `${schedule.name} copy`;
      const names = new Set(schedules.map((row) => row.name.toLowerCase()));
      let title = base;
      for (let suffix = 2; names.has(title.toLowerCase()); suffix++) title = `${base} ${suffix}`;
      setName(title);
    } else {
      setName(mode === 'rename' ? schedule?.name ?? '' : '');
    }
    setError('');
    setFormMode(mode);
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (readOnly || !formMode || (formMode !== 'create' && (!workMode || !schedule))) return;
    const title = name.trim();
    if (!title) return;
    const duplicate = schedules.some((row) =>
      (formMode !== 'rename' || row.id !== schedule?.id) && row.name.toLowerCase() === title.toLowerCase());
    if (duplicate || ['all', 'settings'].includes(title.toLowerCase())) {
      setError('Choose a different schedule name.');
      return;
    }
    if (formMode === 'rename') {
      if (schedule.name !== title) patch('workSchedule', schedule.id, { name: title, edited: new Date().toISOString() });
    } else {
      const scheduleIds = new Set(list('workSchedule').map((row) => String(row.id)));
      let id = Date.now();
      while (scheduleIds.has(String(id))) id++;
      const created = new Date().toISOString();
      const activities = formMode === 'duplicate' ? list('workScheduleActivity') : [];
      const activityIds = new Set(activities.map((row) => String(row.id)));
      const copy = () => {
        add('workSchedule', { id, owner: owner.key, name: title, share: 'Work', created });
        let activityId = id;
        for (const row of activities) {
          if (String(row.scheduleId) !== String(schedule?.id)) continue;
          while (activityIds.has(String(activityId))) activityId++;
          const { done, missed, ticks, times, skip, edited, ...details } = row;
          add('workScheduleActivity', { ...details, id: activityId++, scheduleId: String(id), sub: untick(row.sub), created });
        }
      };
      if (transaction) transaction(copy); else copy();
      handleSelect(String(id));
    }
    setFormMode(null);
  };
  const tabs = [['all', 'All'], ...schedules.map((row) => [String(row.id), row.name]), ['settings', '⚙️ Settings']];
  const legacy = !workMode && SCHED_KEYS.some((k) => k !== 'sch' && list(k).some(owner.match));

  return (
    <>
      <div className="sub sched-which" role="tablist" aria-label="Which schedule">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={active === id} className={active === id ? 'on' : ''} onClick={() => handleSelect(id)}>{label}</button>
        ))}
        {readOnly ? null : <button type="button" onClick={() => openForm('create')}>＋ New schedule tab</button>}
      </div>
      {workMode && schedule && !readOnly ? <div className="lbar"><button type="button" className="fclear" onClick={() => openForm('rename')}>✏️ Rename tab</button>
        <button type="button" className="fclear" onClick={() => openForm('duplicate')}>📋 Duplicate tab</button>
        <button type="button" className="fclear" onClick={() => setDeletingId(String(schedule.id))}>🗑️ Delete tab</button>
      </div> : null}
      {active === 'settings' ? <ScheduleSettings /> : <>
        {active === 'all' && legacy ? <IdealBothTimes mine={owner.match} /> : null}
        {(!legacy || ids.size > 0) ? <WorkScheduleActivities ids={ids} schedule={schedule} /> : null}
      </>}
      {workMode && deleting && !readOnly ? <Popup title="Delete schedule tab?" onClose={() => setDeletingId(null)}>
        <p>Delete “{deleting.name}”{deletingActivities.length ? ` and its ${deletingActivities.length} ${deletingActivities.length === 1 ? 'activity' : 'activities'}` : ''}? You can restore the schedule from Deleted items.</p>
        <div className="modal-act">
          <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} autoFocus onClick={() => setDeletingId(null)}>Cancel</button>
          <button type="button" className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={deleteTab}>Delete tab</button>
        </div>
      </Popup> : null}
      {formMode && !readOnly && (formMode === 'create' || workMode) ? <Popup title={formMode === 'rename' ? 'Rename schedule tab' : formMode === 'duplicate' ? 'Duplicate schedule tab' : 'New schedule tab'} onClose={() => setFormMode(null)}>
        <form onSubmit={save}>
          <label>Schedule name<input autoFocus required value={name} onChange={(event) => { setName(event.target.value); setError(''); }} /></label>
          {error ? <p role="alert">{error}</p> : null}
          <button className="btn" type="submit">{formMode === 'rename' ? 'Save name' : formMode === 'duplicate' ? 'Duplicate tab' : 'Create tab'}</button>
        </form>
      </Popup> : null}
    </>
  );
}

export function ScheduleIdeal() {
  const { S } = useStore();
  return <ScheduleFoldProvider preference={S.prof?.scheduleFoldDefault}><ScheduleIdealContent /></ScheduleFoldProvider>;
}

function ScheduleIdealContent() {
  const [hiddenWorkSchedules, setHiddenWorkSchedules] = useState<Set<string>>(() => new Set());
  const { S, list, patch, readOnly } = useStore();
  const scope = useScope();
  const workMode = scope === 'work';
  const actFill = useActivityFill('schi', 'title');
  const navTo = useContext(NavCtx);
  const sameSteps = useSameSteps('schi');
  const schTick = useSchTick('schi');
  // a business's activity is Work (charts and the Personal / Work switch use it)
  // older activities have no Related to: a business's one counts as Work
  const workIfBiz = (r: any, k = 'schi') => { if (r.share === 'Work' && r.cat !== 'Work') patch(k, r.id, { cat: 'Work' }); };
  // 🦉 the night-owl ideal schedule: its own list, with the same tools
  const actFillO = useActivityFill('scho', 'title');
  const sameStepsO = useSameSteps('scho');
  const schTickO = useSchTick('scho');
  const dvO = useScheduleDays('scho', '');
  const pastO = usePastDay('scho', dvO.date);
  // ✨ the assisted ideal schedule (a day when someone helps): its own list too
  const actFillA = useActivityFill('scha', 'title');
  const sameStepsA = useSameSteps('scha');
  const schTickA = useSchTick('scha');
  const dvA = useScheduleDays('scha', '');
  const pastA = usePastDay('scha', dvA.date);
  // 💪 the self-dependent ideal schedule (a day with no help): its own list too
  const actFillS = useActivityFill('schs', 'title');
  const sameStepsS = useSameSteps('schs');
  const schTickS = useSchTick('schs');
  const dvS = useScheduleDays('schs', '');
  const pastS = usePastDay('schs', dvS.date);
  // 🌙 the night-owl self-dependent ideal schedule (a late day with no help): its own list too
  const actFillN = useActivityFill('schos', 'title');
  const sameStepsN = useSameSteps('schos');
  const schTickN = useSchTick('schos');
  const dvN = useScheduleDays('schos', '');
  const pastN = usePastDay('schos', dvN.date);
  // 🌙 a separate night-shift self-dependent schedule
  const actFillShift = useActivityFill('schsn', 'title');
  const sameStepsShift = useSameSteps('schsn');
  const schTickShift = useSchTick('schsn');
  const dvShift = useScheduleDays('schsn', '');
  const pastShift = usePastDay('schsn', dvShift.date);
  // ⏱️ temporary schedule: its own activities and times
  const actFillT = useActivityFill('scht', 'title');
  const sameStepsT = useSameSteps('scht');
  const schTickT = useSchTick('scht');
  const dvT = useScheduleDays('scht', '');
  const pastT = usePastDay('scht', dvT.date);
  // 💼 linked to a business or job: work (or both, when it says Both), never on 👤 Personal alone, whatever Related to says
  const sideOf = scheduleSide;
  const ideal = useIdealLink();
  const syncLinked = useSyncLinked();
  const activityEditors = {
    schi: [actFill, sameSteps],
    scho: [actFillO, sameStepsO],
    scha: [actFillA, sameStepsA],
    schs: [actFillS, sameStepsS],
    schos: [actFillN, sameStepsN],
    schsn: [actFillShift, sameStepsShift],
    scht: [actFillT, sameStepsT],
  } as const;
  const activityEditor = (k: keyof typeof IDEAL_NAME): ScheduleActivityEditor => {
    const [fill, steps] = activityEditors[k];
    return {
      prepEdit: k === 'schi' ? ideal.prepIdeal : undefined,
      onChange: fill.onChange,
      onEdited: (before, row) => {
        workIfBiz(row, k);
        steps(row);
        if (k === 'schi') {
          ideal.idealEdited(row);
          idealToAlbum(row);
          ideal.idealHabit(row);
        }
        syncLinked(k, before, row);
      },
    };
  };
  // ✨ Ideal schedule (every activity, with its repeat tabs) · 📅 Today's · 🌅 Tomorrow's: remembered in this browser
  const [personalTab, setWhichState] = useState<'ov' | 'both' | 'ideal' | 'owl' | 'assist' | 'self' | 'owlself' | 'shiftself' | 'temp' | 'today' | 'tomorrow' | 'set'>('today');
  const [workTab, setWorkTab] = useState<'both' | 'today' | 'tomorrow' | 'set'>('both');
  const [selectedWorkScheduleId, setSelectedWorkScheduleId] = useState<string | null>(null);
  const which: 'ov' | 'both' | 'ideal' | 'owl' | 'assist' | 'self' | 'owlself' | 'shiftself' | 'temp' | 'today' | 'tomorrow' | 'set' = workMode ? workTab : personalTab;
  // the tab picked here (it opens on 📅 Today's: see below)
  useEffect(() => {
    try { const w = localStorage.getItem('lifemgr-sched-day'); if (HIDDEN_SCHED_TABS.has(w || '')) setWhichState('today');
      else if (w === 'ov' || w === 'both' || w === 'assist' || w === 'self' || w === 'owlself' || w === 'shiftself' || w === 'temp' || w === 'today' || w === 'tomorrow' || w === 'set') setWhichState(w); } catch {}
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const setWhich = (w: 'ov' | 'both' | 'ideal' | 'owl' | 'assist' | 'self' | 'owlself' | 'shiftself' | 'temp' | 'today' | 'tomorrow' | 'set') => {
    if (workMode) {
      if (w === 'both' || w === 'today' || w === 'tomorrow' || w === 'set') setWorkTab(w);
      return;
    }
    setWhichState(w);
    try { localStorage.setItem('lifemgr-sched-day', w); } catch {}
  };
  const editTodayActivity = useRef<(row: any) => void>(() => {});
  const compactToday = useCompactTodaySchedule(which === 'today');
  const tomorrow = (() => { const d = new Date(); d.setDate(d.getDate() + 1); return ld(d); })();
  const date = which === 'tomorrow' ? tomorrow : today();
  const dv = useScheduleDays('schi', '');
  const past = usePastDay('schi', dv.date);
  const sunMarks = useSunMarks(which === 'ideal' ? dv.date || today() : date);
  // the day starts at your Wake up (else the first activity from 4 AM), so it isn't pushed to the end of the list
  const orderOn = (d: string, k: 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht' = 'schi') => dayStartOf(list(k).filter((r: any) => occursOn(r, d)).map((r: any) => onDay(r, d)), '04:00');
  // ✨ the ideal list: its own (ideal) times, never a day's changed ones; on All, every activity counts
  const idealOrder = dayStartOf(list('schi').filter((r: any) => !dv.date || occursOn(r, dv.date)), '04:00');
  const openingView = scheduleOpeningView(S.prof?.scheduleOpeningView);
  const [mode, setModeState] = useState<'list' | 'day' | 'an'>(openingView ?? 'day');
  useEffect(() => {
    if (openingView) { setModeState(openingView); return; }
    try { if (localStorage.getItem('lifemgr-schi-mode') === 'list') setModeState('list'); } catch {}
  }, [openingView]);
  const toNow = useRef(true);
  useEffect(() => {
    if (!toNow.current || mode !== 'day' || which !== 'today') return;
    toNow.current = false;
    const t = setTimeout(() => scrollToNow(), 350);
    return () => clearTimeout(t);
  }, [mode, which]);
  const setMode = (m: 'list' | 'day' | 'an') => { setModeState(m); try { localStorage.setItem('lifemgr-schi-mode', m); } catch {} };
  // Reset temporary navigation when leaving Schedule. The opening view preference lives in the profile.
  useEffect(() => () => { try { localStorage.setItem('lifemgr-sched-day', 'today'); localStorage.setItem('lifemgr-schi-mode', 'day'); } catch {} }, []);
  // total time of a set of activities, e.g. "480 min (8 hr)"
  const totalOf = (rs: any[]) => fmtSpan(rs.reduce((a: number, x: any) => a + spanMins(x.from, x.to), 0));
  // a tab for each active business (its own day, whatever its tab switch in Settings), besides 🗂️ All and 👤 Personal
  const bizs = list('biz').filter((b: any) => !b.status || b.status === 'Active');
  const dayTabs = (
    <div className="sub sched-which" role="tablist" aria-label="Which schedule">
      {([['ov', '🗺️ Overview'], ['both', '✨ Ideal schedule (all)'], ['ideal', '✨ Ideal schedule (early morning)'], ['owl', '🦉 Ideal schedule (night owl)'], ['assist', '✨ Ideal schedule (early morning) (assisted)'], ['self', '✨ Ideal schedule (early morning) (self-dependent)'], ['owlself', '🦉 Ideal schedule (night owl) (self-dependent)'], ['shiftself', '🌙 Ideal schedule (night shift) (self-dependent)'], ['temp', '⏱️ Temporary schedule'], ['today', '📅 Today’s schedule'], ['tomorrow', '🌅 Tomorrow’s schedule'], ['set', '⚙️ Settings']] as const).filter(([w]) => !HIDDEN_SCHED_TABS.has(w) && (!workMode || w === 'both' || w === 'today' || w === 'tomorrow' || w === 'set')).map(([w, l]) => (
        <button key={w} type="button" role="tab" aria-selected={which === w} className={which === w ? 'on' : ''} onClick={() => setWhich(w)} title={w === 'set' ? 'Which schedule is on' : w === 'both' ? 'Every activity with its early-morning and night-owl times, side by side' : w === 'ideal' ? 'Every activity, at its ideal time (an early-morning day)' : w === 'owl' ? 'Your ideal day as a night owl: its own activities and times' : w === 'assist' ? 'Your ideal early-morning day when someone helps you (a helper, cook, driver, assistant): its own activities and times' : w === 'self' ? 'Your ideal early-morning day when you do everything yourself (no help): its own activities and times' : w === 'owlself' ? 'Your ideal night-owl day when you do everything yourself (no help): its own activities and times' : w === 'shiftself' ? 'Your ideal night-shift day when you do everything yourself (no help): its own activities and times' : w === 'temp' ? 'A temporary plan with its own activities and times, selectable in ⚙️ Settings for Today’s and Tomorrow’s schedule' : fmtDate(w === 'today' ? today() : tomorrow)}>{workMode && w === 'both' ? 'All' : l}</button>
      ))}
    </div>
  );
  const modeTog = (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
    <div className="vtog" role="group" aria-label="Schedule view">
      <button type="button" className={mode === 'list' ? 'on' : ''} aria-pressed={mode === 'list'} onClick={() => setMode('list')}>📋 Activities</button>
      <button type="button" className={mode === 'day' ? 'on' : ''} aria-pressed={mode === 'day'} onClick={() => setMode('day')}>🕒 Day</button>
      <button type="button" className={mode === 'an' ? 'on' : ''} aria-pressed={mode === 'an'} onClick={() => setMode('an')}>📊 Analytics</button>
    </div>
    {which === 'today' && mode !== 'an' ? <NowBtn /> : null}
    </div>
  );
  // '*' = all activities, '' = personal ones, else a business's id
  const body = (biz: string) => {
    // 👤 Personal: Personal and Both activities; a business's tab: Work and Both ones for it
    const mine = (r: any) => biz === '*' ? !workMode || sideOf(r) !== 'Personal' : biz ? sideOf(r) !== 'Personal' && inBiz(r, biz) : sideOf(r) !== 'Work';
    const bizName = bizs.find((b: any) => String(b.id) === biz)?.name;
    const sideCols = biz === '*' ? [] : biz ? ['cat'] : ['wcat'];
    if (which === 'today' || which === 'tomorrow') {
      // 📅 the day's activities come from the schedule that's on (⚙️ Settings: ✨ early morning or 🦉 night owl)
      const tk = activeSched(S.prof), tTick = tk === 'scho' ? schTickO : tk === 'scha' ? schTickA : tk === 'schs' ? schTickS : tk === 'schos' ? schTickN : tk === 'schsn' ? schTickShift : tk === 'scht' ? schTickT : schTick;
      // 📅 that day: the ideal activities on it, each with that day's own start, end and duration
      const onIt = list(tk).filter((r: any) => mine(r) && occursOn(r, date) && !skippedOn(r, date)).map((r: any) => onDay(r, date));
      // 🗑️ removed from this day only: listed so they can come back
      const removed = list(tk).filter((r: any) => mine(r) && occursOn(r, date) && skippedOn(r, date));
      const skip = (rs: any[], on: boolean) => rs.forEach((r: any) => { const now = list(tk).find((x: any) => x.id === r.id) || r; patch(tk, now.id, { skip: withSkip(now, date, on, today()) }); });
      const moved = onIt.filter((r: any) => changedOn(list(tk).find((x: any) => x.id === r.id), date)).length;
      const label = which === 'today' ? 'today' : 'tomorrow';
      // 📊 that day's analytics, after 📋 Activities and 🕒 Day
      if (mode === 'an') return <>{dayTabs}{modeTog}<SchedAnalytics k={tk} date={date} label={`${label}’s schedule`} mine={mine} />{which === 'today' ? <ScheduleCompletion k={tk} /> : null}</>;
      return (
        <>
          {dayTabs}
          {modeTog}
          <Hint>{`The same activities as your ideal schedule${tk === 'schi' || tk === 'scho' ? '' : ` (${IDEAL_SHORT[tk]})`}, for ${label} (${fmtDate(date)}). Change a start time, end time or duration here, or ✕ remove an activity, and only ${label} changes; your ideal schedule and Activity list stay as they are. Add activities in ${tk === 'schi' || tk === 'scho' ? '✨ Ideal schedule (all)' : IDEAL_NAME[tk]}.`}</Hint>
          <div style={{ margin: '0 0 10px', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <FoldAllSubs rows={onIt} />
            {removed.length ? <span className="day-removed">🗑️ Removed from {label}: {removed.map((r: any) => <button key={r.id} type="button" className="fclear" title={`Put “${r.title}” back in ${label}’s schedule`} onClick={() => skip([r], false)}>↺ {r.title}</button>)}</span> : null}
            {/* 📋 the whole day back to the ideal schedule (its times, and the activities removed for this day): you can change it again after */}
            <button type="button" className="fclear" disabled={!moved && !removed.length} title={moved || removed.length ? `Every activity at its ideal time again, and the ${removed.length} removed one${removed.length === 1 ? '' : 's'} back, for ${label} only` : `${label[0].toUpperCase()}${label.slice(1)}’s schedule is already the same as the ideal schedule`}
              onClick={() => list(tk).forEach((r: any) => { if (mine(r) && occursOn(r, date) && (changedOn(r, date) || skippedOn(r, date))) patch(tk, r.id, { times: withDayTimes(r, date, r.from || '', r.to || '', today()), skip: withSkip(r, date, false, today()) }); })}>📋 Make same as ideal schedule{moved + removed.length ? ` (${moved + removed.length} change${moved + removed.length === 1 ? '' : 's'})` : ''}</button>
          </div>
          <p className="mu" style={{ margin: '0 0 10px' }}>⏱️ Total time {label}: <b style={{ color: 'var(--tx)' }}>{totalOf(onIt) || '0 min (0 hr)'}</b> across {onIt.length} activit{onIt.length === 1 ? 'y' : 'ies'}</p>
          {mode === 'day' ? null : <TimeBlocks date={date} label={label} />}
          {/* 🕒 that day on a 24-hour grid, with its to-dos, goals and calendar events for time blocking */}
          {mode === 'day' ? <><SunLine day={date} onSettings={() => navTo('set', 'x')} /><DayTimeline k={tk} editor={activityEditor(tk)} only={biz === '*' ? undefined : mine} fixed={date} printTitle={`${label === 'today' ? 'Today' : 'Tomorrow'}’s schedule`} /></> : <Crud
            key={`${biz}-${which}`}
            k={tk}
            printRows={(rows) => printSchedule(rows, `${label === 'today' ? 'Today' : 'Tomorrow'}’s schedule`, date)}
            tapActs
            {...(which === 'today' ? activityEditor(tk) : {})}
            controller={(api) => { editTodayActivity.current = api.edit; }}
            rowAct={which === 'today' && !readOnly ? (row) => <ScheduleEditButton row={row} onEdit={() => editTodayActivity.current(row)} /> : undefined}
            timeMarks={sunMarks} timeSection={(row) => scheduleTimeSection(row, S.prof?.dayHorizon)}
            asOf={{ view: (r: any) => onDay(r, date), save: (r: any, changes: Record<string, any>) => patch(tk, r.id, changes) }}
            timeOrder={{ field: 'from', start: orderOn(date, tk) }}
            doneTick={which === 'today' ? tTick : undefined}
            lockTicks={which !== 'today'}
            // the list view: the sentence, then that day's start, end and duration to change (the table has them as a column)
            line={(r: any) => <><SchLine r={r} />{compactToday ? null : <span className="daytime-line"><DayTimeCell k={tk} r={r} date={date} /></span>}</>}
            freeze
            noAdd
            hideCols={['rec', 'days', 'start', 'from', 'to', ...(compactToday ? ['minDur'] : []), ...sideCols]}
            nowLine={which === 'today' ? 'from' : undefined}
            empty={bizName ? `Nothing in ${bizName}’s schedule for ${label}.` : `Nothing in your schedule for ${label}.`}
            photoInTitle
            filter={(r) => mine(r) && occursOn(r, date) && !skippedOn(r, date)}
            // ✕ takes it off this day only; it stays in the ideal schedule and the Activity list
            delAs={{ label: `Remove from ${label}’s schedule (stays in the ideal schedule)`, run: (rs) => skip(rs, true) }}
            extra={compactToday ? [DURATION_COL[1]] : [{ l: which === 'today' ? 'Today’s time' : 'Tomorrow’s time', ic: '⏰', after: 'title', cell: (x: any) => <DayTimeCell k={tk} r={x} date={date} /> }, DURATION_COL[1]]}
          />}
        </>
      );
    }
    // ✨ early morning (the one Today's and Tomorrow's follow) or 🦉 night owl: the same page, each its own list
    if (which === 'owl') return owlBody(biz, mine, bizName, sideCols);
    if (which === 'assist') return owlBody(biz, mine, bizName, sideCols, 'scha');
    if (which === 'self') return owlBody(biz, mine, bizName, sideCols, 'schs');
    if (which === 'owlself') return owlBody(biz, mine, bizName, sideCols, 'schos');
    if (which === 'shiftself') return owlBody(biz, mine, bizName, sideCols, 'schsn');
    if (which === 'temp') return owlBody(biz, mine, bizName, sideCols, 'scht');
    if (which === 'ov') return <>{dayTabs}<SchedOverview mine={mine} open={setWhich} /></>;
    if (which === 'both') {
      if (!workMode) return <>{dayTabs}<IdealBothTimes mine={mine} /></>;
      const visibleIds = new Set([...workScheduleIds].filter((id) => !hiddenWorkSchedules.has(id)));
      return <>
        {dayTabs}
        {workSchedules.length ? (
          <fieldset style={{ marginBottom: 10, minInlineSize: 0 }}>
            <legend>Show schedules</legend>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 16px' }}>
              {workSchedules.map((schedule) => {
                const id = String(schedule.id);
                const owner = owners.find((owner) => owner.key === schedule.owner);
                return <label key={id} className="mini-tick" style={{ alignItems: 'flex-start', gap: 6, minWidth: 0, maxWidth: '100%', whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
                  <input type="checkbox" style={{ flexShrink: 0, marginTop: 2 }} checked={visibleIds.has(id)} onChange={(event) => {
                    const checked = event.currentTarget.checked;
                    setHiddenWorkSchedules((current) => {
                      const next = new Set(current);
                      if (checked) next.delete(id); else next.add(id);
                      return next;
                    });
                  }} />
                  <span>{schedule.name} <small className="mu">· {owner?.label}</small></span>
                </label>;
              })}
            </div>
          </fieldset>
        ) : null}
        <WorkScheduleActivities ids={visibleIds} />
      </>;
    }
    if (which === 'set') return <>{dayTabs}<ScheduleSettings /></>;
    // 💼 Work mode: Today's / Tomorrow's schedule for the selected work schedule
    if (workMode) {
      const w = which as 'both' | 'today' | 'tomorrow' | 'set';
      if (w === 'today' || w === 'tomorrow') {
        const label = w === 'today' ? 'today' : 'tomorrow';
        const date = w === 'today' ? ld(new Date()) : tomorrow;
        const selectedSchedule = list('workSchedule').find((s) => String(s.id) === selectedWorkScheduleId);
        return (
          <>
            {dayTabs}
            <WorkScheduleActivities ids={workScheduleIds} schedule={selectedSchedule} date={date} label={label} />
          </>
        );
      }
    }
    const inTab = dv.rows.filter(mine);
    return (
      <>
        {dayTabs}
        <Hint>Your schedule as you’d like it on an early-morning day, every activity at its ideal time. Today’s and Tomorrow’s schedule start from it, and you can change a day’s times there without changing this. Early-morning and night-owl times are shown side by side below. 🔗 An activity in several ideal schedules is the same activity: edit its name, photo, category, notes or sub-activities in one and the others follow (each keeps its own times).</Hint>
        <div className="lbar" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="vtog" role="group" aria-label="Schedule view">
              <button type="button" className={mode === 'list' ? 'on' : ''} aria-pressed={mode === 'list'} onClick={() => setMode('list')}>📋 Activities</button>
              <button type="button" className={mode === 'day' ? 'on' : ''} aria-pressed={mode === 'day'} onClick={() => setMode('day')}>🕒 Day</button>
      <button type="button" className={mode === 'an' ? 'on' : ''} aria-pressed={mode === 'an'} onClick={() => setMode('an')}>📊 Analytics</button>
            </div>
            {/* ⏱ Now: to the current time in the Activities list too (the Day view has its own) */}
            {mode === 'list' ? <NowBtn /> : null}
          </span>
          <RecoverIdeal />
        </div>
        {/* 🌅 sunrise and sunset: a line over the Day view (today); in the list they're lines between the activities */}
        {mode === 'day' ? <SunLine day={today()} onSettings={() => navTo('set', 'x')} /> : null}
        {mode === 'an' ? <><SchedAnalytics k="schi" label={IDEAL_NAME.schi} mine={mine} /><ScheduleCompletion k="schi" /></> : mode === 'day' ? <DayTimeline k="schi" editor={activityEditor('schi')} only={biz === '*' ? undefined : mine} printTitle={IDEAL_NAME.schi} /> : <>
        {dv.tabs}
        <div style={{ margin: '0 0 10px', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}><FoldAllSubs rows={inTab} />{past.asOf ? null : <ResetSubs k="schi" />}</div>
        <p className="mu" style={{ margin: '0 0 10px' }}>⏱️ Total time{dv.view ? ` · ${dv.label.toLowerCase()}` : ''}: <b style={{ color: 'var(--tx)' }}>{totalOf(inTab) || '0 min (0 hr)'}</b> across {inTab.length} activit{inTab.length === 1 ? 'y' : 'ies'}</p>
        {/* keyed by view (and tab) so the add form starts on that view's repeat and that tab's business */}
        <Crud
          key={`${biz}-${dv.view}`}
          k="schi"
          printRows={(rows) => printSchedule(rows, IDEAL_NAME.schi, dv.date)}
          tapActs
          // ✏️ bulk edit: tick activities, then set one field on all of them (category, times, repeat, Related to…)
          bulk={(rows, clear) => <BulkSet k="schi" rows={rows} onDone={clear} />}
          timeMarks={sunMarks} timeSection={(row) => scheduleTimeSection(row, S.prof?.dayHorizon)}
          asOf={past.asOf}
          // the day starts at your Wake up (else the first activity from 4 AM)
          timeOrder={{ field: 'from', start: idealOrder }}
          // ✓ ticking only in the Yesterday and Today tabs (the ideal list itself isn't a day)
          doneTick={dv.view === 'yesterday' ? past.doneTick : dv.view === 'today' ? schTick : undefined}
          lockTicks={dv.view !== 'yesterday' && dv.view !== 'today'}
          line={schLine}
          freeze
          // ✏️ next to the name, in the column that stays put, so it's there however wide the table gets
          editInName
          // a business's tab shows the Work category, not the life area (always Work there); 👤 Personal the other way round
          hideCols={[...(dv.hideCols || []), ...sideCols]}
          nowLine={dv.view === 'today' || !dv.view ? 'from' : undefined}
          empty={bizName ? `Nothing in ${bizName}’s ideal schedule${dv.view ? ` for ${dv.label.toLowerCase()}` : ''} yet.` : dv.view ? `Nothing in your ideal schedule for ${dv.label.toLowerCase()}.` : 'No activities in your ideal schedule yet.'}
          duplicable
          photoInTitle
          filter={(r) => !r.off && mine(r) && (!dv.filter || dv.filter(r))}
          // a business's tab starts as Related to Work (for that business); 👤 Personal as Personal
          defaults={{ ...dv.defaults, ...(biz && biz !== '*' ? { biz, cat: 'Work', share: 'Work' } : biz === '' ? { share: 'Personal' } : {}) }}
          editable
          confirmDelete="activity"
          delAs={{ label: 'Remove from this schedule (stays in the ideal schedule)', run: (rs: any[]) => rs.forEach((r: any) => patch('schi', r.id, { off: true, edited: new Date().toISOString() })) }}
          extra={DURATION_COL}
          {...activityEditor('schi')}
          onAdded={(r) => { workIfBiz(r); sameSteps(r); idealToAlbum(r); ideal.idealHabit(r); actFill.onAdded(r); }}
          onDeleted={ideal.idealGone}
        />
        {list('schi').filter((r: any) => mine(r) && r.off).length ? (
          <div className="day-removed removed-ones" style={{ margin: '8px 0' }}>
            <span>Removed ones: </span>
            {list('schi').filter((r: any) => mine(r) && r.off).map((r: any) => (
              <button key={r.id} type="button" className="fclear" title={`Put “${r.title}” back in this schedule`} onClick={() => patch('schi', r.id, { off: false, edited: new Date().toISOString() })}>↺ {r.title}</button>
            ))}
          </div>
        ) : null}
        </>}
      </>
    );
  };
  // An ideal schedule variant: its activities as a list or a day, added and changed here only
  const owlBody = (biz: string, mine: (r: any) => boolean, bizName: string | undefined, sideCols: string[], k: 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht' = 'scho') => {
    // A: an early-morning variant (✨ assisted or 💪 self-dependent); else 🦉 night owl
    // N: 🦉 night owl (self-dependent); T: ⏱️ temporary
    const T = k === 'scht', N = k === 'schos', Shift = k === 'schsn', A = k === 'scha' || k === 'schs', S_ = k === 'schs';
    const dvO_ = T ? dvT : Shift ? dvShift : N ? dvN : S_ ? dvS : A ? dvA : dvO, pastO_ = T ? pastT : Shift ? pastShift : N ? pastN : S_ ? pastS : A ? pastA : pastO, schTickO_ = T ? schTickT : Shift ? schTickShift : N ? schTickN : S_ ? schTickS : A ? schTickA : schTickO, actFillO_ = T ? actFillT : Shift ? actFillShift : N ? actFillN : S_ ? actFillS : A ? actFillA : actFillO, sameStepsO_ = T ? sameStepsT : Shift ? sameStepsShift : N ? sameStepsN : S_ ? sameStepsS : A ? sameStepsA : sameStepsO;
    const word = T ? 'temporary' : Shift ? 'night shift self-dependent' : N ? 'night-owl self-dependent' : S_ ? 'self-dependent' : 'assisted';
    const inTab = dvO_.rows.filter(mine);
    const owlOrder = dayStartOf(list(k).filter((r: any) => !dvO_.date || occursOn(r, dvO_.date)), '04:00');
    return (
      <>
        {dayTabs}
        <Hint>{T ? 'Your temporary plan: its own activities and times, kept apart from your other schedules. Copy activities from early morning or add your own, and pick it in ⚙️ Settings for Today’s and Tomorrow’s schedule.' : Shift ? 'Your separate ideal schedule for night shifts when you do everything yourself (no helper, cook, driver or assistant). It has its own activities and times, starts from your night-owl schedule when you copy it, and can be selected in ⚙️ Settings for Today’s and Tomorrow’s schedule.' : N ? 'Your ideal day as a night owl when you do everything yourself (no helper, cook, driver or assistant): the activities and times for when you sleep late, wake late and do it all on your own. It’s a plan of its own, kept apart from your other schedules; pick it in ⚙️ Settings for Today’s and Tomorrow’s schedule to follow it.' : A ? `Your ideal early-morning day ${S_ ? 'when you do everything yourself (no helper, cook, driver or assistant)' : 'when someone helps you (a helper, cook, driver or assistant does some of the work)'}: the activities and times for that day. It’s a plan of its own, kept apart from your other schedules; pick it in ⚙️ Settings for Today’s and Tomorrow’s schedule to follow it.` : 'Your ideal day as a night owl: the activities and times for when you sleep late and wake late. It’s a plan of its own, kept apart from your other schedules; pick one in ⚙️ Settings for Today’s and Tomorrow’s schedule to follow it.'}</Hint>
        <div className="lbar" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="vtog" role="group" aria-label="Schedule view">
              <button type="button" className={mode === 'list' ? 'on' : ''} aria-pressed={mode === 'list'} onClick={() => setMode('list')}>📋 Activities</button>
              <button type="button" className={mode === 'day' ? 'on' : ''} aria-pressed={mode === 'day'} onClick={() => setMode('day')}>🕒 Day</button>
      <button type="button" className={mode === 'an' ? 'on' : ''} aria-pressed={mode === 'an'} onClick={() => setMode('an')}>📊 Analytics</button>
            </div>
            {/* ⏱ Now: to the current time in the Activities list too (the Day view has its own) */}
            {mode === 'list' ? <NowBtn /> : null}
          </span>
          {activeSched(S.prof) === k ? null : <CopyToOwl to={k} />}
        </div>
        {mode === 'an' ? <><SchedAnalytics k={k} label={IDEAL_NAME[k]} mine={mine} /><ScheduleCompletion k={k} /></> : mode === 'day' ? <><SunLine day={today()} onSettings={() => navTo('set', 'x')} /><DayTimeline k={k} editor={activityEditor(k)} only={biz === '*' ? undefined : mine} printTitle={IDEAL_NAME[k]} /></> : <>
        {dvO_.tabs}
        <div style={{ margin: '0 0 10px', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}><FoldAllSubs rows={inTab} />{pastO_.asOf ? null : <ResetSubs k={k} />}</div>
        <p className="mu" style={{ margin: '0 0 10px' }}>⏱️ Total time{dvO_.view ? ` · ${dvO_.label.toLowerCase()}` : ''}: <b style={{ color: 'var(--tx)' }}>{totalOf(inTab) || '0 min (0 hr)'}</b> across {inTab.length} activit{inTab.length === 1 ? 'y' : 'ies'}</p>
        <Crud
          key={`${k}-${biz}-${dvO_.view}`}
          k={k}
          printRows={(rows) => printSchedule(rows, IDEAL_NAME[k], dvO_.date)}
          tapActs
          bulk={(rows, clear) => <BulkSet k={k} rows={rows} onDone={clear} />}
          timeMarks={sunMarks} timeSection={(row) => scheduleTimeSection(row, S.prof?.dayHorizon)}
          asOf={pastO_.asOf}
          timeOrder={{ field: 'from', start: owlOrder }}
          nowLine={dvO_.view === 'today' || !dvO_.view ? 'from' : undefined}
          doneTick={dvO_.view === 'yesterday' ? pastO_.doneTick : dvO_.view === 'today' ? schTickO_ : undefined}
          lockTicks={dvO_.view !== 'yesterday' && dvO_.view !== 'today'}
          line={schLine}
          freeze
          editInName
          hideCols={[...(dvO_.hideCols || []), ...sideCols]}
          empty={T ? (bizName ? `Nothing in ${bizName}’s temporary schedule yet.` : 'No activities in your temporary schedule yet: 📋 copy them from early morning, or ＋ add your own.') : Shift ? (bizName ? `Nothing in ${bizName}’s night-shift self-dependent schedule yet.` : 'No activities in your night-shift self-dependent schedule yet: 📋 copy them from night owl, or ＋ add your shift day on your own.') : N ? (bizName ? `Nothing in ${bizName}’s night-owl self-dependent schedule yet.` : 'No activities in your night-owl self-dependent schedule yet: 📋 copy them from night owl, or ＋ add your late day on your own.') : A ? (bizName ? `Nothing in ${bizName}’s ${word} schedule yet.` : `No activities in your ${word} schedule yet: 📋 copy them from early morning, or ＋ add your day ${S_ ? 'on your own' : 'with help'}.`) : bizName ? `Nothing in ${bizName}’s night-owl schedule yet.` : 'No activities in your night-owl schedule yet: 📋 copy them from early morning, or ＋ add your late-riser day.'}
          duplicable
          photoInTitle
          filter={(r) => !r.off && mine(r) && (!dvO_.filter || dvO_.filter(r))}
          defaults={{ ...dvO_.defaults, ...(biz && biz !== '*' ? { biz, cat: 'Work', share: 'Work' } : biz === '' ? { share: 'Personal' } : {}) }}
          editable
          confirmDelete="activity"
          delAs={{ label: 'Remove from this schedule (stays in the ideal schedule)', run: (rs: any[]) => rs.forEach((r: any) => patch(k, r.id, { off: true, edited: new Date().toISOString() })) }}
          extra={DURATION_COL}
          {...activityEditor(k)}
          onAdded={(r) => { workIfBiz(r, k); sameStepsO_(r); actFillO_.onAdded(r); }}
        />
        {list(k).filter((r: any) => mine(r) && r.off).length ? (
          <div className="day-removed removed-ones" style={{ margin: '8px 0' }}>
            <span>Removed ones: </span>
            {list(k).filter((r: any) => mine(r) && r.off).map((r: any) => (
              <button key={r.id} type="button" className="fclear" title={`Put “${r.title}” back in this schedule`} onClick={() => patch(k, r.id, { off: false, edited: new Date().toISOString() })}>↺ {r.title}</button>
            ))}
          </div>
        ) : null}
        </>}
      </>
    );
  };
  const owners: ScheduleOwner[] = scope === 'life' ? [] : [
    ...bizs.map((b): ScheduleOwner => ({
      key: `biz:${b.id}`, label: `🏢 ${b.name}`,
      match: (row) => sideOf(row) !== 'Personal' && (inBiz(row, b.id) || row.work === `biz:${b.id}`),
    })),
    ...list('wk').filter((job) => job.status !== 'Past').map((job): ScheduleOwner => ({
      key: `wk:${job.id}`, label: jobLabel(job),
      match: (row) => bizIds(row).includes(`wk:${job.id}`) || String(row.work || '') === String(job.id),
    })),
  ];
  const ownerKeys = new Set(owners.map((owner) => owner.key));
  const workSchedules = list('workSchedule').filter((row) => ownerKeys.has(row.owner));
  const workScheduleIds = new Set(workSchedules.map((row) => String(row.id)));
  const ownerTabs = owners.map((owner): [string, ReactNode] => [owner.label, <WorkSchedule key={owner.key} owner={owner} />]);
  if (workMode) return ownerTabs.length ? (
    <WorkScheduleCtx.Provider value={{ selectedId: selectedWorkScheduleId, setSelectedId: setSelectedWorkScheduleId }}>
      <Tabbed label="🗂️ All work" main={body('*')} more={ownerTabs} />
    </WorkScheduleCtx.Provider>
  ) : (
    <WorkScheduleCtx.Provider value={{ selectedId: selectedWorkScheduleId, setSelectedId: setSelectedWorkScheduleId }}>
      {body('*')}
    </WorkScheduleCtx.Provider>
  );

  return (
    <Tabbed
      // always: 🗂️ All, then 👤 Personal, then each business
      label={bizs.length ? '👤 Personal' : 'Schedule'}
      before={bizs.length ? [['🗂️ All', <Fragment key="all">{body('*')}</Fragment>]] : undefined}
      main={body(bizs.length ? '' : '*')}
      more={ownerTabs}
      // 📊 the same schedule tabs here, each with its own analytics
      analytics={<>{dayTabs}{(() => {
        const tk = activeSched(S.prof);
        if (which === 'both' || which === 'ov') return <IdealsCompare />;
        if (which === 'today' || which === 'tomorrow') return <><SchedAnalytics k={tk} date={date} label={which === 'today' ? 'today’s schedule' : 'tomorrow’s schedule'} />{which === 'today' ? <ScheduleCompletion k={tk} /> : null}</>;
        const k = which === 'owl' ? 'scho' : which === 'assist' ? 'scha' : which === 'self' ? 'schs' : which === 'owlself' ? 'schos' : which === 'shiftself' ? 'schsn' : which === 'temp' ? 'scht' : which === 'set' ? tk : 'schi';
        const hidden = k === 'schi' || k === 'scho';
        return <>{which === 'set' ? <p className="mu" style={{ margin: '0 0 8px' }}>The schedule that’s on: {hidden ? 'your saved schedule' : IDEAL_NAME[k]}</p> : null}<SchedAnalytics k={k} label={hidden ? 'Your saved schedule' : IDEAL_NAME[k]} /><ScheduleCompletion k={k} /></>;
      })()}</>}
    />
  );
}

/* ---------- Journal (rich text) ---------- */

// MARK: a comment stamped with when it was written (Words › Details sheet)
export { cleanHtml } from '@/lib/cleanHtml';

/**
 * @ in rich text, like Notion: a menu to link anything in the app (a page, a contact, a book, an expense…) or, first,
 * add a dated comment. Type to search; ↑ ↓ and Enter pick; Esc types a plain @. Returns the key handler and the menu.
 */
export function useMention(box: { current: HTMLElement | null }): [(e: { key: string; ctrlKey: boolean; metaKey: boolean; preventDefault: () => void }) => void, ReactNode, (e: { nativeEvent: Event }) => void] {
  const { list } = useStore();
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const range = useRef<Range | null>(null);
  const open = () => {
    const el = box.current, sel = window.getSelection();
    if (!el) return;
    if (!sel || !sel.rangeCount || !el.contains(sel.anchorNode)) { el.focus(); const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); sel?.removeAllRanges(); sel?.addRange(r); }
    const r = window.getSelection()!.getRangeAt(0).cloneRange();
    range.current = r;
    const e = el.getBoundingClientRect(), b = r.getBoundingClientRect?.() || e;
    setAt({ x: Math.min(b.left || e.left, window.innerWidth - 300), y: (b.bottom || e.top + 24) + 4 });
    setQ(''); setI(0);
  };
  const back = () => { const sel = window.getSelection(); box.current?.focus(); if (range.current) { sel?.removeAllRanges(); sel?.addRange(range.current); } };
  const close = (plainAt = false) => { setAt(null); back(); if (plainAt) document.execCommand('insertText', false, '@'); };
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const pages = words.length ? NAV.flatMap((n) => n.subs.map((s) => ({ n, s, name: n.subs.length > 1 ? `${n.t} › ${s.t}` : n.t }))).filter((x) => words.every((w) => x.name.toLowerCase().includes(w))).slice(0, 4) : [];
  const data = words.length ? searchData(list, words, 8) : [];
  type Opt = { key: string; icon: string; name: string; where: string; pick: () => void };
  const link = (m: string, go: string, icon: string, name: string) => {
    back();
    document.execCommand('insertHTML', false, `<a class="mention" href="#" data-m="${esc(m)}" data-go="${esc(go)}" data-n="${esc(name)}">${esc(icon)} ${esc(name)}</a>&nbsp;`);
    setAt(null);
  };
  const opts: Opt[] = [
    { key: 'stamp', icon: '💬', name: 'Dated comment', where: fmtDateTime(new Date().toISOString()), pick: () => { setAt(null); back(); if (box.current) insertStamp(box.current); } },
    ...pages.map((x) => ({ key: `p${x.n.k}${x.s.k}`, icon: x.n.i, name: x.name, where: 'Page', pick: () => link(`page:${x.n.k}`, `${x.n.k}/${x.s.k}`, x.n.i, x.name) })),
    ...data.map((d) => ({ key: `${d.k}${d.id}`, icon: d.icon, name: d.name, where: d.where, pick: () => link(`${d.k}:${d.id}`, `${d.tab}/${d.sub}`, d.icon, d.name) })),
  ];
  const onKey = (e: { key: string; ctrlKey: boolean; metaKey: boolean; preventDefault: () => void }) => {
    if (e.key !== '@' || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    open();
  };
  const menu = at ? (
    <div className="mention-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); close(true); } }}>
      <div className="mention-menu" role="dialog" aria-label="Link to" style={{ left: Math.max(8, at.x), top: Math.min(at.y, window.innerHeight - 320) }}>
        <input autoFocus value={q} placeholder="@ Link a page or anything… (or pick a dated comment)" aria-label="Search to link"
          onChange={(e) => { setQ(e.target.value); setI(0); }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') { e.preventDefault(); close(true); }
            else if (e.key === 'ArrowDown') { e.preventDefault(); setI((v) => Math.min(v + 1, opts.length - 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setI((v) => Math.max(v - 1, 0)); }
            else if (e.key === 'Enter') { e.preventDefault(); opts[i]?.pick(); }
            else if (e.key === 'Backspace' && !q) { e.preventDefault(); close(); }
          }} />
        <ul role="listbox">
          {opts.map((o, j) => (
            <li key={o.key} role="option" aria-selected={j === i} className={j === i ? 'on' : ''} onMouseEnter={() => setI(j)} onMouseDown={(e) => { e.preventDefault(); o.pick(); }}>
              <span aria-hidden="true">{o.icon}</span> <b>{o.name}</b> <span className="mu">{o.where}</span>
            </li>
          ))}
          {words.length && opts.length === 1 ? <li className="mu">Nothing called “{q}”.</li> : null}
          {!words.length ? <li className="mu">Type to search everything: pages, contacts, books, expenses…</li> : null}
        </ul>
      </div>
    </div>
  ) : null;
  // a phone's keyboard types the @ without saying which key: take it back out and open the menu
  const onInput = (e: { nativeEvent: Event }) => { if ((e.nativeEvent as InputEvent).data === '@' && !at) { document.execCommand('delete'); open(); } };
  return [onKey, menu, onInput];
}

/** 💬 Typing @ in rich text starts a comment where the cursor is, stamped "@27 Oct 2026, 5:45 pm: "; the word "comment" is selected, so you just type over it. */
export function stampOnAt(e: { key: string; ctrlKey: boolean; metaKey: boolean; preventDefault: () => void }, box: HTMLElement) {
  if (e.key !== '@' || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  insertStamp(box);
}
function insertStamp(box: HTMLElement) {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || !box.contains(sel.anchorNode)) { box.focus(); const r = document.createRange(); r.selectNodeContents(box); r.collapse(false); sel?.removeAllRanges(); sel?.addRange(r); }
  const stamp = `@${fmtDateTime(new Date().toISOString())}: `;
  document.execCommand('insertHTML', false, `<mark data-new="1">${stamp}comment</mark>&nbsp;`);
  const m = box.querySelector('mark[data-new]');
  if (!m) return;
  m.removeAttribute('data-new');
  const t = m.firstChild;
  if (t && t.nodeType === 3) { const r = document.createRange(); r.setStart(t, stamp.length); r.setEnd(t, (t.textContent || '').length); sel?.removeAllRanges(); sel?.addRange(r); }
}

export const TOOLBAR: [string, string, string, string?][] = [
  ['bold', 'B', 'Bold'], ['italic', 'I', 'Italic'], ['underline', 'U', 'Underline'], ['strikeThrough', 'S', 'Strikethrough'],
  ['formatBlock', 'H', 'Heading', 'h3'], ['insertUnorderedList', '• List', 'Bulleted list'], ['insertOrderedList', '1. List', 'Numbered list'],
  ['formatBlock', '❝', 'Quote', 'blockquote'], ['checklist', '☑ Checklist', 'Checklist'],
  // ↔ alignment and 🔠 text size
  ['justifyLeft', '⇤', 'Align left'], ['justifyCenter', '⇔', 'Align center'], ['justifyRight', '⇥', 'Align right'],
  ['fontSize', 'A−', 'Smaller text', '2'], ['fontSize', 'A', 'Normal size', '3'], ['fontSize', 'A+', 'Bigger text', '5'], ['fontSize', 'A++', 'Huge text', '6'],
  ['removeFormat', '✕ Clear', 'Clear formatting'],
];

/** Runs a toolbar button: a block format (heading / quote, again to undo), ☑ checklist, alignment or text size. */
export function runTool(cmd: string, arg?: string) {
  if (cmd === 'checklist') { makeChecklist(); return; }
  if (cmd === 'fontSize') { document.execCommand('styleWithCSS', false, 'false'); document.execCommand('fontSize', false, arg); return; }
  let a: string | undefined = undefined;
  if (arg) a = document.queryCommandValue('formatBlock').toLowerCase() === arg ? '<p>' : `<${arg}>`;
  document.execCommand(cmd, false, a);
}

/**
 * ⇥ Tab while typing in a journal / note: in a list it nests the line (Shift+Tab moves it back out); in ordinary text it
 * adds an indent (two em spaces, kept when saved) and Shift+Tab takes one away. True when it used the key.
 */
const INDENT = '\u2003\u2003';
export function tabIndent(e: { key: string; shiftKey: boolean; altKey: boolean; ctrlKey: boolean; metaKey: boolean; preventDefault: () => void }) {
  if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return false;
  const sel = window.getSelection();
  const node = sel?.anchorNode;
  const el = (node instanceof Element ? node : node?.parentElement) as HTMLElement | null;
  if (!el?.closest('[contenteditable]:not([contenteditable="false"])')) return false;
  e.preventDefault();
  if (el.closest('li')) { document.execCommand(e.shiftKey ? 'outdent' : 'indent'); return true; }
  if (!e.shiftKey) { document.execCommand('insertText', false, INDENT); return true; }
  // Shift+Tab: the indent just before the caret (or at the start of the line) comes out
  if (node && node.nodeType === 3 && sel) {
    const t = node.textContent || '', at = sel.anchorOffset;
    const where = t.slice(0, at).endsWith(INDENT) ? at - 2 : t.startsWith(INDENT) ? 0 : -1;
    if (where >= 0) { const r = document.createRange(); r.setStart(node, where); r.setEnd(node, where + 2); sel.removeAllRanges(); sel.addRange(r); document.execCommand('delete'); }
  }
  return true;
}

/** ☑ The toolbar's Checklist: turns the line(s) into a list with a tick box per item (or back into plain lines). */
export function makeChecklist() {
  const sel = window.getSelection();
  const at = (sel?.anchorNode instanceof Element ? sel.anchorNode : sel?.anchorNode?.parentElement) as HTMLElement | null;
  const inChk = at?.closest('ul[data-chk]');
  if (inChk) { document.execCommand('insertUnorderedList'); return; }
  const inUl = at?.closest('ul');
  if (!inUl) document.execCommand('insertUnorderedList');
  const s2 = window.getSelection();
  const el = (s2?.anchorNode instanceof Element ? s2.anchorNode : s2?.anchorNode?.parentElement) as HTMLElement | null;
  el?.closest('ul')?.setAttribute('data-chk', '1');
}
/** ☑ A click on a checklist item's box (its left edge) ticks / unticks it; true when it did. */
export function tickChecklistAt(e: { target: EventTarget | null; clientX: number }) {
  const li = (e.target as HTMLElement | null)?.closest?.('ul[data-chk] > li') as HTMLElement | null;
  if (!li || e.clientX - li.getBoundingClientRect().left > 26) return null;
  const list = [...(li.closest('.rt, .ed')?.querySelectorAll('ul[data-chk] > li') || [])];
  return { li, index: list.indexOf(li) };
}
/** The note's HTML with its n-th checklist item ticked / unticked. */
export function toggleChecklistItem(html: string, index: number) {
  const t = document.createElement('template');
  t.innerHTML = html;
  const li = [...t.content.querySelectorAll('ul[data-chk] > li')][index] as HTMLElement | undefined;
  if (!li) return html;
  if (li.hasAttribute('data-done')) li.removeAttribute('data-done'); else li.setAttribute('data-done', '1');
  return t.innerHTML;
}

const esc = (v: any) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
const WOTD_BLANK = '<p><b>Word</b> :- meaning</p><p><i>E.g.</i> </p>';
const wotdHtml = (w: any) => (w ? `<p><b>${esc(w.word)}</b>${w.pos ? ` <i>(${esc(w.pos)})</i>` : ''} :- ${esc(w.meaning || '')}</p><p><i>E.g.</i> ${esc(w.ex || '')}</p>` : WOTD_BLANK);
// the built-in daily template; Settings › Journal template can replace it
export const DEFAULT_JOURNAL_TEMPLATE =
  '<h2>🌅 Morning Journal</h2>' +
  '<h3>💭 What dream did I have last night?</h3><p><br></p>' +
  '<h3>📖 Word of the day</h3>' + WOTD_BLANK +
  '<h3>💬 Quote of the day</h3><blockquote>“ ” ~ </blockquote>' +
  '<h3>✨ What I want to achieve by end of today?</h3><p><br></p>' +
  '<h2>🌙 Evening Reflection</h2>' +
  '<h3>✅ What I did today?</h3><ul><li><br></li></ul>' +
  '<h3>📰 What happened today?</h3><ul><li><br></li></ul>';
/** A new entry's starting text: your template, or the built-in one. Word of the day is picked by hand, from the entry's form. */
const journalTemplate = (custom?: string) => custom || DEFAULT_JOURNAL_TEMPLATE;

/** Create the daily entry at 3:30 a.m. in the Journal time zone, or on the next open. */
export function JournalDailyScheduler() {
  const { S, add } = useStore();
  const lastCreated = useRef('');
  const entries = S.jr;
  const template = S.jrTemplate;
  const timeZone = S.prof?.timeZone;
  useEffect(() => {
    const createToday = () => {
      const now = new Date();
      const { date, started } = journalClock(now, timeZone);
      if (!started || lastCreated.current === date || entries?.some((entry: any) => entry.date === date)) return;
      lastCreated.current = date;
      add('jr', {
        id: journalDailyId(date, entries || []),
        date,
        html: journalTemplate(template),
        created: now.toISOString(),
      });
    };
    createToday();
    const timer = window.setInterval(createToday, 15000);
    return () => window.clearInterval(timer);
  }, [entries, template, timeZone, add]);
  return null;
}

/** Edit a rich-text template kept in the store under `storeKey` (the journal's daily template by default). */
/** A template's editor; it saves to the setting `storeKey`, or (with `value` / `onSave`) wherever the caller keeps it. */
// `labels`: [save button, saved note, reset button, reset note] for a sheet that isn't a template (e.g. an ingredient's notes)
export function JournalTemplateEditor({ storeKey = 'jrTemplate', def = DEFAULT_JOURNAL_TEMPLATE, ph = 'Write your daily template…', value, onSave, labels }: { storeKey?: string; def?: string; ph?: string; value?: string; onSave?: (html: string) => void; labels?: [string, string, string, string] }) {
  const { S, setKey: setStoreKey } = useStore();
  const own = onSave !== undefined;
  const setKey = (k: string, v: string) => (own ? onSave!(v) : setStoreKey(k, v));
  const ed = useRef<HTMLDivElement | null>(null);
  const [note, setNote] = useState('');
  const edRef = (el: HTMLDivElement | null) => {
    ed.current = el;
    if (el && !el.dataset.init) { el.dataset.init = '1'; el.innerHTML = cleanHtml((own ? value : S[storeKey]) || def); }
  };
  const run = (cmd: string, arg?: string) => {
    runTool(cmd, arg);
  };
  const flash = (t: string) => { setNote(t); setTimeout(() => setNote(''), 2500); };
  return (
    <>
      <div className="tb">
        {TOOLBAR.map(([cmd, label, title, arg]) => (
          <button key={title} type="button" className="tbb" data-tip={title} aria-label={title} onMouseDown={(e) => { e.preventDefault(); run(cmd, arg); }}>{label}</button>
        ))}
      </div>
      <div className={`ed rt${storeKey === 'jrTemplate' ? ' journal-content' : ''}`} ref={edRef} contentEditable suppressContentEditableWarning data-ph={ph} />
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' }}>
        <button type="button" className="btn" onClick={() => { if (ed.current) { setKey(storeKey, cleanHtml(ed.current.innerHTML)); flash(labels?.[1] || 'Template saved ✓'); } }}>{labels?.[0] || 'Save template'}</button>
        <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => { if (ed.current) ed.current.innerHTML = def; setKey(storeKey, ''); flash(labels?.[3] || 'Back to the built-in template ✓'); }}>{labels?.[2] || '↺ Reset to default'}</button>
        {note ? <span style={{ color: 'var(--ac)', fontSize: 13 }}>{note}</span> : null}
      </div>
    </>
  );
}
/** 📄 Templates for each year's notes in the calendar's All years view. */
export function YearNotesTemplates() {
  const { list, add, patch, del: remove } = useStore();
  const ts = list('yeartpl');
  const notes = list('yearnote');
  const [sel, setSel] = useState<string>(() => String((ts.find((x: any) => x.def) || ts[0])?.id ?? ''));
  const cur = ts.find((x: any) => String(x.id) === sel) || ts[0];
  const [ask, setAsk] = useState<null | 'new' | 'rename'>(null);
  const [name, setName] = useState('');
  const used = (t: any) => notes.filter((n: any) => String(n.tpl) === String(t.id)).length;
  const create = () => {
    const n = name.trim();
    if (!n) return;
    if (ask === 'rename' && cur) patch('yeartpl', cur.id, { name: n, edited: new Date().toISOString() });
    else { const id = Date.now(); add('yeartpl', { id, name: n, html: cur?.html || DEFAULT_YEAR_TEMPLATE, def: !ts.length, created: new Date().toISOString() }); setSel(String(id)); }
    setAsk(null); setName('');
  };
  return (
    <Card title="📄 Year notes templates">
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>A year’s notes start from its chosen template or the ⭐ default one.</p>
      <div className="sub" role="tablist" aria-label="Year notes templates" style={{ flexWrap: 'wrap' }}>
        {ts.map((t: any) => <button key={t.id} type="button" role="tab" aria-selected={cur?.id === t.id} className={cur?.id === t.id ? 'on' : ''} onClick={() => setSel(String(t.id))}>{t.def ? '⭐ ' : ''}{t.name} ({used(t)})</button>)}
        <button type="button" onClick={() => { setAsk('new'); setName(''); }}>＋ New template</button>
      </div>
      {ask ? (
        <div className="refadd" style={{ margin: '0 0 10px' }}>
          <input autoFocus value={name} placeholder={ask === 'new' ? 'New template’s name' : 'Template name'} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); create(); } else if (e.key === 'Escape') setAsk(null); }} />
          <button type="button" className="fclear" onClick={create}>{ask === 'new' ? 'Create' : 'Rename'}</button>
          <button type="button" className="x" aria-label="Cancel" onClick={() => setAsk(null)}>✕</button>
        </div>
      ) : null}
      {cur ? (
        <>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            {cur.def ? <span className="tag">⭐ Default</span> : <button type="button" className="fclear" onClick={() => ts.forEach((x: any) => { if (!!x.def !== (x.id === cur.id)) patch('yeartpl', x.id, { def: x.id === cur.id }); })}>⭐ Make default</button>}
            <button type="button" className="fclear" onClick={() => { setAsk('rename'); setName(cur.name); }}>✏️ Rename</button>
            {ts.length > 1 ? <button type="button" className="fclear" onClick={() => { remove('yeartpl', cur.id); notes.filter((n: any) => String(n.tpl) === String(cur.id)).forEach((n: any) => patch('yearnote', n.id, { tpl: '' })); const rest = ts.filter((x: any) => x.id !== cur.id); if (cur.def && rest[0]) patch('yeartpl', rest[0].id, { def: true }); setSel(String(rest[0]?.id ?? '')); }}>✕ Delete</button> : null}
          </div>
          <JournalTemplateEditor key={cur.id} def={DEFAULT_YEAR_TEMPLATE} value={cur.html} onSave={(html) => patch('yeartpl', cur.id, { html, edited: new Date().toISOString() })} ph="Write this template…" />
        </>
      ) : <JournalTemplateEditor key="builtin" def={DEFAULT_YEAR_TEMPLATE} value={DEFAULT_YEAR_TEMPLATE} onSave={(html) => add('yeartpl', { id: Date.now(), name: 'Year', html: html || DEFAULT_YEAR_TEMPLATE, def: true, created: new Date().toISOString() })} ph="Write this template…" />}
    </Card>
  );
}

/** 📄 Notes for one year in All years: rich text, starting from the year notes template; saved in `yearnote`. */
export function YearNotes({ year, onClose }: { year: number; onClose: () => void }) {
  const scope = useScope();
  return <Popup title={<>🗒️ {year} notes</>} onClose={onClose} expandable><YearNotesBody key={`${scope}-${year}`} year={year} done={onClose} /></Popup>;
}

/** The year's notes editor, shared by the pop-up and the full year page. */
function YearNotesBody({ year, done }: { year: number; done?: () => void }) {
  const { list, add, patch, readOnly } = useStore();
  const scope = useScope();
  const existing = list('yearnote').find((x: any) => String(x.year) === String(year) && (x.scope || 'all') === scope);
  const templates = list('yeartpl');
  const [pickTpl, setPickTpl] = useState(() => String((templates.find((t: any) => String(t.id) === String(existing?.tpl)) || templates.find((t: any) => t.def) || templates[0])?.id ?? ''));
  const [theme, setTheme] = useState(existing?.theme || '');
  const [editing, setEditing] = useState(false);
  const ed = useRef<HTMLDivElement | null>(null);
  const fromTemplate = (id: string) => {
    const t = templates.find((x: any) => String(x.id) === String(id));
    return cleanHtml(notesFromTemplate({ name: String(year) }, t?.html || DEFAULT_YEAR_TEMPLATE));
  };
  const opened = useRef('');
  const [saving, setSaving] = useState(false);
  const [wrote, setWrote] = useState(false);
  const saveTo = useRef((_: string) => {});
  saveTo.current = (html) => {
    const clean = cleanHtml(html), now = new Date().toISOString();
    if (existing) patch('yearnote', existing.id, { html: clean, tpl: pickTpl, theme, edited: now, scope });
    else add('yearnote', { id: Date.now(), year, html: clean, tpl: pickTpl, theme, scope, created: now, edited: now });
  };
  const saver = useRef(autoSaver<string>((html) => saveTo.current(html), 800, setSaving)).current;
  useEffect(() => saver.flush, [saver]);
  const changed = () => { if (ed.current) { saver.change(ed.current.innerHTML); setWrote(true); } };
  const edRef = (el: HTMLDivElement | null) => {
    ed.current = el;
    if (el && !el.dataset.init) { el.dataset.init = '1'; el.innerHTML = cleanHtml(existing?.html || fromTemplate(pickTpl)); opened.current = el.innerHTML; }
  };
  const canEdit = editing && !readOnly;
  return (
    <>
      {canEdit ? (
        <div className="tb">
          {TOOLBAR.map(([cmd, label, title, arg]) => (
            <button key={title} type="button" className="tbb" data-tip={title} aria-label={title} onMouseDown={(e) => { e.preventDefault(); runTool(cmd, arg); }}>{label}</button>
          ))}
        </div>
      ) : null}
      <div className="ed rt" ref={edRef} contentEditable={canEdit} suppressContentEditableWarning data-ph={`Write notes about ${year}…`} onInput={changed}
        onKeyDown={(e) => { if (ed.current) stampOnAt(e, ed.current); }} />
      <div className="modal-act">
        {!readOnly ? <button type="button" className="fclear" onClick={() => { if (editing) { saver.flush(); } setEditing((v) => !v); }}>{editing ? '👁️ View' : '✏️ Edit'}</button> : null}
        {canEdit && templates.length > 1 ? (
          <select aria-label="Year notes template" value={pickTpl} onChange={(e) => setPickTpl(e.target.value)} title="The template ↺ Start from template uses" style={{ width: 'auto' }}>
            {templates.map((t: any) => <option key={t.id} value={String(t.id)}>{t.def ? '⭐ ' : ''}{t.name}</option>)}
          </select>
        ) : null}
        {canEdit ? <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} title="Replace what's here with a fresh copy of the template" onClick={() => { if (ed.current) { ed.current.innerHTML = fromTemplate(pickTpl); changed(); } }}>↺ Start from template</button> : null}
        {wrote ? <span className="mu" role="status" style={{ fontSize: 13, alignSelf: 'center' }}>{saving ? 'Saving…' : '✓ Saved'}</span> : null}
        {canEdit && wrote ? <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} title="Go back to how it was when you opened it" onClick={() => { if (ed.current) { ed.current.innerHTML = opened.current; changed(); } }}>↩ Undo changes</button> : null}
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>🎨 Theme<input type="text" value={theme} disabled={!canEdit} onChange={(e) => setTheme(e.target.value)} placeholder="e.g. Consistency" style={{ width: 180 }} onBlur={() => { const clean = ed.current ? cleanHtml(ed.current.innerHTML) : ''; saveTo.current(clean); }} /></label>
        {done ? <button type="button" className="btn" onClick={() => { saver.flush(); done(); }}>Done</button> : null}
      </div>
    </>
  );
}

/** 📊 One year's reflections, worked out from what's logged: diet, relationships, goals, time, fitness and money. */
export function YearReflection({ year }: { year: number }) {
  const scoped = useScopedList();
  const yr = String(year);
  const inYear = (d: any) => String(d || '').startsWith(yr);
  const countBy = (rows: any[], key: (r: any) => string) => {
    const o: Record<string, number> = {};
    rows.forEach((r) => { const k = key(r) || '—'; o[k] = (o[k] || 0) + 1; });
    return o;
  };
  const sumBy = (rows: any[], key: (r: any) => string, n: string) => {
    const o: Record<string, number> = {};
    rows.forEach((r) => { const k = key(r) || '—'; o[k] = (o[k] || 0) + (+r[n] || 0); });
    return o;
  };

  // 🥗 Diet
  const meals = scoped('meal').filter((r: any) => inYear(r.date));
  const kcal = sumOf(meals, 'cal');
  const byHealth = countBy(meals, (m) => m.health === '🟢 Healthy' ? 'Healthy' : m.health === '🔴 Unhealthy' ? 'Unhealthy' : 'Unclassified');
  const bySource = countBy(meals, (m) => m.source || 'Not said');
  const daysWithMeals = new Set(meals.map((m: any) => m.date)).size;

  // 👥 Relationships: people whose first meeting (online or in person) was this year
  const firstMet = (c: any) => [c.metOnline, c.met].filter(Boolean).sort()[0];
  const met = scoped('con').filter((c: any) => inYear(firstMet(c)));
  const peopleLog = scoped('peopleLog').filter((r: any) => inYear(r.date));
  const meetings = scoped('mt').filter((r: any) => inYear(r.date));
  const metByMonth = countBy(met, (c) => MONTH_NAMES[Number(String(firstMet(c)).slice(5, 7)) - 1] || '—');

  // 🏔️ Goals: those started, targeted or created in this year
  const goals = scoped('goal').filter((g: any) => !g.arch && (inYear(g.by) || inYear(g.start) || inYear(g.created)));
  const goalArea = countBy(goals, (g) => String(g.area || g.wcat || '—'));

  // ⏱️ Time: tracked minutes by category
  const tt = scoped('tt').filter((r: any) => inYear(r.date));
  const mins = sumOf(tt, 'mins');
  const timeByCat = sumBy(tt, (r) => String(r.cat || '—'), 'mins');

  // 🏋️ Physical fitness
  const hday = scoped('hday').filter((r: any) => inYear(r.date));
  const stp = scoped('stp').filter((r: any) => inYear(r.date));
  const wt = scoped('wt').filter((r: any) => inYear(r.date)).sort((a: any, b: any) => String(a.date).localeCompare(String(b.date)));
  const exMinByMonth = sumBy(hday, (r) => MONTH_NAMES[Number(String(r.date).slice(5, 7)) - 1] || '—', 'exMin');
  const firstW = +(wt[0]?.w || 0), lastW = +(wt.at(-1)?.w || 0);

  // 💰 Money: the same cash-basis totals as a journal day, summed over the year
  const inc = scoped('inc').filter((r: any) => inYear(r.date));
  const exp = scoped('exp').filter((r: any) => inYear(r.date));
  const debt = scoped('debt').filter((r: any) => inYear(r.date));
  const inv = scoped('inv').filter((r: any) => inYear(r.date));
  const buds = scoped('bud'), banks = scoped('bank');
  const dates = [...new Set([...inc, ...exp, ...debt, ...inv].map((r: any) => String(r.date || r.created || '').slice(0, 10)).filter(inYear))];
  const m = { in: 0, out: 0, spent: 0, earning: 0, invested: 0, taken: 0, cleared: 0, lent: 0, donated: 0, got: 0 };
  for (const d of dates) {
    const day = dayMoney(d, { inc, exp, debt, inv, bank: banks }, (r: any) => needOrWant(r, buds));
    for (const k of Object.keys(m) as (keyof typeof m)[]) m[k] += day[k] || 0;
  }

  return (
    <div className="year-reflections">
      <Card title="🥗 Diet reflection">
        <Stats>
          <Stat l="Meals logged" v={meals.length} s={`on ${daysWithMeals} day${daysWithMeals === 1 ? '' : 's'}`} />
          <Stat l="🥦 Healthy" v={`${byHealth.Healthy || 0} / ${meals.length}`} s={meals.length ? `${Math.round(((byHealth.Healthy || 0) / meals.length) * 100)}% of meals` : undefined} />
          <Stat l="🍳 Homemade" v={`${bySource.Homemade || 0} / ${meals.length}`} s={`${bySource.Outside || 0} from outside`} />
          <Stat l="🔥 Calories a day" v={kcal ? `${Math.round(kcal / Math.max(daysWithMeals, 1)).toLocaleString('en-IN')} kcal` : '—'} />
        </Stats>
        <div className="pie-grid">
          <Pie title="🥦 Healthy vs Unhealthy" data={byHealth} mode="bar" colors={{ Healthy: 'var(--gn)', Unhealthy: 'var(--rd)', Unclassified: 'var(--mu)' }} />
          <Pie title="🍳 Homemade or outside" data={bySource} mode="bar" />
        </div>
      </Card>

      <Card title="👥 Relationship reflection">
        <Stats>
          <Stat l="👋 People met (first time)" v={met.length} />
        </Stats>
        <Pie title="🗓️ People met (first time) by month" data={metByMonth} mode="bar" />
        {met.length ? <div className="year-reflection-list"><h4>👋 People met (first time)</h4><div className="tags">{met.map((c: any) => <span key={c.id} className="tag">{c.name}</span>)}</div></div> : null}
      </Card>

      <Card title="🏔️ Goals reflection">
        <div className="pie-grid">
          <Pie title="🧭 By area" data={goalArea} mode="bar" />
        </div>
      </Card>

      <Card title="⏱️ Time reflection">
        <Pie title="🧩 By category" data={timeByCat} mode="bar" fmt={fmtMins} />
      </Card>

      <Card title="🏋️ Physical fitness reflection">
        <Stats>
          <Stat l="🛣️ Distance" v={`${Math.round(sumOf(hday, 'dist') * 10) / 10} km`} />
          <Stat l="👟 Average steps" v={stp.length ? Math.round(sumOf(stp, 'steps') / stp.length).toLocaleString('en-IN') : '—'} />
          <Stat l="⚖️ Weight" v={firstW || lastW ? `${firstW || '—'} → ${lastW || '—'} kg` : '—'} s={wt.length ? `${wt.length} weigh-in${wt.length === 1 ? '' : 's'}` : undefined} />
        </Stats>
      </Card>

      <Card title="💰 Money reflection">
        <Stats>
          <Stat l="💸 Money out" v={money(m.out)} c="var(--rd)" />
          <Stat l="💰 Money in" v={money(m.in)} c="var(--ac)" />
          <Stat l="🧾 Money spent" v={money(m.spent)} />
          <Stat l="📈 Money earned" v={money(m.earning)} />
          <Stat l="💹 Money invested" v={money(m.invested)} />
          <Stat l="🤝 Debt taken" v={money(m.taken)} />
          <Stat l="✅ Debt cleared" v={money(m.cleared)} />
        </Stats>
        <p className="mu" style={{ fontSize: 12, margin: '8px 0 0' }}>cash basis: money out = expenses + money lent + investments; debt taken is money borrowed, debt cleared is loan repayments.</p>
      </Card>
    </div>
  );
}

/** 📖 A year's page in All years: its notes and all its reflections, once clicked. */
export function YearPage({ year, onBack, onCalendar }: { year: number; onBack: () => void; onCalendar: () => void }) {
  const { list } = useStore();
  const scope = useScope();
  const note = list('yearnote').find((x: any) => String(x.year) === String(year) && (x.scope || 'all') === scope);
  const [tplOpen, setTplOpen] = useState(false);
  return (
    <div className="year-page">
      <div className="cn" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <button type="button" className="fclear" onClick={onBack}>← All years</button>
        <b style={{ fontSize: 20 }}>{year}</b>
        {note?.theme ? <span className="tag">🎨 {note.theme}</span> : null}
        <button type="button" className="fclear" onClick={onCalendar}>📅 Open {year} calendar</button>
        <button type="button" className="fclear" aria-expanded={tplOpen} onClick={() => setTplOpen((v) => !v)} style={{ marginLeft: 'auto' }}>📄 Notes templates</button>
      </div>
      {tplOpen ? <YearNotesTemplates /> : null}
      <Card title={`🗒️ ${year} notes`}><YearNotesBody key={`${scope}-${year}`} year={year} /></Card>
      <YearReflection year={year} />
    </div>
  );
}

/** 📄 Templates for each month's notes in the calendar's All months view. */
export function MonthNotesTemplates() {
  const { list, add, patch, del: remove } = useStore();
  const ts = list('monthtpl');
  const notes = list('monthnote');
  const [sel, setSel] = useState<string>(() => String((ts.find((x: any) => x.def) || ts[0])?.id ?? ''));
  const cur = ts.find((x: any) => String(x.id) === sel) || ts[0];
  const [ask, setAsk] = useState<null | 'new' | 'rename'>(null);
  const [name, setName] = useState('');
  const used = (t: any) => notes.filter((n: any) => String(n.tpl) === String(t.id)).length;
  const create = () => {
    const n = name.trim();
    if (!n) return;
    if (ask === 'rename' && cur) patch('monthtpl', cur.id, { name: n, edited: new Date().toISOString() });
    else { const id = Date.now(); add('monthtpl', { id, name: n, html: cur?.html || DEFAULT_MONTH_TEMPLATE, def: !ts.length, created: new Date().toISOString() }); setSel(String(id)); }
    setAsk(null); setName('');
  };
  return (
    <Card title="📄 Month notes templates">
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>A month’s notes start from its chosen template or the ⭐ default one.</p>
      <div className="sub" role="tablist" aria-label="Month notes templates" style={{ flexWrap: 'wrap' }}>
        {ts.map((t: any) => <button key={t.id} type="button" role="tab" aria-selected={cur?.id === t.id} className={cur?.id === t.id ? 'on' : ''} onClick={() => setSel(String(t.id))}>{t.def ? '⭐ ' : ''}{t.name} ({used(t)})</button>)}
        <button type="button" onClick={() => { setAsk('new'); setName(''); }}>＋ New template</button>
      </div>
      {ask ? (
        <div className="refadd" style={{ margin: '0 0 10px' }}>
          <input autoFocus value={name} placeholder={ask === 'new' ? 'New template’s name' : 'Template name'} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); create(); } else if (e.key === 'Escape') setAsk(null); }} />
          <button type="button" className="fclear" onClick={create}>{ask === 'new' ? 'Create' : 'Rename'}</button>
          <button type="button" className="x" aria-label="Cancel" onClick={() => setAsk(null)}>✕</button>
        </div>
      ) : null}
      {cur ? (
        <>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            {cur.def ? <span className="tag">⭐ Default</span> : <button type="button" className="fclear" onClick={() => ts.forEach((x: any) => { if (!!x.def !== (x.id === cur.id)) patch('monthtpl', x.id, { def: x.id === cur.id }); })}>⭐ Make default</button>}
            <button type="button" className="fclear" onClick={() => { setAsk('rename'); setName(cur.name); }}>✏️ Rename</button>
            {ts.length > 1 ? <button type="button" className="fclear" onClick={() => { remove('monthtpl', cur.id); notes.filter((n: any) => String(n.tpl) === String(cur.id)).forEach((n: any) => patch('monthnote', n.id, { tpl: '' })); const rest = ts.filter((x: any) => x.id !== cur.id); if (cur.def && rest[0]) patch('monthtpl', rest[0].id, { def: true }); setSel(String(rest[0]?.id ?? '')); }}>✕ Delete</button> : null}
          </div>
          <JournalTemplateEditor key={cur.id} def={DEFAULT_MONTH_TEMPLATE} value={cur.html} onSave={(html) => patch('monthtpl', cur.id, { html, edited: new Date().toISOString() })} ph="Write this template…" />
        </>
      ) : <JournalTemplateEditor key="builtin" def={DEFAULT_MONTH_TEMPLATE} value={DEFAULT_MONTH_TEMPLATE} onSave={(html) => add('monthtpl', { id: Date.now(), name: 'Month', html: html || DEFAULT_MONTH_TEMPLATE, def: true, created: new Date().toISOString() })} ph="Write this template…" />}
    </Card>
  );
}

/** 📄 Notes for one month in All months: rich text, starting from the month notes template; saved in `monthnote`. */
export function MonthNotes({ year, month, onClose }: { year: number; month: number; onClose: () => void }) {
  const scope = useScope();
  return <Popup title={<>🗒️ {MONTH_NAMES[month]} {year} notes</>} onClose={onClose} expandable><MonthNotesBody key={`${scope}-${year}-${month}`} year={year} month={month} done={onClose} /></Popup>;
}

/** The month's notes editor, shared by the pop-up and the full month page. */
function MonthNotesBody({ year, month, done }: { year: number; month: number; done?: () => void }) {
  const { list, add, patch, readOnly } = useStore();
  const scope = useScope();
  const existing = list('monthnote').find((x: any) => String(x.year) === String(year) && String(x.month) === String(month) && (x.scope || 'all') === scope);
  const templates = list('monthtpl');
  const [pickTpl, setPickTpl] = useState(() => String((templates.find((t: any) => String(t.id) === String(existing?.tpl)) || templates.find((t: any) => t.def) || templates[0])?.id ?? ''));
  const [theme, setTheme] = useState(existing?.theme || '');
  const [editing, setEditing] = useState(false);
  const ed = useRef<HTMLDivElement | null>(null);
  const fromTemplate = (id: string) => {
    const t = templates.find((x: any) => String(x.id) === String(id));
    return cleanHtml(notesFromTemplate({ name: `${MONTH_NAMES[month]} ${year}` }, t?.html || DEFAULT_MONTH_TEMPLATE));
  };
  const opened = useRef('');
  const [saving, setSaving] = useState(false);
  const [wrote, setWrote] = useState(false);
  const saveTo = useRef((_: string) => {});
  saveTo.current = (html) => {
    const clean = cleanHtml(html), now = new Date().toISOString();
    if (existing) patch('monthnote', existing.id, { html: clean, tpl: pickTpl, theme, edited: now, scope });
    else add('monthnote', { id: Date.now(), year, month, html: clean, tpl: pickTpl, theme, scope, created: now, edited: now });
  };
  const saver = useRef(autoSaver<string>((html) => saveTo.current(html), 800, setSaving)).current;
  useEffect(() => saver.flush, [saver]);
  const changed = () => { if (ed.current) { saver.change(ed.current.innerHTML); setWrote(true); } };
  const edRef = (el: HTMLDivElement | null) => {
    ed.current = el;
    if (el && !el.dataset.init) { el.dataset.init = '1'; el.innerHTML = cleanHtml(existing?.html || fromTemplate(pickTpl)); opened.current = el.innerHTML; }
  };
  const canEdit = editing && !readOnly;
  return (
    <>
      {canEdit ? (
        <div className="tb">
          {TOOLBAR.map(([cmd, label, title, arg]) => (
            <button key={title} type="button" className="tbb" data-tip={title} aria-label={title} onMouseDown={(e) => { e.preventDefault(); runTool(cmd, arg); }}>{label}</button>
          ))}
        </div>
      ) : null}
      <div className="ed rt" ref={edRef} contentEditable={canEdit} suppressContentEditableWarning data-ph={`Write notes about ${MONTH_NAMES[month]} ${year}…`} onInput={changed}
        onKeyDown={(e) => { if (ed.current) stampOnAt(e, ed.current); }} />
      <div className="modal-act">
        {!readOnly ? <button type="button" className="fclear" onClick={() => { if (editing) { saver.flush(); } setEditing((v) => !v); }}>{editing ? '👁️ View' : '✏️ Edit'}</button> : null}
        {canEdit && templates.length > 1 ? (
          <select aria-label="Month notes template" value={pickTpl} onChange={(e) => setPickTpl(e.target.value)} title="The template ↺ Start from template uses" style={{ width: 'auto' }}>
            {templates.map((t: any) => <option key={t.id} value={String(t.id)}>{t.def ? '⭐ ' : ''}{t.name}</option>)}
          </select>
        ) : null}
        {canEdit ? <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} title="Replace what's here with a fresh copy of the template" onClick={() => { if (ed.current) { ed.current.innerHTML = fromTemplate(pickTpl); changed(); } }}>↺ Start from template</button> : null}
        {wrote ? <span className="mu" role="status" style={{ fontSize: 13, alignSelf: 'center' }}>{saving ? 'Saving…' : '✓ Saved'}</span> : null}
        {canEdit && wrote ? <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} title="Go back to how it was when you opened it" onClick={() => { if (ed.current) { ed.current.innerHTML = opened.current; changed(); } }}>↩ Undo changes</button> : null}
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>Theme<input type="text" value={theme} disabled={!canEdit} onChange={(e) => setTheme(e.target.value)} placeholder="e.g. Consistency" style={{ width: 180 }} onBlur={() => { const clean = ed.current ? cleanHtml(ed.current.innerHTML) : ''; saveTo.current(clean); }} /></label>
        {done ? <button type="button" className="btn" onClick={() => { saver.flush(); done(); }}>Done</button> : null}
      </div>
    </>
  );
}

/** 📖 A month's page in All months: its notes, once clicked. */
export function MonthPage({ year, month, onBack, onCalendar }: { year: number; month: number; onBack: () => void; onCalendar: () => void }) {
  const { list } = useStore();
  const scope = useScope();
  const note = list('monthnote').find((x: any) => String(x.year) === String(year) && String(x.month) === String(month) && (x.scope || 'all') === scope);
  const [tplOpen, setTplOpen] = useState(false);
  return (
    <div className="month-page year-page">
      <div className="cn" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <button type="button" className="fclear" onClick={onBack}>← All months</button>
        <b style={{ fontSize: 20 }}>{MONTH_NAMES[month]} {year}</b>
        {note?.theme ? <span className="tag">🎨 {note.theme}</span> : null}
        <button type="button" className="fclear" onClick={onCalendar}>Open {MONTH_NAMES[month]} calendar</button>
        <button type="button" className="fclear" aria-expanded={tplOpen} onClick={() => setTplOpen((v) => !v)} style={{ marginLeft: 'auto' }}>📄 Notes templates</button>
      </div>
      {tplOpen ? <MonthNotesTemplates /> : null}
      <Card title={`🗒️ ${MONTH_NAMES[month]} ${year} notes`}><MonthNotesBody key={`${scope}-${year}-${month}`} year={year} month={month} /></Card>
    </div>
  );
}

const JR_PHOTO: Field = { n: 'photo', l: 'Today’s photo', ic: '📸', t: 'file', img: true, opt: true };

/** The journal's add / edit form: date, today's photo and the rich-text entry (new entries start from the daily template). */
/** The word typed under "Word of the day" (bold word, then " :- meaning", then an "E.g." line), if any. */
function typedWord(html: string) {
  const box = inertBox();
  box.innerHTML = html;
  const h = [...box.querySelectorAll('h3')].find((x) => /word of the day/i.test(x.textContent || ''));
  const p = h?.nextElementSibling;
  if (!p || p.tagName !== 'P') return null;
  const line = (p.textContent || '').trim();
  const word = (p.querySelector('b')?.textContent || line.split(/:-|—|:/)[0]).replace(/\(.*?\)/g, '').trim();
  if (!word || /^word\s*:-\s*meaning$/i.test(line)) return null; // the template's blank line
  const meaning = line.includes(':-') ? line.split(':-').slice(1).join(':-').trim() : '';
  const exP = p.nextElementSibling;
  const ex = exP && /^\s*e\.g\./i.test(exP.textContent || '') ? (exP.textContent || '').replace(/^\s*e\.g\.\s*/i, '').trim() : '';
  return { word, meaning: meaning === 'meaning' ? '' : meaning, ex };
}

/** The entry with one section's text replaced, adding the section if it has none. */
function withSection(html: string, heading: RegExp, title: string, body: string) {
  const box = inertBox();
  box.innerHTML = html;
  const h = [...box.querySelectorAll('h3, h2')].find((x) => heading.test(x.textContent || ''));
  if (!h) { box.insertAdjacentHTML('afterbegin', `<h3>${title}</h3>${body}`); return box.innerHTML; }
  while (h.nextElementSibling && !/^H[1-6]$/.test(h.nextElementSibling.tagName)) h.nextElementSibling.remove();
  h.insertAdjacentHTML('afterend', body);
  return box.innerHTML;
}
/** Live Todo (and goal) links for the entry's own date, preserving any handwritten plans.
 *  Each has a tick box: ticked is Completed, unticked goes back to Not started / In progress (see useJournalTicks). */
export function journalDueTasks(html: string, date: string, tasks: any[], goals: any[] = []) {
  const box = inertBox();
  box.innerHTML = html;
  box.querySelectorAll('[data-jr-due]').forEach((el) => el.remove());
  let heading = findSectionHead(box, /what i want to achieve by (?:the )?end of today/i);
  if (!heading) {
    heading = box.ownerDocument.createElement('h3');
    heading.textContent = '✨ What I want to achieve by end of today?';
    const evening = [...box.querySelectorAll('h2')].find((el) => /evening/i.test(el.textContent || ''));
    if (evening) evening.before(heading); else box.append(heading);
  }
  const due = tasks.filter((task) => !task.arch && task.due === date)
    .sort((a, b) => String(a.dueT || '').localeCompare(String(b.dueT || '')) || (a.ord ?? 1e9) - (b.ord ?? 1e9));
  const dueGoals = goals.filter((g) => !g.arch && g.by === date);
  const item = (k: 'todo' | 'goal', r: any, name: string, icon: string, after: string) => {
    const done = r.status === 'Completed' || (k === 'todo' && !r.status && !!r.done);
    const state = done ? 'done' : r.missedOn === date ? 'miss' : 'open';
    const said = state === 'done' ? 'Completed' : state === 'miss' ? 'Missed' : 'Not completed';
    return `<li class="jr-due-item ${state}"><button type="button" class="jr-tick" contenteditable="false" data-jr-tick="${k}:${esc(r.id)}" data-jr-date="${esc(date)}" data-state="${state}" title="${said} — click to change" aria-label="${esc(`${said}: ${name}`)}">${state === 'done' ? '✓' : state === 'miss' ? '✕' : ''}</button> <a class="mention" href="#" data-m="${k}:${esc(r.id)}" data-go="${k === 'todo' ? 'todo/x' : 'goals/x'}" data-n="${esc(name)}">${icon}${esc(name)}</a>${after}</li>`;
  };
  const lines = [
    ...due.map((task) => item('todo', task, String(task.text || 'Untitled task'), '', task.dueT ? ` · ${esc(fmtTime(task.dueT))}` : '')),
    ...dueGoals.map((g) => item('goal', g, String(g.title || 'Untitled goal'), '🏔️ ', ' · goal')),
  ];
  const body = lines.length ? `<ul class="jr-due">${lines.join('')}</ul>` : '<p>No tasks due on this day.</p>';
  heading.insertAdjacentHTML('afterend', `<div data-jr-due="1">${body}</div>`);
  return box.innerHTML;
}
/** ✅ A tick in the journal's "What I want to achieve" list: ticked → Completed; unticked → In progress if it was started, else Not started. */
export function journalTickPatch(k: string, row: any, ticked: boolean) {
  const edited = new Date().toISOString();
  if (ticked) return { status: 'Completed', ...(k === 'todo' ? { done: true } : {}), ...(row.status && row.status !== 'Completed' ? { preDone: row.status } : {}), edited };
  const back = row.preDone === 'In progress' || row.preDone === 'Not started' ? row.preDone : (k === 'goal' && (+row.prog > 0 || row.start)) ? 'In progress' : 'Not started';
  return { status: back, ...(k === 'todo' ? { done: false } : {}), edited };
}
/** The next step of a tick box: empty → ✓ Completed → ✕ missed (just a mark; the status goes back) → empty. */
export function journalTickNext(k: string, row: any, state: string, date: string) {
  if (state === 'open') return { ...journalTickPatch(k, row, true), missedOn: '' };
  if (state === 'done') return { ...journalTickPatch(k, row, false), missedOn: date };
  return { missedOn: '', edited: new Date().toISOString() };
}
function useJournalTicks() {
  const { list, patch } = useStore();
  const latest = useRef(list);
  latest.current = list;
  useEffect(() => {
    const on = (e: Event) => {
      const el = (e.target as HTMLElement | null)?.closest?.('[data-jr-tick]') as HTMLElement | null;
      if (!el) return;
      e.preventDefault(); e.stopPropagation();
      const [k, id] = String(el.dataset.jrTick).split(':');
      const row = latest.current(k).find((x: any) => String(x.id) === id);
      if (!row) return;
      const state = el.dataset.state || 'open', date = el.dataset.jrDate || today();
      const next = state === 'open' ? 'done' : state === 'done' ? 'miss' : 'open';
      patch(k, row.id, journalTickNext(k, row, state, date));
      // the box shows its new step right away (also inside the editor, which isn't redrawn)
      el.dataset.state = next;
      el.textContent = next === 'done' ? '✓' : next === 'miss' ? '✕' : '';
      el.closest('li')?.classList.remove('open', 'done', 'miss');
      el.closest('li')?.classList.add(next);
    };
    document.addEventListener('click', on, true);
    return () => document.removeEventListener('click', on, true);
  }, [patch]);
}
const WORD_H = /word of the day/i, QUOTE_H = /quote of the day/i;
// what's left of an untouched section: the template's own placeholders
const PLACEHOLDER = /\b(word|meaning|e\.g\.)|[“”"~:\-–—.]/gi;
/**
 * For showing an entry: a Word of the day or Quote of the day section left as the template had it says ❌ Missed (or, for
 * today or later, ⏳ Not picked yet) instead of its empty placeholders.
 */
export function markMissed(html: string, date: string, currentDay = today()) {
  const box = inertBox();
  box.innerHTML = html;
  const note = date < currentDay ? '❌ Missed' : '⏳ Not picked yet';
  [...box.querySelectorAll('h2, h3')].forEach((h) => {
    if (!WORD_H.test(h.textContent || '') && !QUOTE_H.test(h.textContent || '')) return;
    const part: Element[] = [];
    for (let n = h.nextElementSibling; n && !/^H[1-3]$/.test(n.tagName); n = n.nextElementSibling) part.push(n);
    if (part.some((n) => (n.textContent || '').replace(PLACEHOLDER, '').trim())) return;
    part.forEach((n) => n.remove());
    const p = box.ownerDocument.createElement('p');
    p.className = 'jr-missed';
    p.textContent = note;
    h.after(p);
  });
  return box.innerHTML;
}
/**
 * 🔥 Under an entry's habit heading (e.g. "🔥 Habit tracker status"): each habit due that day, or ticked either way,
 * with how it went: ✅ done, ❌ missed, ⏳ not marked. Follows the Habit tracker, so a habit ticked later shows too; what
 * was written under the heading stays, after the list.
 */
export function addHabits(html: string, date: string, habs: any[]) {
  const box = inertBox();
  box.innerHTML = html;
  // 🔥 the template's "Habit tracker status?" section (else the first heading about habits)
  const h = findSectionHead(box, /habit\s*tracker/i) || findSectionHead(box, /habit/i);
  if (!h) return html;
  const part: Element[] = [];
  for (let n = h.nextElementSibling; n && !isSectionHead(n); n = n.nextElementSibling) part.push(n);
  // the template's empty lines go; anything written stays
  part.filter((n) => !(n.textContent || '').trim() && !n.querySelector('img')).forEach((n) => n.remove());
  const doc = box.ownerDocument;
  const day = habs.filter((x: any) => !x.arch && String(x.name || '').trim() && (hDone(x, date) || hMissed(x, date) || habDueOn(x, date, habs)))
    .sort((a: any, b: any) => Number(hDone(b, date)) - Number(hDone(a, date)) || Number(hMissed(a, date)) - Number(hMissed(b, date)) || String(a.name).localeCompare(String(b.name)));
  if (!day.length) {
    const p = doc.createElement('p'); p.className = 'jr-missed'; p.textContent = 'No habits due that day.'; h.after(p);
    return box.innerHTML;
  }
  const done = day.filter((x: any) => hDone(x, date)).length;
  const ul = doc.createElement('ul'); ul.className = 'jr-habits';
  day.forEach((x: any) => {
    const li = doc.createElement('li'), b = doc.createElement('b');
    const st = hDone(x, date) ? ['✅', 'Done'] : hMissed(x, date) ? ['❌', 'Missed'] : ['⏳', date < today() ? 'Not marked' : 'Not done yet'];
    li.className = hDone(x, date) ? 'done' : hMissed(x, date) ? 'miss' : 'open';
    b.textContent = String(x.name).trim();
    li.append(`${st[0]} `, b, ` · ${st[1]}`);
    ul.append(li);
  });
  const sum = doc.createElement('p'); sum.className = 'jr-habits-sum'; sum.textContent = `${done} of ${day.length} done`;
  h.after(sum, ul);
  return box.innerHTML;
}
const FELT_H = /how i felt/i, SPENT_H = /how i spent my day/i, DREAM_H = /what dream did i have/i;
/** Show the morning's Dream Log entries, or mark an empty dream section once the day has passed. */
export function addDreams(html: string, date: string, dreams: any[], currentDay = today()) {
  const rows = dreams.filter((d: any) => d.date === date);
  if (!rows.length) return date && date < currentDay ? fillSection(html, DREAM_H, '<p class="jr-missed">❌ Missed</p>', true) : html;
  const body = `<ul class="jr-dreams">${rows.map((d: any) => `<li><b>${esc(d.title || 'A dream')}</b>${d.kind ? ` <span class="mu">(${esc(d.kind)})</span>` : ''}${d.desc ? ` — ${esc(d.desc)}` : ''}${d.wake ? ` <span class="mu">· woke up ${esc(d.wake)}</span>` : ''}${d.notes ? ` <span class="mu">· ${esc(d.notes)}</span>` : ''}</li>`).join('')}</ul>`;
  return fillSection(html, DREAM_H, body);
}
/** Has the entry a section headed like this (from the journal template)? */
export const hasSection = (html: string, re: RegExp) => { if (!html) return false; const box = inertBox(); box.innerHTML = html; return !!findSectionHead(box, re); };
/** The section after `re`'s heading: its empty template lines removed, then `body` put first. */
/**
 * A journal template's section titles, however they're written: a heading (h1–h6), or a short line on its own that's
 * all bold or ends in "?" (e.g. "<p><b>🔥 Habit tracker status?</b></p>", "😊 How I felt today?").
 */
export function isSectionHead(el: Element | null): boolean {
  if (!el) return false;
  if (/^H[1-6]$/.test(el.tagName)) return true;
  if (!/^(P|DIV)$/.test(el.tagName) || el.querySelector('p, div, ul, ol, li, img, blockquote, h1, h2, h3, h4, h5, h6')) return false;
  const t = (el.textContent || '').trim();
  if (!t || t.length > 120) return false;
  const bold = [...el.querySelectorAll('b, strong')].map((b) => b.textContent || '').join('').trim();
  return bold === t || /\?\s*$/.test(t);
}
/** The first section title matching `re` (headings first, then bold / question lines). */
export function findSectionHead(box: Element, re: RegExp): Element | null {
  const hs = [...box.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter((x) => re.test(x.textContent || ''));
  if (hs.length) return hs[0];
  return [...box.querySelectorAll('p, div')].find((x) => isSectionHead(x) && re.test(x.textContent || '')) || null;
}
function fillSection(html: string, re: RegExp, body: string, onlyIfEmpty = false) {
  const box = inertBox();
  box.innerHTML = html;
  const h = findSectionHead(box, re);
  if (!h) return html;
  const blank: Element[] = [];
  for (let n = h.nextElementSibling; n && !isSectionHead(n); n = n.nextElementSibling) {
    if ((n.textContent || '').trim() || n.matches('img, video, audio') || n.querySelector('img, video, audio')) {
      if (onlyIfEmpty) return html;
    } else blank.push(n);
  }
  blank.forEach((n) => n.remove());
  h.insertAdjacentHTML('afterend', body);
  return box.innerHTML;
}
/** 😊 How I felt today?: that day's logs from Lists › Feelings, mood & urges, in the template's own section. */
export function addMoods(html: string, date: string, moods: any[]) {
  const rows = moods.filter((m: any) => m.date === date).sort((a: any, b: any) => String(a.time || '').localeCompare(String(b.time || '')));
  const body = rows.length
    ? `<ul class="jr-moods">${rows.map((m: any) => `<li>${m.time ? `<span class="mu">${esc(fmtTime(m.time))}</span> ` : ''}<b>${esc(m.mood || '')}</b>${([] as any[]).concat(m.feel ?? []).length ? `<span class="mu"> · ${esc(([] as any[]).concat(m.feel).join(', '))}</span>` : ''}${m.notes ? ` — ${esc(m.notes)}` : ''}</li>`).join('')}</ul>`
    : '<p class="jr-missed">Nothing logged in Feelings &amp; mood that day.</p>';
  return fillSection(html, FELT_H, body);
}
const MET_H = /whom i met/i;
/** 🫂 Whom I met today?: the contacts first met that day (in person, then online), in the template's own section. */
export function addMet(html: string, date: string, cons: any[], places: any[]) {
  const person = cons.filter((c: any) => c.met === date), online = cons.filter((c: any) => c.metOnline === date && c.met !== date);
  const placeOf = (id: any) => (id ? String(places.find((p: any) => String(p.id) === String(id))?.title || '') : '');
  const relOf = (c: any) => [...new Set([...[].concat(c.rel || []), ...[].concat(c.prel || [])].map((v: any) => String(v || '').trim()).filter(Boolean))].join(', ');
  // "Deepak (Designer) ~ met in person": their designation(s), else their relation to you, in brackets
  const desigOf = (c: any) => [...new Set(([] as any[]).concat(c.desig || c.role || []).map((v: any) => String(v || '').trim()).filter(Boolean))].join(', ');
  const tagOf = (c: any) => desigOf(c) || relOf(c);
  const li = (c: any, how: string) => `<li><b>${esc(c.name || 'Someone')}</b>${tagOf(c) ? ` <span class="mu">(${esc(tagOf(c))})</span>` : ''} ~ ${how}${placeOf(c.metAt) ? ` <span class="mu">· 📍 ${esc(placeOf(c.metAt))}</span>` : ''}</li>`;
  const body = person.length || online.length
    ? `<ul class="jr-met">${person.map((c: any) => li(c, 'met in person')).join('')}${online.map((c: any) => li(c, 'met online')).join('')}</ul>`
    : '<p class="jr-missed">No one new in your Contacts that day (set their “First met” date).</p>';
  return fillSection(html, MET_H, body);
}
/** ⏳ How I spent my day?: the Time Tracker's entries that day to the minute, in the template's own section. */
export function addSpent(html: string, date: string, tt: any[]) {
  const { blocks, lanes } = dayBlocks(tt, date);
  const untimed = tt.filter((r: any) => r.date === date && !/^\d{1,2}:\d{2}/.test(String(r.start || '')));
  const total = blocks.reduce((a, b) => a + (b.e - b.s), 0) + untimed.reduce((a: number, r: any) => a + minsOf(r), 0);
  if (!blocks.length && !untimed.length) return fillSection(html, SPENT_H, '<p class="jr-missed">Nothing tracked in the Time Tracker that day.</p>');
  const hm = (m: number) => fmtTime(`${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  const PX = 1.2, top = Math.floor(Math.min(...blocks.map((b) => b.s), 1440) / 60) * 60, bottom = Math.min(1440, Math.ceil(Math.max(...blocks.map((b) => b.e), 0) / 60) * 60);
  const hours = blocks.length ? Array.from({ length: (bottom - top) / 60 + 1 }, (_, i) => top + i * 60) : [];
  const hue = (x: string) => [210, 150, 30, 280, 350, 190, 90, 260, 10, 120][[...x].reduce((a, c) => a + c.charCodeAt(0), 0) % 10];
  const grid = blocks.length ? `<div class="tday" contenteditable="false" style="height:${(bottom - top) * PX}px">${hours.map((m) => `<div class="tday-h" style="top:${(m - top) * PX}px"><span>${esc(hm(m))}</span></div>`).join('')}${blocks.map((b) => {
    const name = String(b.r.task || 'Untitled'), h = (b.e - b.s) * PX, c = hue(String(b.r.cat || name));
    return `<div class="tday-b" title="${esc(`${name} · ${hm(b.s)} – ${hm(b.e)} · ${fmtDur(b.e - b.s)}`)}" style="top:${(b.s - top) * PX}px;height:${Math.max(h, 3)}px;left:calc(56px + (100% - 56px) * ${b.lane / lanes});width:calc((100% - 56px) / ${lanes} - 3px);background:hsl(${c} 70% 50% / .18);border-left-color:hsl(${c} 65% 45%)">${h >= 14 ? `<b>${esc(name)}</b> <small>${esc(hm(b.s))}–${esc(hm(b.e))} · ${esc(fmtDur(b.e - b.s))}</small>` : ''}</div>`;
  }).join('')}</div>` : '';
  const extra = untimed.length ? `<p class="mu">No start time: ${untimed.map((r: any) => `${esc(r.task || 'Untitled')} (${esc(fmtDur(minsOf(r)))})`).join(', ')}</p>` : '';
  return fillSection(html, SPENT_H, `<p class="jr-habits-sum">⏱️ ${esc(fmtDur(total))} tracked${blocks.length ? ` · ${esc(hm(blocks[0].s))} – ${esc(hm(Math.max(...blocks.map((b) => b.e))))}` : ''}</p>${grid}${extra}`);
}
/** A quote's words, for telling them apart: without quotation marks, the author or spacing. */
export const quoteKey = (text: any) => String(text ?? '').split(/\s+~\s*/)[0].replace(/[“”"']/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
/** The quote written in an entry, as its key; '' when the template's blank is untouched. */
function typedQuote(html: string) {
  const box = inertBox();
  box.innerHTML = html;
  const h = [...box.querySelectorAll('h3, h2')].find((x) => QUOTE_H.test(x.textContent || ''));
  return h?.nextElementSibling?.tagName === 'BLOCKQUOTE' ? quoteKey(h.nextElementSibling.textContent) : '';
}
const QUOTE_TEXT = (q: any) => String(q.quote ?? '');
const quoteHtml = (q: any) => { const by = q.author; return `<blockquote>“${esc(QUOTE_TEXT(q))}”${by ? ` ~ ${esc(by)}` : ''}</blockquote>`; };

export function JournalDayAssignment({ kind, item, onClose }: { kind: 'quote' | 'word'; item: any; onClose: () => void }) {
  const { S, list, setKey, readOnly } = useStore();
  const isQuote = kind === 'quote';
  const title = isQuote ? 'Quote of the day' : 'Word of the day';
  const heading = isQuote ? QUOTE_H : WORD_H;
  const name = String(isQuote ? item.quote : item.word).trim();
  const key = isQuote ? quoteKey(name) : name.toLowerCase();
  const sectionKey = (entry: any) => {
    if (!entry?.html) return '';
    return isQuote ? typedQuote(entry.html) : typedWord(entry.html)?.word.toLowerCase() || '';
  };
  const sectionContent = (entry: any) => {
    if (!entry?.html) return '';
    const box = inertBox();
    box.innerHTML = entry.html;
    const head = [...box.querySelectorAll('h3, h2')].find((node) => heading.test(node.textContent || ''));
    const content = [];
    for (let node = head?.nextElementSibling; node && !/^H[1-6]$/.test(node.tagName); node = node.nextElementSibling) {
      if (node.textContent?.replace(PLACEHOLDER, '').trim() || node.matches('img, hr, table') || node.querySelector('img, hr, table')) content.push(node.outerHTML);
    }
    return content.join('');
  };
  const entries = list('jr');
  const firstUse = entries.find((entry) => sectionKey(entry) === key);
  const [date, setDate] = useState(() => firstUse?.date || journalClock(new Date(), S.prof?.timeZone).date);
  const target = entries.find((entry) => entry.date === date);
  const current = sectionKey(target);
  const content = sectionContent(target);
  const replacing = !!(current || content);
  const assigned = !!key && current === key;
  const usedElsewhere = entries.find((entry) => entry.date !== date && sectionKey(entry) === key);

  const assign = (event: FormEvent) => {
    event.preventDefault();
    if (readOnly || !date || !key || assigned || usedElsewhere) return;
    const now = new Date().toISOString();
    const body = isQuote ? quoteHtml(item) : wotdHtml(item);
    setKey('jr', (rows: any[] = []) => {
      const entry = rows.find((row) => row.date === date);
      if (sectionKey(entry) !== current || sectionContent(entry) !== content || rows.some((row) => row.date !== date && sectionKey(row) === key)) return rows;
      const source = entry ? entry.html || (entry.text ? plainToHtml(entry.text) : '') : journalTemplate(S.jrTemplate);
      const html = cleanHtml(withSection(source, heading, (isQuote ? '💬 ' : '📖 ') + title, body));
      return entry
        ? rows.map((row) => row === entry ? { ...row, html, edited: now } : row)
        : [...rows, { id: journalDailyId(date, rows), date, html, created: now }];
    });
  };

  return (
    <Popup title={`Assign ${title.toLowerCase()}`} onClose={onClose}>
      <p>{name}</p>
      <form onSubmit={assign}>
        <label>Journal date<input type="date" name="journalDate" required max="9999-12-31" value={date} onChange={(event) => setDate(event.target.value)} /></label>
        {assigned ? <p role="status">Assigned to the journal for {fmtDate(date)}.</p> : usedElsewhere ?
          <p role="status">Already assigned to the journal for {fmtDate(usedElsewhere.date)}.</p> : replacing ?
          <p>This journal entry already has a {title.toLowerCase()}. You can replace it.</p> : null}
        <div className="modal-act">
          <button type="button" className="fclear" onClick={onClose}>{assigned ? 'Done' : 'Cancel'}</button>
          {assigned ? null : <button type="submit" className="btn" disabled={readOnly || !date || !key || !!usedElsewhere}>{replacing ? `Replace ${title.toLowerCase()}` : 'Assign to journal'}</button>}
        </div>
      </form>
    </Popup>
  );
}

function JournalForm({ entry, onDone, onOpenExisting }: { entry?: any; onDone: () => void; onOpenExisting: (id: number) => void }) {
  const { add, patch, list } = useStore();
  const { S } = useStore();
  const journalTimeZone = S.prof?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const journalDate = journalClock(new Date(), journalTimeZone).date;
  const [entryDate, setEntryDate] = useState(entry?.date || journalDate);
  // Existing same-date entries can still be edited. Only assigning a new date can create a conflict.
  const conflictingEntry = entryDate !== entry?.date
    ? list('jr').find((existing: any) => existing.date === entryDate && existing.id !== entry?.id)
    : undefined;
  const template = useRef(journalTemplate(S.jrTemplate));
  const ed = useRef<HTMLDivElement>(null);
  const [mentionKey, mentionMenu, mentionInput] = useMention(ed);
  const [err, setErr] = useState('');
  const [rate, setRate] = useState<number>(+entry?.rate || 0);
  // fill the editor once: the saved entry when editing, the template for a new one
  const edRef = (el: HTMLDivElement | null) => {
    (ed as any).current = el;
    if (el && !el.dataset.init) { el.dataset.init = '1'; el.innerHTML = entry ? (entry.html ? cleanHtml(entry.html) : plainToHtml(entry.text)) : template.current; }
  };
  const run = (cmd: string, arg?: string) => {
    runTool(cmd, arg);
  };
  useEffect(() => {
    if (ed.current) ed.current.innerHTML = journalDueTasks(ed.current.innerHTML, entryDate, S.todo || [], S.goal || []);
  }, [entryDate, S.todo]);
  // 📖 each entry has its own word of the day: words other entries used aren't offered
  const usedWords = new Set(list('jr').filter((j: any) => j.id !== entry?.id && j.html).map((j: any) => typedWord(j.html)?.word.toLowerCase()).filter(Boolean));
  const freeWords = list('word').filter((w: any) => !w.arch && w.word && !usedWords.has(String(w.word).trim().toLowerCase())).sort((a: any, b: any) => textOrder.compare(String(a.word), String(b.word)));
  const pickWord = (id: string) => {
    const w = list('word').find((x: any) => String(x.id) === id);
    if (w && ed.current) ed.current.innerHTML = cleanHtml(withSection(ed.current.innerHTML, WORD_H, '📖 Word of the day', wotdHtml(w)));
  };
  // 💬 quotes likewise
  const usedQuotes = new Set(list('jr').filter((j: any) => j.id !== entry?.id && j.html).map((j: any) => typedQuote(j.html)).filter(Boolean));
  const freeQuotes = list('qt').filter((q: any) => QUOTE_TEXT(q).trim() && !usedQuotes.has(quoteKey(QUOTE_TEXT(q))));
  const pickQuote = (id: string) => {
    const q = list('qt').find((x: any) => String(x.id) === id);
    if (q && ed.current) ed.current.innerHTML = cleanHtml(withSection(ed.current.innerHTML, QUOTE_H, '💬 Quote of the day', quoteHtml(q)));
  };
  // 📋 a photo pasted while writing the entry: today's photo when there isn't one yet, else (and any others) More photos
  const pastePics = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
    const form = e.currentTarget.closest('form');
    if (!files.length || !form) return;
    e.preventDefault();
    const now = new Date(), stamp = new Date(now.getTime() - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 16).replace('T', '-').replace(':', '');
    const named = files.map((f, i) => new File([f], f.name && f.name !== 'image.png' ? f.name : `pasted-${stamp}${i ? '-' + i : ''}.${f.type.split('/')[1] || 'png'}`, { type: f.type }));
    const one = form.querySelector<HTMLInputElement>('input[type=file][name=photo]'), many = form.querySelector<HTMLInputElement>('input[type=file][name=__pics]');
    const removing = !!form.querySelector<HTMLInputElement>('input[name=photo__rm]')?.checked;
    const linkTyped = !!form.querySelector<HTMLInputElement>('input[name=photo__url]')?.value.trim();
    const photoFree = !!one && !one.files?.length && !linkTyped && (!entry?.photo || removing);
    const put = (input: HTMLInputElement | null | undefined, fs: File[]) => {
      if (!input || !fs.length) return;
      const dt = new DataTransfer();
      fs.forEach((f) => dt.items.add(f));
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    put(photoFree ? one : null, photoFree ? named.slice(0, 1) : []);
    put(many, photoFree ? named.slice(1) : named);
    const t = document.createElement('div');
    t.className = 'paste-toast';
    t.textContent = `📋 ${named.length > 1 ? named.length + ' photos' : 'Photo'} pasted${photoFree ? '' : ' into More photos'}`;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 1800);
  };
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!ed.current || conflictingEntry) return;
    const fd = new FormData(e.currentTarget);
    const html = cleanHtml(journalDueTasks(ed.current.innerHTML, entryDate, list('todo'), list('goal')));
    const quoted = typedQuote(html);
    if (quoted && usedQuotes.has(quoted) && quoted !== (entry?.html ? typedQuote(entry.html) : '')) return setErr('That quote is already the quote of the day in another entry. Pick a different one.');
    const chosen = typedWord(html)?.word;
    if (chosen && usedWords.has(chosen.toLowerCase()) && chosen !== (entry?.html ? typedWord(entry.html)?.word : undefined)) return setErr(`“${chosen}” is already the word of the day in another entry. Pick a different one.`);
    const id = entry ? entry.id : Date.now();
    const date = String(fd.get('date') || '');
    if (!entry && date !== journalDate) {
      setErr('New journal entries can only be created for today.');
      return;
    }
    const ph = await readFileField(JR_PHOTO, fd, entry?.photo || null, `jr-${id}-photo`);
    if ('err' in ph) return setErr(ph.err);
    // 🖼️ more photos, besides today's
    const more = await readMorePics(fd, entry?.pics, `jr-${id}`);
    if ('err' in more) return setErr(more.err);
    const pics = more.v;
    if (!ed.current.textContent?.trim() && !ph.v && !pics.length) return setErr('Write something or add a photo first.');
    if (!entry && html === cleanHtml(template.current) && !ph.v && !pics.length) return setErr('Fill in at least one part of the template first.');
    if (entry) patch('jr', id, { date, html, text: undefined, photo: ph.v, pics, rate: rate || undefined, edited: new Date().toISOString() });
    else add('jr', { id, date, html, photo: ph.v, pics, ...(rate ? { rate } : {}), created: new Date().toISOString() });
    // each photo is kept in Photos › Journal too (one already there isn't added again)
    [ph.v, ...pics].filter(Boolean).forEach((a: any) => void photoToAlbum(a, JOURNAL_ALBUM, `Journal · ${fmtDate(date)}`, ['Journal'], { jr: id }));
    // a word of the day that isn't in the Words list yet is added to it
    const w = typedWord(html);
    if (w && !list('word').some((x: any) => String(x.word || '').trim().toLowerCase() === w.word.toLowerCase())) {
      add('word', { id: Date.now() + 1, word: w.word, meaning: w.meaning, ex: w.ex, src: 'Journal', date: String(fd.get('date') || today()), status: 'Learning', created: new Date().toISOString() });
    }
    setErr('');
    onDone();
  };
  return (
    <form onSubmit={save}>
      <div style={{ flexBasis: '100%', gridColumn: '1 / -1' }}><DayRating value={rate} onChange={setRate} /></div>
      <label style={{ maxWidth: 180, flex: 'none' }}>
        📅 Date
        {entry ? (
          <input type="date" name="date" required value={entryDate} onChange={(e) => { setEntryDate(e.target.value); setErr(''); }} />
        ) : (
          <>
            <input type="date" value={journalDate} disabled />
            <input type="hidden" name="date" value={journalDate} />
          </>
        )}
      </label>
      <label className="ffile">
        📸 Today’s photo
        <input type="file" name="photo" accept="image/*" />
        <input name="photo__url" type="url" inputMode="url" defaultValue={entry?.photo?.url || ''} placeholder="…or paste a photo link · Ctrl+V a copied photo" style={{ fontSize: 12, padding: '5px 8px' }} />
        {entry?.photo ? <span className="ms" style={{ padding: 0, fontSize: 12 }}><label><input type="checkbox" name="photo__rm" /> Remove current photo</label></span> : null}
      </label>
      <MorePics current={entry?.pics} />
      <label>
        📖 Word of the day
        <SearchPick value="" onPick={pickWord} none={freeWords.length ? 'Search or pick a word…' : 'No unused words: add some in Words'} label="Word of the day" opts={freeWords.map((w: any) => ({ v: String(w.id), l: String(w.word) }))} />
      </label>
      <label>
        💬 Quote of the day
        <SearchPick value="" onPick={pickQuote} none={freeQuotes.length ? 'Search or pick a quote…' : 'No unused quotes: add some in Quotes'} label="Quote of the day" opts={freeQuotes.map((q: any) => ({ v: String(q.id), l: QUOTE_TEXT(q) }))} />
      </label>
      <div style={{ flexBasis: '100%', gridColumn: '1 / -1' }}><WhatIAte date={entry?.date || journalDate} /><DayMoods date={entry?.date || journalDate} /><DaySpent date={entry?.date || journalDate} /><FirstMet date={entry?.date || journalDate} /><DayMoney date={entry?.date || journalDate} /><DayLearning date={entry?.date || journalDate} /></div>
      <div style={{ flexBasis: '100%', gridColumn: '1 / -1', fontSize: 12, color: 'var(--mu)' }}>
        📓 Entry
        <div className="tb">
          {TOOLBAR.map(([cmd, label, title, arg]) => (
            <button key={title} type="button" className="tbb" data-tip={title} aria-label={title} onMouseDown={(e) => { e.preventDefault(); run(cmd, arg); }}>{label}</button>
          ))}
          <button type="button" className="tbb" data-tip="Start over from the daily template" style={{ marginLeft: 'auto' }} onMouseDown={(e) => { e.preventDefault(); if (ed.current) ed.current.innerHTML = journalDueTasks(template.current, entryDate, list('todo')); }}>↺ Daily template</button>
          <button type="button" className="tbb" data-tip="Clear the page and write freely" onMouseDown={(e) => { e.preventDefault(); if (ed.current) { ed.current.innerHTML = ''; ed.current.focus(); } }}>Blank page</button>
        </div>
        <div className="ed rt journal-content" ref={edRef} contentEditable suppressContentEditableWarning spellCheck={false} data-ph="How was your day? (type @ to link anything, or add a dated comment)" onKeyDown={(e) => { if (tabIndent(e)) return; mentionKey(e); }} onInput={mentionInput} onPaste={pastePics} />{mentionMenu}
      </div>
      {conflictingEntry ? (
        <div style={{ gridColumn: '1 / -1', flexBasis: '100%' }}>
          <p role="alert" style={{ color: 'var(--rd)', margin: 0 }}>An entry already exists for {fmtDate(entryDate)}. Choose another date to save these changes.</p>
          <button type="button" className="fclear" onClick={() => onOpenExisting(conflictingEntry.id)}>Discard changes and open existing entry</button>
        </div>
      ) : null}
      {err ? <p style={{ color: 'var(--rd)', margin: 0, flexBasis: '100%', gridColumn: '1 / -1' }}>{err}</p> : null}
      <div className="modal-act" style={{ gridColumn: '1 / -1' }}>
        {entry ? <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={onDone}>Cancel</button> : null}
        <button className="btn" disabled={!!conflictingEntry}>{entry ? 'Save changes' : 'Save entry'}</button>
      </div>
    </form>
  );
}

const MEAL_ORDER = MEAL_SLOTS.map(([, l]) => l);
/**
 * 🍱 What to eat and what was eaten on a journal entry's date: each meal the Meal planner has for that day, with what the
 * Food logger has for that meal in brackets. It follows both, so a meal logged later shows too. The plan repeats weekly
 * and can't say what was planned on a day already gone, so past entries show only what was logged.
 */
export function WhatIAte({ date }: { date: string }) {
  const { S, list } = useStore();
  const eaten = list('meal').filter((m: any) => m.date === date).sort((a: any, b: any) => String(a.time || '99').localeCompare(String(b.time || '99')) || MEAL_ORDER.indexOf(a.meal) - MEAL_ORDER.indexOf(b.meal));
  const planned = mealsOn(date, S.mealPlan, today());
  if (!eaten.length && !planned.length && date !== today()) return null;
  const kcal = sumOf(eaten, 'cal');
  const ate = (m: any) => <>{m.time ? <span className="mu">{fmtTime(m.time)} </span> : null}{foodsOf(m).join(', ')}{+m.cal ? <span className="mu"> · {+m.cal} kcal</span> : null}</>;
  const join = (ms: any[]) => ms.map((m: any, i: number) => <Fragment key={m.id}>{i ? '; ' : ''}{ate(m)}</Fragment>);
  // meals in the day's order: planned ones, and any logged under a meal with nothing planned
  const slots = MEAL_ORDER.filter((l) => planned.some((x) => x.slot === l) || eaten.some((m: any) => m.meal === l));
  const unslotted = eaten.filter((m: any) => !MEAL_ORDER.includes(m.meal));
  return (
    <div className="jr-ate jr-food">
      <h4>🍱 What to eat today &amp; what I ate today? <small className="mu" style={{ fontWeight: 400 }}>from your {planned.length ? 'Meal planner and ' : ''}Food logger</small></h4>
      {planned.length ? (
        <ul>
          {slots.map((l) => {
            const plan = planned.find((x) => x.slot === l), had = eaten.filter((m: any) => m.meal === l);
            return <li key={l}><b>{l}</b> {plan ? plan.food : <span className="mu">nothing planned</span>} <span className={had.length ? '' : 'mu'}>({had.length ? <>🍽️ ate: {join(had)}</> : 'not logged yet'})</span></li>;
          })}
          {unslotted.map((m: any) => <li key={m.id}><b>{m.meal || 'Other'}</b> <span>(🍽️ ate: {ate(m)})</span></li>)}
          {kcal ? <li className="mu">🔥 {kcal} kcal in all</li> : null}
        </ul>
      ) : eaten.length ? (
        <ul>
          {eaten.map((m: any) => <li key={m.id}>{m.time ? <span className="mu">{fmtTime(m.time)} </span> : null}<b>{m.meal}</b> {foodsOf(m).join(', ')}{+m.cal ? <span className="mu"> · {+m.cal} kcal</span> : null}</li>)}
          {kcal ? <li className="mu">🔥 {kcal} kcal in all</li> : null}
        </ul>
      ) : <p className="mu">Nothing planned for today in the Meal planner, and nothing in your food logger yet (Diet › Food logger).</p>}
    </div>
  );
}

/** 👋 Who you met for the first time that day: online and in-person meetings recorded in Contacts. */
export function FirstMet({ date }: { date: string }) {
  const { list } = useStore();
  const met = list('con').filter((c: any) => c.met === date);
  const online = list('con').filter((c: any) => c.metOnline === date);
  if (!met.length && !online.length) return null;
  const place = (id: any) => (id ? list('plc').find((p: any) => String(p.id) === String(id))?.title || '' : '');
  // their relation(s) to you, personal and professional, in brackets after the name
  const relOf = (c: any) => { const r = [...new Set([...[].concat(c.rel || []), ...[].concat(c.prel || [])].map((v: any) => String(v || '').trim()).filter(Boolean))].join(', '); return r ? <span className="mu"> ({r})</span> : null; };
  return (
    <div className="jr-ate">
      {online.length ? <><h4>🌐 First met online <small className="mu" style={{ fontWeight: 400 }}>from your Contacts</small></h4><ul>{online.map((c: any) => <li key={c.id} className="withpic">{c.photo ? <AttImg att={c.photo} alt="" className="logo" /> : <span aria-hidden="true">👤</span>}<b>{c.name}</b>{relOf(c)}</li>)}</ul></> : null}
      {met.length ? <>
      <h4>👋 First met in person <small className="mu" style={{ fontWeight: 400 }}>from your Contacts</small></h4>
      <ul>
        {met.map((c: any) => <li key={c.id} className="withpic">{c.photo ? <AttImg att={c.photo} alt="" className="logo" /> : <span aria-hidden="true">👤</span>}<b>{c.name}</b>{relOf(c)}{place(c.metAt) ? <span className="mu"> · at {place(c.metAt)}</span> : null}</li>)}
      </ul>
      </> : null}
    </div>
  );
}

/** 📚 What you finished that day: books, videos, courses, documentaries and movies, and music added. */
export function DayLearning({ date }: { date: string }) {
  const { list } = useStore();
  const done = finishedOn(date, list);
  if (!done.length) return null;
  return (
    <div className="jr-ate">
      <h4>📚 Learning completed</h4>
      <ul>{done.map((x) => <li key={x.k}><b>{x.label}</b> {x.names.join(', ')}</li>)}</ul>
    </div>
  );
}

/** 💰 That day's money in and out, from Finance; follows it like the food log. Balances have no history, so only today's entry shows them. */
/** 😊 That day's feelings (Lists › Feelings, mood & urges) on its journal entry, with one-tap faces to log one for that day. */
export function DayMoods({ date }: { date: string }) {
  const { list } = useStore();
  const nav = useContext(NavCtx);
  // shown from 📋 Lists › Feelings, mood & urges only: logged there (or from the check-in pop-up), not here
  const rows = list('mood').filter((m: any) => m.date === date).sort((a: any, b: any) => String(a.time || '').localeCompare(String(b.time || '')));
  return (
    <div className="day-moods">
      <h4>😊 How I felt</h4>
      {rows.length ? (
        <ul>
          {rows.map((m: any) => (
            <li key={m.id}>{m.time ? <span className="mu">{fmtTime(m.time)} </span> : null}<b>{m.mood}</b>{([] as any[]).concat(m.feel ?? []).length ? <span className="mu"> · {([] as any[]).concat(m.feel).join(', ')}</span> : null}{m.notes ? <span> — {m.notes}</span> : null}</li>
          ))}
        </ul>
      ) : <p className="mu" style={{ margin: 0, fontSize: 13 }}>Nothing logged{nav ? <> · <button type="button" className="fclear" style={{ padding: "1px 8px", fontSize: 12 }} onClick={() => nav('lists', 'mood')}>open the Feelings &amp; mood logger</button></> : null}</p>}
    </div>
  );
}

/** ⏳ How I spent my day: the Time Tracker's entries that day, to the minute. */
export function DaySpent({ date }: { date: string }) {
  return <TimeDay day={date} inJournal />;
}

export function DayMoney({ date }: { date: string }) {
  const { list } = useStore();
  const buds = list('bud');
  const m = dayMoney(date, { inc: list('inc'), exp: list('exp'), debt: list('debt'), inv: list('inv'), bank: list('bank') }, (r) => needOrWant(r, buds));
  const isToday = date === today();
  if (!m.in && !m.out && !isToday) return null;
  const line = (l: string, v: number, lvl = 0) => <li key={l} className={lvl ? `lvl${lvl}` : 'main'}><span>{l}</span><b>{money(v)}</b></li>;
  // under a line, what it was: "Milk ₹60", "Salary · from Asha ₹50,000"
  const cons = list('con');
  const nameOf = (r: any, kind: 'exp' | 'inc' | 'debt' | 'inv') => {
    if (kind === 'exp') return [r.desc || r.cat || 'Expense', r.merch].filter(Boolean).join(' · ');
    if (kind === 'inc') { const who = cons.find((c: any) => String(c.id) === String(r.con))?.name; return [r.type || 'Money in', who ? `from ${who}` : '', r.notes].filter(Boolean).join(' · '); }
    return r.name || (kind === 'inv' ? 'Investment' : 'Debt');
  };
  const items = (rows: any[], kind: 'exp' | 'inc' | 'debt' | 'inv', lvl: number, n = kind === 'debt' ? 'bal' : kind === 'inv' ? 'cost' : 'amt') =>
    rows.map((r: any) => <li key={`${kind}${r.id}${lvl}`} className={`lvl${lvl} jr-item`}><span>{nameOf(r, kind)}</span><span>{money(+r[n] || 0)}</span></li>);
  const R = m.rows;
  // 🏦 each bank account's balance under the total, largest first: "HDFC Bank · Savings · Asha"
  const banks = list('bank').filter((b: any) => !b.arch).sort((a: any, b: any) => (+b.bal || 0) - (+a.bal || 0));
  const bankName = (b: any) => [b.bank || 'Bank account', b.atype, cons.find((c: any) => String(c.id) === String(b.con))?.name].filter(Boolean).join(' · ');
  return (
    <div className="jr-ate jr-money">
      <h4>💰 Money today <small className="mu" style={{ fontWeight: 400 }}>from Finance</small></h4>
      <ul>
        {line('Money in', m.in)}{line('Earning', m.earning, 1)}{items(R.earning, 'inc', 2)}{line('Got', m.got, 1)}{items(R.got, 'inc', 2)}{line('Debt taken', m.taken, 1)}{items(R.taken, 'inc', 2)}
        {line('Money out', m.out)}{line('Spent', m.spent, 1)}{items(R.spentOther, 'exp', 2)}{line('Needs', m.needs, 2)}{items(R.needs, 'exp', 3)}{line('Wants', m.wants, 2)}{items(R.wants, 'exp', 3)}
        {line('Donated', m.donated, 1)}{items(R.donated, 'exp', 2)}{line('Debt cleared', m.cleared, 1)}{items(R.cleared, 'exp', 2)}{line('Debt gave', m.lent, 1)}{items(R.lent, 'debt', 2)}{line('Invested', m.invested, 1)}{items(R.invested, 'inv', 2)}
        {isToday ? <>{line('Total bank balance', m.bank)}{banks.map((b: any) => <li key={`bank${b.id}`} className="lvl1 jr-item"><span>{bankName(b)}</span><span>{money(+b.bal || 0)}</span></li>)}{line('Total debt', m.debt)}</> : null}
      </ul>
    </div>
  );
}

/** 📸 An entry's photos at their own size; more than 2 sit two to a row on a computer (one under another on a phone). */
export function JournalPhotos({ r }: { r: any }) {
  const all = [...(r.photo ? [r.photo] : []), ...(r.pics || [])];
  if (!all.length) return null;
  const alt = `Photo for ${fmtDate(r.date)}`;
  return (
    <div className={'journal-photos' + (all.length > 2 ? ' jp-grid' : '')}>
      {all.map((a: any, i: number) => <AttImg key={a.id || i} att={a} alt={alt} className={i === 0 && r.photo ? 'jph' : 'picthumb'} />)}
    </div>
  );
}

// entries written before the rich-text editor are plain text
/** An entry's text without the template's headings, shortened for the table and cards. */
const snippet = (r: any, n: number) => {
  const box = inertBox();
  box.innerHTML = r.html ? cleanHtml(r.html) : plainToHtml(r.text);
  box.querySelectorAll('h1, h2, h3, h4').forEach((h) => h.remove());
  box.querySelectorAll('p, li, blockquote, div, br').forEach((el) => el.after(' '));
  const t = (box.textContent || '').replace(/“\s*”\s*~|E\.g\.|\s+/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1) + '…' : t;
};
const plainToHtml = (t: string) => `<p style="white-space:pre-wrap;margin:4px 0 0">${String(t || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c])}</p>`;

/** Entry the Journal page opens in full view next time it mounts (set by the Overview card before navigating). */
export { openJournalEntry };

/** Journal page: the entries, and a Template tab for the daily template new entries start from. */
/** ⭐ How the day was, 1 – 10 (again on the same number clears it). */
export function DayRating({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const word = (v: number) => (v >= 9 ? 'Amazing' : v >= 7 ? 'Good' : v >= 5 ? 'Okay' : v >= 3 ? 'Rough' : 'Awful');
  return (
    <div className="day-rate" role="group" aria-label="Rate this day">
      <span>⭐ Rate the day</span>
      {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
        <button key={v} type="button" className={'dr' + (v <= value ? ' on' : '')} style={v <= value ? { background: RATE_COLOR(value) } : undefined} aria-pressed={v === value} aria-label={`${v} out of 10`} onClick={() => onChange(v === value ? 0 : v)}>{v}</button>
      ))}
      <small className="mu">{value ? `${value}/10 · ${word(value)}` : 'not rated'}</small>
    </div>
  );
}
const RATE_COLOR = (v: number) => (v >= 8 ? '#2e9e5b' : v >= 6 ? '#8cc96b' : v >= 4 ? '#f2c94c' : v >= 2 ? '#f2994a' : '#e05656');

/** 📊 Journal › Analytics: how your days rate: average, trend by month, by weekday, best and worst days, and with your mood. */
export function JournalAnalytics() {
  const { list } = useStore();
  const [mode, setMode] = useChartMode('jr-rate');
  const rated = list('jr').filter((r: any) => +r.rate > 0).sort((a: any, b: any) => String(a.date).localeCompare(String(b.date)));
  if (!rated.length) return <Empty>No days rated yet: open a journal entry and tap ⭐ 1 – 10 for how the day was.</Empty>;
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const r1 = (v: number) => Math.round(v * 10) / 10;
  const all = avg(rated.map((r: any) => +r.rate));
  const since = (d: number) => { const t = new Date(); t.setDate(t.getDate() - d); return ld(t); };
  const last30 = rated.filter((r: any) => r.date >= since(30)), prev30 = rated.filter((r: any) => r.date >= since(60) && r.date < since(30));
  const best = [...rated].sort((a: any, b: any) => b.rate - a.rate || String(b.date).localeCompare(String(a.date))).slice(0, 5);
  const worst = [...rated].sort((a: any, b: any) => a.rate - b.rate || String(b.date).localeCompare(String(a.date))).slice(0, 5);
  const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const byWd: Record<string, number> = {};
  WD.forEach((w, i) => { const xs = rated.filter((r: any) => new Date(r.date + 'T12:00').getDay() === i).map((r: any) => +r.rate); if (xs.length) byWd[w] = r1(avg(xs)); });
  const months = [...new Set(rated.map((r: any) => String(r.date).slice(0, 7)))].slice(-12);
  const byMonth: Record<string, number> = Object.fromEntries(months.map((m) => [new Date(m + '-15T12:00').toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }), r1(avg(rated.filter((r: any) => String(r.date).startsWith(m)).map((r: any) => +r.rate)))]));
  const bands: Record<string, number> = {};
  rated.forEach((r: any) => { const k = r.rate >= 9 ? '🤩 Amazing (9–10)' : r.rate >= 7 ? '🙂 Good (7–8)' : r.rate >= 5 ? '😐 Okay (5–6)' : r.rate >= 3 ? '😕 Rough (3–4)' : '😣 Awful (1–2)'; bands[k] = (bands[k] || 0) + 1; });
  // 😊 with Feelings, mood & urges: the day's rating against that day's average mood
  const SCORE: Record<string, number> = Object.fromEntries(MOODS.map((m, i) => [m, 5 - i]));
  const moodByDay = new Map<string, number[]>();
  list('mood').forEach((m: any) => { const v = SCORE[m.mood]; if (v) moodByDay.set(m.date, [...(moodByDay.get(m.date) || []), v]); });
  const withMood: Record<string, number> = {};
  [5, 4, 3, 2, 1].forEach((v) => { const xs = rated.filter((r: any) => moodByDay.has(r.date) && Math.round(avg(moodByDay.get(r.date)!)) === v).map((r: any) => +r.rate); if (xs.length) withMood[MOODS[5 - v]] = r1(avg(xs)); });
  const row = (r: any) => <div className="row" key={r.id}><span>{fmtDate(r.date)} <span className="mu">· {new Date(r.date + 'T12:00').toLocaleDateString('en-IN', { weekday: 'short' })}</span></span><b>⭐ {r.rate}/10</b></div>;
  return (
    <>
      <div className="lbar" style={{ justifyContent: 'flex-end', marginBottom: 10 }}><ChartModeToggle mode={mode} setMode={setMode} /></div>
      <Stats>
        <Stat l="⭐ Average day" v={`${r1(all)}/10`} s={`${rated.length} days rated`} />
        {last30.length ? <Stat l="📅 Last 30 days" v={`${r1(avg(last30.map((r: any) => +r.rate)))}/10`} s={prev30.length ? `${avg(last30.map((r: any) => +r.rate)) >= avg(prev30.map((r: any) => +r.rate)) ? '▲' : '▼'} vs ${r1(avg(prev30.map((r: any) => +r.rate)))} the 30 before` : `${last30.length} days`} /> : null}
        {Object.keys(byWd).length ? <Stat l="🌟 Best weekday" v={Object.entries(byWd).sort((a, b) => b[1] - a[1])[0][0]} s={`${Object.entries(byWd).sort((a, b) => b[1] - a[1])[0][1]}/10 on average`} /> : null}
        <Stat l="🏆 Days 8 or more" v={rated.filter((r: any) => r.rate >= 8).length} s={`${Math.round((rated.filter((r: any) => r.rate >= 8).length / rated.length) * 100)}% of rated days`} />
      </Stats>
      <div className="pie-grid">
        <Card><Pie title="📈 Average by month" data={byMonth} mode="bar" /></Card>
        <Card><Pie title="📆 Average by weekday" data={byWd} mode="bar" /></Card>
        <Card><Pie title="⭐ How the days went" data={bands} mode={mode} /></Card>
        {Object.keys(withMood).length ? <Card><Pie title="😊 Day rating by mood that day" data={withMood} mode="bar" /></Card> : null}
      </div>
      <div className="pie-grid">
        <Card title="🌟 Best days">{best.map(row)}</Card>
        <Card title="🌧️ Hardest days">{worst.map(row)}</Card>
      </div>
    </>
  );
}

type JournalBackground = {
  mode: 'paper' | 'plain' | 'color' | 'image';
  color?: string;
  image?: { id: string; name: string; type: string };
};

const journalImageField: Field = { n: 'image', l: 'Journal background', t: 'file', img: true };

function journalInk(color: string) {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const channel = parseInt(color.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.18 ? '#000' : '#fff';
}

export function Journal() {
  const [tab, setTab] = useState<'j' | 'tpl' | 'an'>('j');
  const { S, setKey, readOnly } = useStore();
  const [settings, setSettings] = useState(false);
  const [legacyPlain, setLegacyPlain] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageError, setImageError] = useState('');
  const [image, setImage] = useState<{ id: string; data: string } | null>(null);
  const saved: JournalBackground | undefined = S.jrBackground;
  const mode = saved?.mode || (legacyPlain ? 'plain' : 'paper');
  const storedColor = saved?.color || '';
  const color = /^#[0-9a-f]{6}$/i.test(storedColor) ? storedColor : '#f0e8d4';
  const imageId = mode === 'image' ? saved?.image?.id : undefined;
  const imageData = imageId && image?.id === imageId ? image.data : '';
  useEffect(() => { try { setLegacyPlain(localStorage.getItem('lifemgr-jr-paper') === '0'); } catch {} }, []);
  useEffect(() => {
    if (!imageId) return;
    let active = true;
    attDB.get(imageId).then((attachment) => {
      if (active && attachment?.data) setImage({ id: imageId, data: attachment.data });
    }).catch(() => {});
    return () => { active = false; };
  }, [imageId]);
  const apply = (changes: Partial<JournalBackground>) => setKey('jrBackground', { ...saved, mode, ...changes });
  const upload = async (file: File) => {
    setUploading(true);
    setImageError('');
    try {
      const form = new FormData();
      form.set(journalImageField.n, file);
      const result = await readFileField(journalImageField, form, null, `jr-background-${crypto.randomUUID()}`);
      if ('err' in result || !result.v) {
        setImageError('err' in result ? result.err : 'Choose an image file to use as your background.');
        return;
      }
      apply({ mode: 'image', image: result.v });
      if (saved?.image) attDB.remove(saved.image.id).catch(() => {});
    } finally {
      setUploading(false);
    }
  };
  const style = mode === 'color'
    ? { '--jr-color': color, '--jr-ink': journalInk(color) } as CSSProperties
    : imageData ? { '--jr-image': `url(${JSON.stringify(imageData)})` } as CSSProperties : undefined;
  // ✅ the tick boxes in "What I want to achieve by end of today?" update the task / goal
  useJournalTicks();
  return (
    <div className={`jr-background jr-background-${mode}`} style={style}>
      <div className="sub">
        <button className={tab === 'j' ? 'on' : ''} onClick={() => setTab('j')}>📓 Journal</button>
        <button className={tab === 'tpl' ? 'on' : ''} onClick={() => setTab('tpl')}>📄 Template</button>
        <button className={tab === 'an' ? 'on' : ''} onClick={() => setTab('an')}>📊 Analytics</button>
        {!readOnly ? <button type="button" className="fclear" style={{ marginLeft: 'auto' }} aria-expanded={settings} onClick={() => setSettings(!settings)}>🎨 Background</button> : null}
      </div>
      {settings && !readOnly ? (
        <fieldset className="card jr-background-settings" disabled={uploading}>
          <legend>Journal background</legend>
          <label>Style
            <select value={mode} onChange={(e) => { setImageError(''); apply({ mode: e.target.value as JournalBackground['mode'] }); }}>
              <option value="paper">Vintage paper</option>
              <option value="plain">Plain</option>
              <option value="color">Solid color</option>
              <option value="image">Image</option>
            </select>
          </label>
          {mode === 'color' ? <label>Background color <input type="color" value={color} onChange={(e) => apply({ color: e.target.value })} /></label> : null}
          {mode === 'image' ? <label>{saved?.image ? 'Replace background image' : 'Upload background image'}
            <input type="file" accept="image/*" onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (file) void upload(file);
            }} />
          </label> : null}
          {uploading ? <span role="status">Uploading image…</span> : null}
          {imageError ? <span role="alert">{imageError}</span> : null}
        </fieldset>
      ) : null}
      {tab === 'an' ? <JournalAnalytics /> : tab === 'tpl' ? (
        <Card title="📄 Daily template">
          <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>New journal entries start from this. Add, remove or rename sections freely. Word of the day is picked by hand on each entry, from your Words.</p>
          <JournalTemplateEditor />
        </Card>
      ) : (
        <>
          <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>One entry per date. Today’s entry is created from your template at 3:30 a.m. local time while the app is open; if the app is closed then, it is created when you next open the app after that time.</p>
          <JournalEntries />
        </>
      )}
    </div>
  );
}

function JournalEntries() {
  const { S, list, del, patch, transaction } = useStore();
  const journalDay = journalClock(new Date(), S.prof?.timeZone).date;
  // 🖨️ one entry, with that day's food, money and learning as shown on it
  const printEntry = async (r: any) => {
    const { printRich } = await import('@/lib/print');
    const esc2 = (v: any) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
    const eaten = list('meal').filter((m: any) => m.date === r.date);
    const buds = list('bud');
    const m = dayMoney(r.date, { inc: list('inc'), exp: list('exp'), debt: list('debt'), inv: list('inv'), bank: list('bank') }, (x) => needOrWant(x, buds));
    const rows: [string, number][] = [['Money in', m.in], ['Earning', m.earning], ['Got', m.got], ['Debt taken', m.taken], ['Money out', m.out], ['Spent', m.spent], ['Needs', m.needs], ['Wants', m.wants], ['Donated', m.donated], ['Debt cleared', m.cleared], ['Debt gave', m.lent], ['Invested', m.invested]];
    const learned = finishedOn(r.date, list);
    const extra = (eaten.length ? `<h2>🍽️ What I ate</h2><ul>${eaten.map((x: any) => `<li>${x.time ? `${esc2(fmtTime(x.time))} ` : ''}<b>${esc2(x.meal)}</b> ${esc2(foodsOf(x).join(', '))}</li>`).join('')}</ul>` : '')
      + (m.in || m.out ? `<h2>💰 Money</h2><table>${rows.filter(([, v]) => v).map(([l, v]) => `<tr><th style="width:170px">${l}</th><td>${esc2(money(v))}</td></tr>`).join('')}</table>` : '')
      + (learned.length ? `<h2>📚 Learning completed</h2><ul>${learned.map((x) => `<li><b>${esc2(x.label)}</b> ${esc2(x.names.join(', '))}</li>`).join('')}</ul>` : '');
    const content = r.html ? addDreams(cleanHtml(r.html), r.date, list('dream'), journalDay) : plainToHtml(r.text);
    printRich(`📓 ${fmtDate(r.date)} · ${no(r)}`, new Date(r.date + 'T12:00').toLocaleDateString('en-IN', { weekday: 'long' }), `${journalDueTasks(content, r.date, list('todo'))}${extra}`);
  };
  const [editing, setEditing] = useState<any>(null);
  const [pendingDel, setPendingDel] = useState<any>(null);
  const [viewId, setViewId] = useState<number | null>(() => takeJournalEntry());
  const [reading, setReading] = useState(false);
  const readingContent = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const page = readingContent.current?.closest('.fullv');
    if (page) page.scrollTop = 0;
  }, [viewId, reading]);
  // 🔎 a search result: open that entry
  useEffect(() => { const take = () => { const target = takeFindInList('jr'); if (target?.id != null) setViewId(target.id); }; take(); window.addEventListener('lm-find', take); return () => window.removeEventListener('lm-find', take); }, []);
  const [full, fullBtn] = useFullEditor();
  const remove = (r: any) => {
    // Keep attachments for deleted-item recovery.
    del('jr', r.id);
  };
  const rows = list('jr').slice().sort((a: any, b: any) => b.date.localeCompare(a.date) || b.id - a.id);
  const byDate = new Map<string, any[]>();
  for (const row of rows) {
    const group = byDate.get(row.date) || [];
    group.push(row);
    byDate.set(row.date, group);
  }
  const duplicates = [...byDate.values()].filter((group) => group.length > 1);
  const mergeEntries = (group: any[]) => {
    const [keep, ...others] = group.slice().sort((a, b) =>
      String(b.edited || '').localeCompare(String(a.edited || '')) || b.id - a.id);
    const templates = new Set([cleanHtml(DEFAULT_JOURNAL_TEMPLATE), cleanHtml(journalTemplate(S.jrTemplate))]);
    const parts = [...new Set([keep, ...others].map((row) => row.html ? cleanHtml(row.html) : row.text ? plainToHtml(row.text) : ''))].filter(Boolean);
    const written = parts.filter((part) => !templates.has(part));
    const html = written.length ? written.join('<p><br></p>') : parts[0] || '';
    const attachments = new Map();
    for (const row of [keep, ...others]) {
      for (const photo of [row.photo, ...(row.pics || [])].filter(Boolean)) {
        attachments.set(photo.id ?? photo.url ?? JSON.stringify(photo), photo);
      }
    }
    const [photo, ...pics] = attachments.values();
    transaction(() => {
      patch('jr', keep.id, { html, text: undefined, photo: photo ?? null, pics, rate: keep.rate || others.find((row) => row.rate)?.rate, edited: new Date().toISOString() });
      others.forEach(remove);
    });
    setViewId(keep.id);
  };
  // each entry's number, the first day's #1: "7 Nov 2026 · #9"
  const no = (r: any) => `#${rows.length - rows.findIndex((x: any) => x.id === r.id)}`;
  const pick = useSelection(rows.map((r: any) => r.id));
  // table, gallery or the full entries (list); remembered in this browser
  const [mode, setModeState] = useState<'table' | 'gallery' | 'list'>('list');
  useEffect(() => { try { const v = localStorage.getItem('lifemgr-view-jr'); if (v === 'table' || v === 'gallery') setModeState(v); } catch {} }, []);
  const setMode = (v: 'table' | 'gallery' | 'list') => { setModeState(v); try { localStorage.setItem('lifemgr-view-jr', v); } catch {} };
  // full page view: rows are newest first, so "previous" is the older entry
  const vi = rows.findIndex((r: any) => r.id === viewId), view = vi >= 0 ? rows[vi] : null;

  return (
    <>
      {/* no ＋ Add: each day's entry is made for you from the template (3:30 a.m.); open it to write */}
      {duplicates.map((group) => (
        <div className="lbar" key={group[0].date}>
          <span>{group.length} entries for {fmtDate(group[0].date)}. Merge to keep the writing and photos together.</span>
          <button type="button" className="btn" onClick={() => mergeEntries(group)}>Merge entries for {fmtDate(group[0].date)}</button>
        </div>
      ))}
      <SelBar n={pick.ids.length} total={rows.length} noun="journal entry" plural="journal entries" onAll={pick.all} onClear={pick.clear} onDelete={() => { rows.filter((r: any) => pick.has(r.id)).forEach(remove); pick.clear(); }} />
      {rows.length ? (
        <div className="lbar" style={{ justifyContent: 'flex-end', marginBottom: 10 }}>
          <button type="button" className="fclear" onClick={() => { setReading(true); setViewId(rows[0].id); }}>📖 Reading mode</button>
          <div className="vtog" role="group" aria-label="View">
            {([['table', '☰', 'Table'], ['gallery', '▦', 'Gallery'], ['list', '¶', 'List']] as const).map(([v, i, l]) => (
              <button key={v} type="button" className={mode === v ? 'on' : ''} aria-pressed={mode === v} onClick={() => setMode(v)}>{i} {tr(l)}</button>
            ))}
          </div>
        </div>
      ) : null}
      {rows.length && mode === 'table' ? (
        <div className="card tw">
          <table>
            <thead><tr><th className="selcol"><SelAll on={pick.allOn} some={pick.some} onChange={(v) => (v ? pick.all() : pick.clear())} /></th><th>Date</th><th>Photo</th><th>Entry</th><th>Word of the day</th><th>Created</th><th>Edited</th><th /></tr></thead>
            <tbody>
              {rows.map((r: any) => (
                <tr key={r.id} className={pick.has(r.id) ? 'picked' : ''} style={{ cursor: 'pointer' }} onClick={() => setViewId(r.id)} title="Open full page">
                  <td className="selcol" onClick={(e) => e.stopPropagation()}><input type="checkbox" className="selck" aria-label="Select" checked={pick.has(r.id)} onChange={() => pick.toggle(r.id)} /></td>
                  <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{fmtDate(r.date)} <span className="jr-no">{no(r)}</span>{+r.rate ? <span className="jr-rate" title="How the day was, out of 10"> ⭐ {r.rate}/10</span> : null}<div className="mu" style={{ fontWeight: 400, fontSize: 12 }}>{new Date(r.date + 'T12:00').toLocaleDateString('en-IN', { weekday: 'short' })}</div></td>
                  <td>{r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : '—'}</td>
                  <td className="mu" style={{ whiteSpace: 'normal', overflowWrap: 'anywhere', minWidth: 280, maxWidth: 420 }}>{snippet(r, 140) || '—'}</td>
                  <td>{(r.html && typedWord(r.html)?.word) || (r.date < today() ? <span className="jr-missed">❌ Missed</span> : '—')}</td>
                  <td className="mu" style={{ whiteSpace: 'nowrap', fontSize: 12 }}>{createdIso(r) ? fmtStamp(createdIso(r)) : '—'}</td>
                  <td className="mu" style={{ whiteSpace: 'nowrap', fontSize: 12 }}>{r.edited ? fmtStamp(r.edited) : '—'}</td>
                  <td className="ract" style={{ whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                    <button className="x" title="Print" onClick={() => printEntry(r)}>🖨️</button>
                    <button className="x" title="Edit" onClick={() => setEditing(r)}>✏️</button>
                    <button className="x" title="Delete" onClick={() => setPendingDel(r)}>✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : rows.length && mode === 'gallery' ? (
        <div className={'cgrid' + (pick.some ? ' selmode' : '')}>
          {rows.map((r: any) => (
            <div key={r.id} className={'card ccard open jcard' + (pick.has(r.id) ? ' picked' : '')} onClick={(e) => { if (!(e.target as HTMLElement).closest('button, input, a')) setViewId(r.id); }} title="Open full page">
              <input type="checkbox" className="selck csel" aria-label="Select" checked={pick.has(r.id)} onChange={() => pick.toggle(r.id)} />
              {r.photo || r.pics?.[0] ? <AttImg att={r.photo || r.pics[0]} alt="" className="cph" /> : <div className="cph">📓</div>}
              {[].concat(r.pics || []).length > (r.photo ? 0 : 1) ? <small className="mu">🖼️ +{[].concat(r.pics).length - (r.photo ? 0 : 1)} more photo{[].concat(r.pics).length - (r.photo ? 0 : 1) === 1 ? '' : 's'}</small> : null}
              <h4>{fmtDate(r.date)} <span className="jr-no">{no(r)}</span>{+r.rate ? <span className="jr-rate"> ⭐ {r.rate}/10</span> : null} <span className="mu" style={{ fontWeight: 400, fontSize: 13 }}>· {new Date(r.date + 'T12:00').toLocaleDateString('en-IN', { weekday: 'long' })}</span></h4>
              {r.html && typedWord(r.html) ? <span className="tag" style={{ alignSelf: 'flex-start' }}>📖 {typedWord(r.html)!.word}</span> : null}
              <p className="mu" style={{ margin: 0, fontSize: 13 }}>{snippet(r, 180) || '—'}</p>
              <Stamps r={r} />
              <div className="cact">
                <button className="x" title="Print" onClick={() => printEntry(r)}>🖨️</button>
                <button className="x" title="Edit" onClick={() => setEditing(r)}>✏️</button>
                <button className="x" title="Delete" onClick={() => setPendingDel(r)}>✕</button>
              </div>
            </div>
          ))}
        </div>
      ) : (
      <div className="card">
        {rows.length ? (
          rows.map((r: any) => (
            <div className={'j' + (pick.has(r.id) ? ' picked' : '')} key={r.id}>
              <div className="jh">
                <input type="checkbox" className="selck" aria-label={`Select ${fmtDate(r.date)}`} checked={pick.has(r.id)} onChange={() => pick.toggle(r.id)} style={{ marginRight: 8 }} />
                <button type="button" className="lk" style={{ fontWeight: 700, marginRight: 'auto' }} title="Open full page" onClick={() => setViewId(r.id)}>{fmtDate(r.date)} <span className="jr-no">{no(r)}</span> <span className="mu" style={{ fontWeight: 400 }}>· {new Date(r.date + 'T12:00').toLocaleDateString('en-IN', { weekday: 'long' })}</span></button>
                <span className="ract">
                  <button className="x" title="Print" aria-label={`Print ${fmtDate(r.date)}`} onClick={() => printEntry(r)}>🖨️</button>
                  <button className="x" title="Full page view" onClick={() => setViewId(r.id)}>⛶</button>
                  <button className="x" title="Edit" onClick={() => setEditing(r)}>✏️</button>
                  <button className="x" title="Delete" onClick={() => setPendingDel(r)}>✕</button>
                </span>
              </div>
              <JournalPhotos r={r} />
              <div className="rt journal-content" dangerouslySetInnerHTML={{ __html: linkHtml(journalDueTasks(r.html ? addMet(addSpent(addMoods(addHabits(addDreams(markMissed(cleanHtml(r.html), r.date, journalDay), r.date, list('dream'), journalDay), r.date, list('hab')), r.date, list('mood')), r.date, list('tt')), r.date, list('con'), list('plc')) : plainToHtml(r.text), r.date, list('todo'), list('goal'))) }} />
              <WhatIAte date={r.date} />
              {hasSection(r.html, FELT_H) ? null : <DayMoods date={r.date} />}{hasSection(r.html, SPENT_H) ? null : <DaySpent date={r.date} />}
              {hasSection(r.html, MET_H) ? null : <FirstMet date={r.date} />}
              <DayMoney date={r.date} />
              <DayLearning date={r.date} />
              <Stamps r={r} />
            </div>
          ))
        ) : (
          <Empty>Your journal is empty. Today’s entry is made for you from your template (at 3:30 a.m., or when you next open the app).</Empty>
        )}
      </div>
      )}
      {view ? (
        <FullView
          title={`📓 ${fmtDate(view.date)}, ${new Date(view.date + 'T12:00').toLocaleDateString('en-IN', { weekday: 'long' })} · ${no(view)}`}
          meta={reading ? undefined : <Stamps r={view} />}
          pageClassName={reading ? 'journal-reading-page' : undefined}
          toolbarActions={<button type="button" className="fclear jr-reading-toggle" aria-pressed={reading}
            onClick={() => setReading(!reading)}>{reading ? 'Exit reading mode' : '📖 Reading mode'}</button>}
          onClose={() => { setReading(false); setViewId(null); }}
          onEdit={reading ? undefined : () => { setEditing(view); setViewId(null); }}
          onPrev={vi < rows.length - 1 ? () => setViewId(rows[vi + 1].id) : undefined}
          onNext={vi > 0 ? () => setViewId(rows[vi - 1].id) : undefined}
        >
          {reading ? (
            <>
              <JournalPhotos r={view} />
              <div ref={readingContent} className="rt journal-reading-content"
                dangerouslySetInnerHTML={{ __html: linkHtml(view.html ? cleanHtml(view.html) : plainToHtml(view.text)) }} />
            </>
          ) : (
            <>
              <button type="button" className="fclear" style={{ float: 'right' }} onClick={() => printEntry(view)}>🖨️ Print</button>
              <DayRating value={+view.rate || 0} onChange={(v) => patch('jr', view.id, { rate: v || undefined })} />
              <JournalPhotos r={view} />
              <div className="rt journal-content" dangerouslySetInnerHTML={{ __html: linkHtml(journalDueTasks(view.html ? addMet(addSpent(addMoods(addHabits(addDreams(markMissed(cleanHtml(view.html), view.date, journalDay), view.date, list('dream'), journalDay), view.date, list('hab')), view.date, list('mood')), view.date, list('tt')), view.date, list('con'), list('plc')) : plainToHtml(view.text), view.date, list('todo'), list('goal'))) }} />
              <WhatIAte date={view.date} />
              {hasSection(view.html, FELT_H) ? null : <DayMoods date={view.date} />}{hasSection(view.html, SPENT_H) ? null : <DaySpent date={view.date} />}
              {hasSection(view.html, MET_H) ? null : <FirstMet date={view.date} />}
              <DayMoney date={view.date} />
              <DayLearning date={view.date} />
            </>
          )}
        </FullView>
      ) : null}
      {editing ? (
        <div className={'modal-bg' + (full ? ' full' : '')}>
          <div className="modal wide" role="dialog" aria-modal="true" aria-labelledby="jr-edit-title">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <h3 id="jr-edit-title" style={{ marginRight: 'auto' }}>✏️ Edit entry · {fmtDate(editing.date)}, {new Date(editing.date + 'T12:00').toLocaleDateString('en-IN', { weekday: 'long' })}</h3>
              {fullBtn}
              <button type="button" className="x" aria-label="Close" onClick={() => setEditing(null)}>✕</button>
            </div>
            <JournalForm key={editing.id} entry={editing}
              onDone={() => { setViewId(editing.id); setEditing(null); }}
              onOpenExisting={(id) => { setViewId(id); setEditing(null); }} />
          </div>
        </div>
      ) : null}
      {pendingDel ? (
        <div className="modal-bg" onClick={() => setPendingDel(null)}>
          <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="jr-del-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="jr-del-title">Delete journal entry?</h3>
            <p>Are you sure you want to delete your entry for {fmtDate(pendingDel.date)}? This can’t be undone.</p>
            <div className="modal-act">
              <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} autoFocus onClick={() => setPendingDel(null)}>Cancel</button>
              <button className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={() => { remove(pendingDel); setPendingDel(null); }}>Delete</button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
