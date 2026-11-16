'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  addComment, addMember, Comment, createProject, deleteComment, deleteMilestone, deleteProject, deleteTask, loadProject, loadProjects, Member, Milestone,
  PRIORITIES, progress, Project, PROJECT_STATUSES, removeMember, Role, saveMilestone, saveTask, setMemberRole, STATUSES, Task, TaskStatus, updateProject, who,
} from '@/lib/projects';
import { supabaseConfigured } from '@/lib/supabase';
import { fmtDate, today } from '@/lib/util';
import { Card, CopyBtn, Empty, FullView, Popup, Stat, Stats } from './ui';

/*
 * 🤝 Vision and Goals › Projects: projects you work on with other people (app development, design…). You add them by
 * the email or phone they log in with, as an ✏️ editor or a 👀 viewer; they open the app with their own login and see
 * these projects only, nothing else of yours. Each has a 📋 board of tasks and 🏁 milestones on a timeline.
 */
type Row = Project & { role: Role; members: Member[]; tasks: { id: string; status: string }[] };
const ROLE_L: Record<Role, string> = { owner: '👑 Owner', editor: '✏️ Editor', viewer: '👀 Viewer' };
const PRI_IC: Record<string, string> = { High: '🔴', Medium: '🟠', Low: '🟢' };

/** Load, then again every 30 seconds while the page is open (others may be changing it too). */
function usePoll<T>(load: () => Promise<T>, deps: any[]) {
  const [data, setData] = useState<T | null>(null);
  const [err, setErr] = useState('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(async () => { try { setData(await load()); setErr(''); } catch (e: any) { setErr(e?.message || 'Couldn’t load projects.'); } }, deps);
  useEffect(() => {
    run();
    const t = setInterval(() => { if (!document.hidden) run(); }, 30000);
    return () => clearInterval(t);
  }, [run]);
  return { data, err, reload: run };
}

export function Projects() {
  const { data, err, reload } = usePoll(loadProjects, []);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  if (!supabaseConfigured) return <Empty>Projects need the online account (Supabase), which isn’t set up here.</Empty>;
  if (err && !data) return <Empty>⚠️ {err}</Empty>;
  if (!data) return <p className="mu">Loading projects…</p>;
  const { me, projects } = data;
  const cur = projects.find((p) => p.id === open);
  const mine = projects.filter((p) => p.role === 'owner'), shared = projects.filter((p) => p.role !== 'owner');
  const card = (p: Row) => (
    <button key={p.id} type="button" className="hc prj-card" onClick={() => setOpen(p.id)}>
      <h3>📁 {p.name}</h3>
      <div className="row"><span className="mu">Status</span><b>{p.status}</b></div>
      <div className="row"><span className="mu">Tasks</span><b>{p.tasks.filter((t) => t.status === 'done').length} / {p.tasks.length} done</b></div>
      <div className="prj-bar" aria-label={`${progress(p.tasks)}% done`}><i style={{ width: `${progress(p.tasks)}%` }} /></div>
      <div className="row"><span className="mu">{p.due_on ? `Due ${fmtDate(p.due_on)}` : 'No due date'}</span><b>{ROLE_L[p.role]}</b></div>
      <div className="row"><span className="mu">👥 {p.members.length + 1} people</span>{p.role !== 'owner' ? <small className="mu">by {who(p.owner_email)}</small> : null}</div>
    </button>
  );
  return (
    <div className="prj">
      <p className="mu" style={{ marginTop: 0 }}>
        🤝 Work on projects with other people. Add them by the email or phone they log in with: they see <b>only the projects you share</b>, nothing else of yours.
        You log in as <b>{who(me)}</b> <CopyBtn text={me} />, which is what others add you by.
      </p>
      <div className="lbar" style={{ justifyContent: 'space-between' }}>
        <Stats>
          <Stat l="📁 Projects" v={projects.length} s={`${mine.length} yours · ${shared.length} shared with you`} />
          <Stat l="✅ Tasks done" v={`${projects.reduce((a, p) => a + p.tasks.filter((t) => t.status === 'done').length, 0)} / ${projects.reduce((a, p) => a + p.tasks.length, 0)}`} />
        </Stats>
        <button type="button" className="btn" onClick={() => setAdding(true)}>＋ New project</button>
      </div>
      {!projects.length ? <Empty>No projects yet: ＋ New project, then add the people working on it.</Empty> : null}
      {mine.length ? <><h3>👑 Your projects</h3><div className="hg">{mine.map(card)}</div></> : null}
      {shared.length ? <><h3>🤝 Shared with you</h3><div className="hg">{shared.map(card)}</div></> : null}
      {adding ? <ProjectForm onClose={() => setAdding(false)} onSaved={(id) => { setAdding(false); reload(); setOpen(id); }} /> : null}
      {cur ? <ProjectPage p={cur} me={me} onClose={() => { setOpen(null); reload(); }} onChanged={reload} /> : null}
    </div>
  );
}

function ProjectForm({ p, onClose, onSaved }: { p?: Row; onClose: () => void; onSaved: (id: string) => void }) {
  const [err, setErr] = useState('');
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const row = { name: String(fd.get('name') || '').trim(), about: String(fd.get('about') || ''), status: String(fd.get('status') || 'Active'), start_on: String(fd.get('start_on') || '') || null, due_on: String(fd.get('due_on') || '') || null };
    if (!row.name) return setErr('Give the project a name.');
    try { if (p) { await updateProject(p.id, row); onSaved(p.id); } else onSaved((await createProject(row)).id); } catch (x: any) { setErr(x?.message || 'Couldn’t save.'); }
  };
  return (
    <Popup title={p ? `✏️ ${p.name}` : '📁 New project'} onClose={onClose}>
      <form onSubmit={save}>
        <label>📁 Project name<input name="name" defaultValue={p?.name || ''} required autoFocus placeholder="e.g. Life Manager app, Logo redesign" /></label>
        <label>🔖 Status<select name="status" defaultValue={p?.status || 'Active'}>{PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>▶️ Starts<input type="date" name="start_on" defaultValue={p?.start_on || ''} /></label>
        <label>🏁 Due<input type="date" name="due_on" defaultValue={p?.due_on || ''} /></label>
        <label className="fnotes">📝 About<textarea name="about" rows={3} defaultValue={p?.about || ''} placeholder="What it is, the goal, links…" /></label>
        {err ? <p style={{ color: 'var(--rd)', margin: 0 }}>{err}</p> : null}
        <div className="modal-act"><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button className="btn">{p ? 'Save' : 'Create project'}</button></div>
      </form>
    </Popup>
  );
}

function ProjectPage({ p, me, onClose, onChanged }: { p: Row; me: string; onClose: () => void; onChanged: () => void }) {
  const { data, err, reload } = usePoll(() => loadProject(p.id), [p.id]);
  const [tab, setTab] = useState<'board' | 'ms' | 'people' | 'about'>('board');
  const [task, setTask] = useState<Partial<Task> | null>(null);
  const [editing, setEditing] = useState(false);
  const canEdit = p.role !== 'viewer';
  const people = [{ email: p.owner_email, name: '', role: 'owner' as const }, ...p.members].filter((m) => m.email);
  const tasks = data?.tasks || [], milestones = data?.milestones || [];
  const late = tasks.filter((t) => t.status !== 'done' && t.due_on && t.due_on < today()).length;
  const act = async (fn: () => Promise<unknown>) => { try { await fn(); await reload(); onChanged(); } catch (e: any) { alert(e?.message || 'Couldn’t save that.'); } };
  return (
    <FullView title={<>📁 {p.name}</>} onClose={onClose} onEdit={p.role !== 'viewer' ? () => setEditing(true) : undefined}
      meta={<span className="mu">{ROLE_L[p.role]} · {p.status}{p.due_on ? ` · due ${fmtDate(p.due_on)}` : ''} · {progress(tasks)}% done</span>}>
      {err ? <p style={{ color: 'var(--rd)' }}>⚠️ {err}</p> : null}
      <Stats>
        <Stat l="✅ Done" v={`${tasks.filter((t) => t.status === 'done').length} / ${tasks.length}`} s={`${progress(tasks)}%`} />
        <Stat l="🔨 In progress" v={tasks.filter((t) => t.status === 'doing' || t.status === 'review').length} />
        <Stat l="⏰ Overdue" v={late} c={late ? 'var(--rd)' : undefined} />
        <Stat l="🏁 Milestones" v={`${milestones.filter((m) => m.done).length} / ${milestones.length}`} s="reached" />
      </Stats>
      <div className="sub" role="tablist" aria-label="Project">
        {([['board', '📋 Board'], ['ms', '🏁 Milestones'], ['people', `👥 People (${people.length})`], ['about', 'ℹ️ About']] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {!data ? <p className="mu">Loading…</p> : tab === 'board' ? (
        <Board tasks={tasks} milestones={milestones} people={people} canEdit={canEdit}
          onOpen={(t) => setTask(t)} onAdd={(status) => setTask({ status, priority: 'Medium' })}
          onMove={(t, status) => act(() => saveTask({ id: t.id, project_id: p.id, status }))} />
      ) : tab === 'ms' ? (
        <Milestones list={milestones} tasks={tasks} canEdit={canEdit} onSave={(m) => act(() => saveMilestone({ ...m, project_id: p.id }))} onDelete={(m) => act(() => deleteMilestone(m.id))} />
      ) : tab === 'people' ? (
        <People p={p} me={me} people={people} onAct={act} />
      ) : (
        <Card>{p.about ? <p style={{ whiteSpace: 'pre-wrap', marginTop: 0 }}>{p.about}</p> : <p className="mu" style={{ marginTop: 0 }}>Nothing written about this project yet.</p>}
          <p className="mu" style={{ marginBottom: 0 }}>▶️ {p.start_on ? fmtDate(p.start_on) : 'No start date'} · 🏁 {p.due_on ? fmtDate(p.due_on) : 'No due date'} · 👑 {who(p.owner_email)}</p>
          {p.role === 'owner' ? <button type="button" className="fclear" style={{ marginTop: 10, color: 'var(--rd)' }} onClick={() => { if (confirm(`Delete “${p.name}” with all its tasks and milestones, for everyone?`)) act(() => deleteProject(p.id)).then(onClose); }}>🗑️ Delete project</button> : null}
        </Card>
      )}
      {task ? <TaskForm t={task} p={p} people={people} milestones={milestones} comments={(data?.comments || []).filter((c) => c.task_id === task.id)} me={me} canEdit={canEdit}
        onClose={() => setTask(null)} onSave={(t) => act(() => saveTask({ ...t, project_id: p.id })).then(() => setTask(null))}
        onDelete={(t) => act(() => deleteTask(t.id!)).then(() => setTask(null))}
        onComment={(body) => act(() => addComment(p.id, task.id!, body))} onUncomment={(c) => act(() => deleteComment(c.id))} /> : null}
      {editing ? <ProjectForm p={p} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); onChanged(); }} /> : null}
    </FullView>
  );
}

function Board({ tasks, milestones, people, canEdit, onOpen, onAdd, onMove }: { tasks: Task[]; milestones: Milestone[]; people: { email: string; name: string }[]; canEdit: boolean; onOpen: (t: Task) => void; onAdd: (s: TaskStatus) => void; onMove: (t: Task, s: TaskStatus) => void }) {
  const [mine, setMine] = useState('');
  const nameOf = (e: string) => who(e, people.find((x) => x.email === e)?.name);
  const shown = mine ? tasks.filter((t) => t.assignee === mine) : tasks;
  return (
    <>
      <div className="lbar" style={{ gap: 8 }}>
        <select value={mine} onChange={(e) => setMine(e.target.value)} aria-label="Assigned to" style={{ width: 'auto' }}>
          <option value="">👥 Everyone’s tasks</option>
          {people.map((m) => <option key={m.email} value={m.email}>👤 {nameOf(m.email)}</option>)}
        </select>
      </div>
      <div className="prj-board">
        {STATUSES.map(([s, l], si) => {
          const col = shown.filter((t) => t.status === s).sort((a, b) => a.ord - b.ord || a.updated_at.localeCompare(b.updated_at));
          return (
            <section key={s} className={`prj-col ${s}`}>
              <h4>{l} <span className="mu">{col.length}</span></h4>
              {col.map((t) => (
                <div key={t.id} className="prj-task" role="button" tabIndex={0} onClick={() => onOpen(t)} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(t); }}>
                  <b>{t.title}</b>
                  <div className="prj-task-m">
                    <span title={`${t.priority} priority`}>{PRI_IC[t.priority] || ''}</span>
                    {t.assignee ? <span className="tag">👤 {nameOf(t.assignee)}</span> : null}
                    {t.due_on ? <span className={'tag' + (t.status !== 'done' && t.due_on < today() ? ' prj-late' : '')}>📅 {fmtDate(t.due_on)}</span> : null}
                    {t.milestone_id ? <span className="tag">🏁 {milestones.find((m) => m.id === t.milestone_id)?.title || ''}</span> : null}
                  </div>
                  {canEdit ? (
                    <div className="prj-move" onClick={(e) => e.stopPropagation()}>
                      {si > 0 ? <button type="button" className="x" title={`Move to ${STATUSES[si - 1][1]}`} aria-label={`Move ${t.title} back`} onClick={() => onMove(t, STATUSES[si - 1][0])}>◀</button> : null}
                      {si < STATUSES.length - 1 ? <button type="button" className="x" title={`Move to ${STATUSES[si + 1][1]}`} aria-label={`Move ${t.title} on`} onClick={() => onMove(t, STATUSES[si + 1][0])}>▶</button> : null}
                    </div>
                  ) : null}
                </div>
              ))}
              {canEdit ? <button type="button" className="fclear prj-add" onClick={() => onAdd(s)}>＋ Add task</button> : null}
            </section>
          );
        })}
      </div>
    </>
  );
}

function TaskForm({ t, p, people, milestones, comments, me, canEdit, onClose, onSave, onDelete, onComment, onUncomment }: {
  t: Partial<Task>; p: Row; people: { email: string; name: string }[]; milestones: Milestone[]; comments: Comment[]; me: string; canEdit: boolean;
  onClose: () => void; onSave: (t: Partial<Task>) => void; onDelete: (t: Partial<Task>) => void; onComment: (body: string) => void; onUncomment: (c: Comment) => void;
}) {
  const [note, setNote] = useState('');
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const title = String(fd.get('title') || '').trim();
    if (!title) return;
    onSave({ id: t.id, title, notes: String(fd.get('notes') || ''), status: String(fd.get('status')) as TaskStatus, priority: String(fd.get('priority')), assignee: String(fd.get('assignee') || ''), due_on: String(fd.get('due_on') || '') || null, milestone_id: String(fd.get('milestone_id') || '') || null });
  };
  const nameOf = (e: string) => who(e, people.find((x) => x.email === e)?.name);
  return (
    <Popup title={t.id ? `📋 ${t.title}` : `＋ New task · ${p.name}`} onClose={onClose}>
      <form onSubmit={save}>
        <fieldset disabled={!canEdit} style={{ border: 0, padding: 0, margin: 0, display: 'contents' }}>
          <label>📋 Task<input name="title" defaultValue={t.title || ''} required autoFocus={!t.id} placeholder="e.g. Design the login screen" /></label>
          <label>🔖 Status<select name="status" defaultValue={t.status || 'todo'}>{STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label>🚩 Priority<select name="priority" defaultValue={t.priority || 'Medium'}>{PRIORITIES.map((x) => <option key={x} value={x}>{PRI_IC[x]} {x}</option>)}</select></label>
          <label>👤 Assigned to<select name="assignee" defaultValue={t.assignee || ''}><option value="">— No one yet</option>{people.map((m) => <option key={m.email} value={m.email}>{nameOf(m.email)}</option>)}</select></label>
          <label>📅 Due<input type="date" name="due_on" defaultValue={t.due_on || ''} /></label>
          <label>🏁 Milestone<select name="milestone_id" defaultValue={t.milestone_id || ''}><option value="">—</option>{milestones.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
          <label className="fnotes">📝 Details<textarea name="notes" rows={4} defaultValue={t.notes || ''} placeholder="What to do, links, acceptance criteria…" /></label>
        </fieldset>
        {t.id && t.updated_by ? <p className="mu" style={{ margin: 0, fontSize: 12, flexBasis: '100%' }}>Last changed by {who(t.updated_by)}{t.created_by ? ` · added by ${who(t.created_by)}` : ''}</p> : null}
        {canEdit ? (
          <div className="modal-act">
            {t.id ? <button type="button" className="fclear" style={{ marginRight: 'auto', color: 'var(--rd)' }} onClick={() => { if (confirm(`Delete “${t.title}”?`)) onDelete(t); }}>🗑️ Delete</button> : null}
            <button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button className="btn">{t.id ? 'Save' : 'Add task'}</button>
          </div>
        ) : <p className="mu" style={{ margin: 0 }}>👀 You can view this project and comment; an editor or the owner changes tasks.</p>}
      </form>
      {t.id ? (
        <div className="prj-comments">
          <h4>💬 Comments</h4>
          {comments.map((c) => (
            <div key={c.id} className="prj-comment"><b>{who(c.author)}</b> <small className="mu">{new Date(c.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</small>
              {c.author === me || p.role === 'owner' ? <button type="button" className="x" aria-label="Delete comment" onClick={() => onUncomment(c)}>✕</button> : null}
              <p>{c.body}</p></div>
          ))}
          <form onSubmit={(e) => { e.preventDefault(); if (note.trim()) { onComment(note.trim()); setNote(''); } }} className="prj-comment-add">
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Write a comment…" aria-label="Comment" />
            <button className="btn" disabled={!note.trim()}>Send</button>
          </form>
        </div>
      ) : null}
    </Popup>
  );
}

function Milestones({ list, tasks, canEdit, onSave, onDelete }: { list: Milestone[]; tasks: Task[]; canEdit: boolean; onSave: (m: Partial<Milestone>) => void; onDelete: (m: Milestone) => void }) {
  const [edit, setEdit] = useState<Partial<Milestone> | null>(null);
  const dated = list.filter((m) => m.start_on || m.due_on);
  const days = (d: string) => new Date(d + 'T12:00').getTime() / 864e5;
  const from = dated.length ? Math.min(...dated.map((m) => days((m.start_on || m.due_on)!))) : 0;
  const to = dated.length ? Math.max(...dated.map((m) => days((m.due_on || m.start_on)!)), from + 1) : 1;
  const pos = (d: string) => `${((days(d) - from) / (to - from)) * 100}%`;
  const ofM = (m: Milestone) => tasks.filter((t) => t.milestone_id === m.id);
  return (
    <>
      {dated.length ? (
        <Card title="🗓️ Timeline">
          <div className="prj-tl">
            {dated.map((m) => { const a = m.start_on || m.due_on!, b = m.due_on || m.start_on!; return (
              <div key={m.id} className="prj-tl-row">
                <span className="prj-tl-name">{m.done ? '✅' : '🏁'} {m.title}</span>
                <span className="prj-tl-track"><i className={m.done ? 'done' : b < today() ? 'late' : ''} style={{ left: pos(a), width: `max(6px, calc(${pos(b)} - ${pos(a)}))` }} title={`${fmtDate(a)} – ${fmtDate(b)} · ${progress(ofM(m))}% of its tasks done`} /></span>
              </div>
            ); })}
            {today() >= new Date(from * 864e5).toISOString().slice(0, 10) && today() <= new Date(to * 864e5).toISOString().slice(0, 10) ? <span className="prj-tl-now" style={{ left: `calc(140px + (100% - 140px) * ${(days(today()) - from) / (to - from)})` }} title="Today" /> : null}
          </div>
        </Card>
      ) : null}
      <Card title="🏁 Milestones">
        {!list.length ? <p className="mu" style={{ marginTop: 0 }}>No milestones yet: add phases like Design → Build → Launch, then file tasks under them.</p> : null}
        {list.map((m) => (
          <div key={m.id} className="row prj-ms">
            <span>
              <input type="checkbox" checked={m.done} disabled={!canEdit} onChange={(e) => onSave({ id: m.id, done: e.target.checked })} aria-label={`Reached: ${m.title}`} />{' '}
              <b>{m.title}</b> <span className="mu">{m.start_on ? fmtDate(m.start_on) : ''}{m.start_on && m.due_on ? ' – ' : ''}{m.due_on ? fmtDate(m.due_on) : ''} · {ofM(m).filter((t) => t.status === 'done').length}/{ofM(m).length} tasks</span>
            </span>
            {canEdit ? <span><button type="button" className="x" aria-label={`Edit ${m.title}`} onClick={() => setEdit(m)}>✏️</button><button type="button" className="x" aria-label={`Delete ${m.title}`} onClick={() => { if (confirm(`Delete milestone “${m.title}”? Its tasks stay.`)) onDelete(m); }}>✕</button></span> : null}
          </div>
        ))}
        {canEdit ? <button type="button" className="fclear" onClick={() => setEdit({ ord: list.length })}>＋ Add milestone</button> : null}
      </Card>
      {edit ? (
        <Popup title={edit.id ? `✏️ ${edit.title}` : '🏁 New milestone'} onClose={() => setEdit(null)}>
          <form onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const title = String(fd.get('title') || '').trim(); if (!title) return; onSave({ id: edit.id, ord: edit.ord, title, start_on: String(fd.get('start_on') || '') || null, due_on: String(fd.get('due_on') || '') || null }); setEdit(null); }}>
            <label>🏁 Milestone<input name="title" defaultValue={edit.title || ''} required autoFocus placeholder="e.g. Design ready, Beta launch" /></label>
            <label>▶️ Starts<input type="date" name="start_on" defaultValue={edit.start_on || ''} /></label>
            <label>🏁 Due<input type="date" name="due_on" defaultValue={edit.due_on || ''} /></label>
            <div className="modal-act"><button type="button" className="btn ghost" onClick={() => setEdit(null)}>Cancel</button><button className="btn">Save</button></div>
          </form>
        </Popup>
      ) : null}
    </>
  );
}

function People({ p, me, people, onAct }: { p: Row; me: string; people: { email: string; name: string; role: string }[]; onAct: (fn: () => Promise<unknown>) => void }) {
  const [typed, setTyped] = useState(''), [name, setName] = useState(''), [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const owner = p.role === 'owner';
  return (
    <Card title="👥 People on this project">
      {people.map((m) => (
        <div key={m.email} className="row">
          <span>👤 <b>{who(m.email, m.name)}</b>{m.email === me ? <span className="mu"> (you)</span> : null}{m.name ? <span className="mu"> · {who(m.email)}</span> : null}</span>
          {m.role === 'owner' ? <b>{ROLE_L.owner}</b> : owner ? (
            <span>
              <select value={m.role} style={{ width: 'auto' }} onChange={(e) => onAct(() => setMemberRole(p.id, m.email, e.target.value as 'editor' | 'viewer'))} aria-label={`Role of ${who(m.email)}`}><option value="editor">✏️ Editor</option><option value="viewer">👀 Viewer</option></select>
              <button type="button" className="x" aria-label={`Remove ${who(m.email)}`} onClick={() => { if (confirm(`Remove ${who(m.email, m.name)} from “${p.name}”? They lose access at once.`)) onAct(() => removeMember(p.id, m.email)); }}>✕</button>
            </span>
          ) : <b>{ROLE_L[m.role as Role]}</b>}
        </div>
      ))}
      {owner ? (
        <form className="prj-add-member" onSubmit={(e) => { e.preventDefault(); if (!typed.trim()) return; onAct(() => addMember(p.id, typed, role, name.trim())); setTyped(''); setName(''); }}>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Their login email or phone number" aria-label="Email or phone" />
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name (optional)" aria-label="Name" />
          <select value={role} onChange={(e) => setRole(e.target.value as 'editor' | 'viewer')} aria-label="Role" style={{ width: 'auto' }}><option value="editor">✏️ Editor</option><option value="viewer">👀 Viewer</option></select>
          <button className="btn">＋ Add person</button>
        </form>
      ) : null}
      <p className="mu" style={{ fontSize: 12, marginBottom: 0 }}>✏️ Editors add and change tasks and milestones · 👀 viewers look and comment · only the owner adds or removes people and deletes the project. Someone new signs up in the app with that email (or phone) and finds this project under Vision and Goals › 🤝 Projects.</p>
    </Card>
  );
}
