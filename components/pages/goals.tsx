'use client';
import { useState } from 'react';
import { bizIds, jobLabel, onSide, Side, sideDefaults } from '@/lib/config';
import { useStore } from '@/lib/store';
import { fmtDate, today } from '@/lib/util';
import { PROD_CATS_KEY, prodLabel } from '@/lib/categories';
import { Bar, ChartModeToggle, Pie, Stat, Stats, Tabbed, useChartMode } from '../ui';
import { AttImg, checkItems, ChecklistView, Crud, Hint, LinkText, safeText } from '../Crud';

/** Sub tasks ticked off, as "3 / 5". */
const stepsDone = (g: any) => { const s = checkItems(g.steps); return s.length ? `${s.filter((x) => x.d).length} / ${s.length}` : ''; };

/** 🌟 Your personal vision and mission statement, at the top of Goals (one for you, not per goal). */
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
 * Goals: anything you're aiming for or working to finish, from a lifetime dream to a piece of work with a deadline. Each can have
 * a time horizon, dates, sub tasks, progress and a status; one can sit under another, and tasks link to it under Todo.
 */
export function Goals() {
  const { list, patch } = useStore();
  const all = list('goal');
  const tasksFor = (g: any) => list('todo').filter((t: any) => String(t.goal) === String(g.id));
  const t0 = today();
  const card = (g: any) => {
    const open = tasksFor(g).filter((t: any) => t.status !== 'Completed');
    const done = g.status === 'Achieved';
    const forWork = bizIds(g).map((id) => (id.startsWith('wk:') ? jobLabel(list('wk').find((j: any) => `wk:${j.id}` === id) || {}) : list('biz').find((b: any) => String(b.id) === id)?.name)).filter(Boolean);
    return (
      <>
        {g.photo ? <AttImg att={g.photo} alt={safeText(g.title)} className="cph fit" /> : <div className="cph">🏔️</div>}
        <h4>{done ? '🏆 ' : ''}{safeText(g.title)}</h4>
        <div className="mu" style={{ fontSize: 13 }}>
          {[forWork.length ? `🏢 ${forWork.join(', ')}` : '', g.horizon, g.start ? `▶️ ${fmtDate(g.start)}` : '', g.area ? prodLabel(list(PROD_CATS_KEY), g.area) : '', g.by ? `🎯 ${fmtDate(g.by)}${!done && g.by < t0 ? ' (passed)' : ''}` : '', g.status || 'Not started'].filter(Boolean).join(' · ')}
        </div>
        {g.prog !== undefined && g.prog !== '' ? <><Bar pct={+g.prog || 0} /><small className="mu">📈 {+g.prog || 0}%</small></> : null}
        {g.why ? <p style={{ margin: '4px 0', fontSize: 13, whiteSpace: 'pre-line' }}>💭 <LinkText text={g.why} /></p> : null}
        {g.measure ? <div style={{ fontSize: 13 }}>📏 Done when: <LinkText text={g.measure} /></div> : null}
        {checkItems(g.steps).length ? <div style={{ fontSize: 13 }}><span className="mu">🪜 Sub tasks {stepsDone(g)}</span><ChecklistView v={g.steps} onSet={(v) => patch('goal', g.id, { steps: v, edited: new Date().toISOString() })} /></div> : null}
        {tasksFor(g).length ? <div className="mu" style={{ fontSize: 12 }}>✅ {open.length} open task{open.length === 1 ? '' : 's'} of {tasksFor(g).length} towards it</div> : null}
      </>
    );
  };
  const [mode, setMode] = useChartMode('goals');
  const count = (rows: any[], key: (g: any) => string) => rows.reduce((a: Record<string, number>, g: any) => { const k = key(g); a[k] = (a[k] || 0) + 1; return a; }, {});
  const body = (side: Side) => (
    <>
      <Statement />
      <Hint>Anything you’re aiming for or working to finish, from a lifetime dream to a piece of work with a deadline. Put one under another with Part of, break it into sub tasks, and link everyday tasks to it from Todo.</Hint>
      <Crud
        key={side}
        k="goal"
      reorderable
        filter={(g) => onSide(g, side)}
        empty="No goals yet — add what you want to achieve."
        editable
        photoInTitle
        confirmDelete="goal"
        parentField="parent"
        childLabel="sub-goal"
        defaults={{ ...sideDefaults(side), status: 'Not started' }}
        card={card}
        // the table shows just these, in this order, then created / edited
        tableOrder={['title', 'why', 'status', 'area', 'steps', 'horizon', 'start', 'by']}
        tableHide={['share', 'biz', 'photo', 'measure', 'prog', 'notes']}
      />
    </>
  );
  return (
    <Tabbed
      label="👤 Personal"
      analytics={
        all.length ? (
          <>
            <Stats>
              <Stat l="🏔️ Goals" v={all.length} />
              <Stat l="▶️ In progress" v={all.filter((g: any) => g.status === 'In progress').length} />
              <Stat l="🏆 Achieved" v={all.filter((g: any) => g.status === 'Achieved').length} />
              <Stat l="⏰ Date passed" v={all.filter((g: any) => g.by && g.by < t0 && !['Achieved', 'Dropped'].includes(g.status)).length} s="not achieved yet" />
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
}
