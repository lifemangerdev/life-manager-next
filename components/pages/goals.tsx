'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { fmtDate, today } from '@/lib/util';
import { PROD_CATS_KEY, prodLabel } from '@/lib/categories';
import { Bar, ChartModeToggle, Pie, Stat, Stats, Tabbed, useChartMode } from '../ui';
import { AttImg, checkItems, ChecklistView, Crud, Hint, safeText } from '../Crud';

/** Milestones ticked off, as "3 / 5". */
const stepsDone = (g: any) => { const s = checkItems(g.steps); return s.length ? `${s.filter((x) => x.d).length} / ${s.length}` : ''; };
/** Goal or project (rows saved before projects existed are goals). */
const kindOf = (g: any) => (g.kind === 'Project' ? 'Project' : 'Goal');
const ICON = { Goal: '🏔️', Project: '📁' } as const;

/** 🌟 Your personal vision and mission statement, at the top of Goals & Projects (one for you, not per goal). */
function Statement() {
  const { S, setKey } = useStore();
  const st = S.mission || {};
  const [edit, setEdit] = useState(false);
  const empty = !String(st.vision || '').trim() && !String(st.mission || '').trim();
  if (edit || empty) {
    return (
      <form className="card stmt" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); setKey('mission', { vision: String(fd.get('vision') || '').trim(), mission: String(fd.get('mission') || '').trim(), edited: new Date().toISOString() }); setEdit(false); }}>
        <b>🌟 My personal statement</b>
        <label>🌟 Vision — where I’m headed, the life I want
          <textarea name="vision" rows={3} defaultValue={st.vision || ''} placeholder="e.g. A healthy, curious life of building things that help people, with time for family and the outdoors." />
        </label>
        <label>🧭 Mission — how I’ll live and work to get there
          <textarea name="mission" rows={3} defaultValue={st.mission || ''} placeholder="e.g. Learn something every day, keep my word, move my body, and make decisions that I’ll be proud of in ten years." />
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
      <button type="button" className="x" title="Edit your statement" onClick={() => setEdit(true)} style={{ float: 'right' }}>✏️</button>
      {st.vision ? <div><small>🌟 Vision</small><p>{st.vision}</p></div> : null}
      {st.mission ? <div><small>🧭 Mission</small><p>{st.mission}</p></div> : null}
    </div>
  );
}

/**
 * Goals & Projects: goals are the higher vision — where you're aiming over years (a time horizon, why it matters, how you'll
 * know you got there); projects are the concrete work towards them (a start date and a deadline). Both have milestones,
 * progress and a status; a project can sit under a goal, and tasks link to either under Todo › "Towards goal / project".
 */
export function Goals() {
  const { list, patch } = useStore();
  const all = list('goal');
  const [tab, setTab] = useState<'' | 'Goal' | 'Project'>('');
  const tasksFor = (g: any) => list('todo').filter((t: any) => String(t.goal) === String(g.id));
  const t0 = today();
  const card = (g: any) => {
    const open = tasksFor(g).filter((t: any) => t.status !== 'Completed');
    const done = g.status === 'Achieved';
    const k = kindOf(g);
    return (
      <>
        {g.photo ? <AttImg att={g.photo} alt={safeText(g.title)} className="cph fit" /> : <div className="cph">{ICON[k]}</div>}
        <h4>{done ? '🏆 ' : ''}{safeText(g.title)}</h4>
        <div className="mu" style={{ fontSize: 13 }}>
          {[`${ICON[k]} ${k}`, k === 'Goal' ? g.horizon : g.start ? `▶️ ${fmtDate(g.start)}` : '', g.area ? prodLabel(list(PROD_CATS_KEY), g.area) : '', g.by ? `🎯 ${fmtDate(g.by)}${!done && g.by < t0 ? ' (passed)' : ''}` : '', g.status || 'Not started'].filter(Boolean).join(' · ')}
        </div>
        {g.prog !== undefined && g.prog !== '' ? <><Bar pct={+g.prog || 0} /><small className="mu">📈 {+g.prog || 0}%</small></> : null}
        {g.why ? <p style={{ margin: '4px 0', fontSize: 13, whiteSpace: 'pre-line' }}>💭 {g.why}</p> : null}
        {g.measure ? <div style={{ fontSize: 13 }}>📏 Done when: {g.measure}</div> : null}
        {checkItems(g.steps).length ? <div style={{ fontSize: 13 }}><span className="mu">🪜 Milestones {stepsDone(g)}</span><ChecklistView v={g.steps} onSet={(v) => patch('goal', g.id, { steps: v, edited: new Date().toISOString() })} /></div> : null}
        {tasksFor(g).length ? <div className="mu" style={{ fontSize: 12 }}>✅ {open.length} open task{open.length === 1 ? '' : 's'} of {tasksFor(g).length} towards it</div> : null}
      </>
    );
  };
  const [mode, setMode] = useChartMode('goals');
  const count = (rows: any[], key: (g: any) => string) => rows.reduce((a: Record<string, number>, g: any) => { const k = key(g); a[k] = (a[k] || 0) + 1; return a; }, {});
  const n = (k: 'Goal' | 'Project') => all.filter((g: any) => kindOf(g) === k).length;
  const noun = tab === 'Project' ? 'project' : tab === 'Goal' ? 'goal' : 'goal or project';
  return (
    <Tabbed
      label="Goals & Projects"
      analytics={
        all.length ? (
          <>
            <Stats>
              <Stat l="🏔️ Goals" v={n('Goal')} />
              <Stat l="📁 Projects" v={n('Project')} />
              <Stat l="▶️ In progress" v={all.filter((g: any) => g.status === 'In progress').length} />
              <Stat l="🏆 Achieved" v={all.filter((g: any) => g.status === 'Achieved').length} />
              <Stat l="⏰ Date passed" v={all.filter((g: any) => g.by && g.by < t0 && !['Achieved', 'Dropped'].includes(g.status)).length} s="not achieved yet" />
            </Stats>
            <ChartModeToggle mode={mode} setMode={setMode} />
            <div className="ph">
              <Pie title="🧭 Goals vs projects" mode={mode} data={count(all, (g) => `${kindOf(g)}s`)} />
              <Pie title="🔖 By status" mode={mode} data={count(all, (g) => g.status || 'Not started')} />
              <Pie title="🔭 Goals by time horizon" mode={mode} data={count(all.filter((g: any) => kindOf(g) === 'Goal'), (g) => g.horizon || 'Not set')} />
              <Pie title="🧩 By life area" mode={mode} data={count(all, (g) => (g.area ? prodLabel(list(PROD_CATS_KEY), g.area) : 'Not set'))} />
            </div>
          </>
        ) : <p className="mu">Add a goal or a project first.</p>
      }
      main={
        <>
          <Statement />
          <Hint>Goals are the long view — where you want to be in a year, five, or a lifetime. Projects are the work that gets you there, with a start and a deadline; put a project under its goal (Part of). Break either into milestones, and link everyday tasks to it from Todo (✏️ › Towards goal / project).</Hint>
          <div className="sub" role="tablist" aria-label="Goals or projects">
            <button role="tab" aria-selected={tab === ''} className={tab === '' ? 'on' : ''} onClick={() => setTab('')}>🗂️ All ({all.length})</button>
            <button role="tab" aria-selected={tab === 'Goal'} className={tab === 'Goal' ? 'on' : ''} onClick={() => setTab('Goal')}>🏔️ Goals ({n('Goal')})</button>
            <button role="tab" aria-selected={tab === 'Project'} className={tab === 'Project' ? 'on' : ''} onClick={() => setTab('Project')}>📁 Projects ({n('Project')})</button>
          </div>
          {/* keyed by tab, so adding from Goals / Projects starts as that type */}
          <Crud
            key={tab}
            k="goal"
            empty={tab === 'Project' ? 'No projects yet — add a piece of work with a deadline.' : tab === 'Goal' ? 'No goals yet — add where you want to be in a few years.' : 'Nothing yet — add a goal or a project.'}
            filter={tab ? (g) => kindOf(g) === tab : undefined}
            editable
            photoInTitle
            confirmDelete={noun}
            parentField="parent"
            childLabel={tab === 'Goal' ? 'sub-goal' : 'project or sub-goal'}
            defaults={{ kind: tab || 'Goal', status: 'Not started', horizon: '1 year' }}
            card={card}
            extra={[
              { l: 'Type', ic: '🧭', cell: (g) => `${ICON[kindOf(g)]} ${kindOf(g)}` },
              { l: 'Milestones', ic: '🪜', after: 'steps', cell: (g) => stepsDone(g) || null },
              { l: 'Tasks', ic: '✅', cell: (g) => { const ts = tasksFor(g); return ts.length ? `${ts.filter((t: any) => t.status !== 'Completed').length} open / ${ts.length}` : null; } },
            ]}
            tableHide={['kind']}
          />
        </>
      }
    />
  );
}
