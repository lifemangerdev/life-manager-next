'use client';
import { type ComponentPropsWithoutRef, FormEvent, Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PickField, workPickOptions } from './Crud';
import { InlineTableCell } from './crud/InlineTableCell';
import { placeManyIn, usePointerSort } from './PointerSort';
import {
  addComment, addMember, Comment, createProject, deleteComment, deleteProject, deleteTask, loadProject, loadProjects, Member,
  memberEmail, Guest, guestComment, guestDeleteTask, guestLoad, guestSaveTask, guestUncomment, loadCovers, OPEN_PROJECT, PRIORITIES, progress, Project, PROJECT_STATUSES, removeMember, Role, saveTask, setMemberSees, shareWith, joinLink, setMemberRole, STATUSES, Task, TaskStatus, updateProject, who,
} from '@/lib/projects';
import { supabaseConfigured } from '@/lib/supabase';
import { shrinkImage, useStore } from '@/lib/store';
import { useScope } from '@/lib/scope';
import { jobLabel, tabBiz } from '@/lib/config';
import { fmtDate, today } from '@/lib/util';
import { Card, CopyBtn, Empty, FullView, Popup, Stat, Stats } from './ui';

/*
 * 🤝 Vision and Goals › Projects: projects you work on with other people (app development, design…). You add them by
 * the email or phone they log in with, as an ✏️ editor or a 👀 viewer; they open the app with their own login and see
 * these projects only, nothing else of yours. Each has a 📋 board of tasks.
 */
type Row = Project & { role: Role; sees?: boolean; members: Member[]; tasks: { id: string; status: string }[] };
const ROLE_L: Record<Role, string> = { owner: '👑 Owner', editor: '✏️ Editor', viewer: '👀 Viewer' };
const tableInput = (label: string, value: string, type = 'text', required = false) =>
  <input name="value" aria-label={label} defaultValue={value} type={type} required={required} autoFocus />;
const tableSelect = (label: string, current: string, options: [string, string][]) =>
  <select name="value" aria-label={label} defaultValue={current} autoFocus>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>;
const tableValue = (form: HTMLFormElement) => String(new FormData(form).get('value') || '').trim();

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

/** Your businesses and current jobs a project can be for: [key ("<id>" / "wk:<id>"), label]. */
function useWorks(): [string, string][] {
  const { list } = useStore();
  const t = today();
  return [
    ...tabBiz(list).map((b: any) => [String(b.id), `🏢 ${b.name || 'Business'}`] as [string, string]),
    ...list('wk').filter((j: any) => !j.end || j.end >= t).map((j: any) => [`wk:${j.id}`, jobLabel(j)] as [string, string]),
  ];
}

export function Projects() {
  const { data, err, reload } = usePoll(loadProjects, []);
  // 👤 / 💼 the switch, then tabs: All → Personal → each business / job (in Work mode: All → each business / job)
  const scope = useScope();
  const works = useWorks();
  const [tab, setTab] = useState('all');
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  // 🖼️ covers: once, and again after one changes
  const [covers, setCovers] = useState<Record<string, string>>({});
  const [coversAt, setCoversAt] = useState(0);
  useEffect(() => { if (supabaseConfigured) loadCovers().then(setCovers).catch(() => {}); }, [coversAt]);
  // ☰ table · ▦ gallery · ¶ list (remembered in this browser)
  const [view, setViewState] = useState<'table' | 'gallery' | 'list'>('gallery');
  useEffect(() => { try { const v = localStorage.getItem('lifemgr-view-projects'); if (v === 'table' || v === 'gallery' || v === 'list') setViewState(v); } catch {} }, []);
  const setView = (v: 'table' | 'gallery' | 'list') => { setViewState(v); try { localStorage.setItem('lifemgr-view-projects', v); } catch {} };
  // 🔗 just joined through a link: that project opens
  useEffect(() => { try { const id = localStorage.getItem(OPEN_PROJECT); if (id) { localStorage.removeItem(OPEN_PROJECT); setOpen(id); } } catch {} }, []);
  if (!supabaseConfigured) return <Empty>Projects need the online account (Supabase), which isn’t set up here.</Empty>;
  if (err && !data) return <Empty>⚠️ {err}</Empty>;
  if (!data) return <p className="mu">Loading projects…</p>;
  const { me, projects } = data;
  const cur = projects.find((p) => p.id === open);
  const onSide = (p: Row) => scope === 'all' || (scope === 'life' ? p.side !== 'Work' : p.side === 'Work');
  const inTab = (p: Row) => tab === 'all' || (tab === 'life' ? p.side !== 'Work' : p.side === 'Work' && p.biz === tab);
  const tabs: [string, string][] = scope === 'life' ? [] : [['all', scope === 'work' ? '🗂️ All work' : '🗂️ All'], ...(scope === 'all' ? [['life', '👤 Personal'] as [string, string]] : []), ...works];
  const workName = (k: string) => works.find(([w]) => w === k)?.[1] || '';
  // the people you share with see the projects you add them to whatever your switch says; yours follow it
  const mine = projects.filter((p) => p.role === 'owner' && onSide(p) && inTab(p)), shared = projects.filter((p) => p.role !== 'owner');
  const newDefaults = { side: (scope === 'work' || (tab !== 'all' && tab !== 'life') ? 'Work' : 'Personal') as 'Personal' | 'Work', biz: tab !== 'all' && tab !== 'life' ? tab : works.length === 1 && scope === 'work' ? works[0][0] : '' };
  const card = (p: Row) => (
    <button key={p.id} type="button" className="hc prj-card" onClick={() => setOpen(p.id)}>
      {covers[p.id] ? <img src={covers[p.id]} alt="" className="hc-cover" /> : null}
      <h3>📁 {p.name}</h3>
      <div className="row"><span className="mu">{p.side === 'Work' ? workName(p.biz) || '💼 Work' : '👤 Personal'}</span><b>{p.status}</b></div>
      <div className="row"><span className="mu">Tasks</span><b>{p.tasks.filter((t) => t.status === 'done').length} / {p.tasks.length} done</b></div>
      <div className="prj-bar" aria-label={`${progress(p.tasks)}% done`}><i style={{ width: `${progress(p.tasks)}%` }} /></div>
      <div className="row"><span className="mu">{p.due_on ? `Due ${fmtDate(p.due_on)}` : 'No due date'}</span><b>{ROLE_L[p.role]}</b></div>
      <div className="row"><span className="mu">👥 {p.members.length + 1} people</span>{p.role !== 'owner' ? <small className="mu">by {who(p.owner_email)}</small> : null}</div>
    </button>
  );
  const done = (p: Row) => p.tasks.filter((t) => t.status === 'done').length;
  const table = (rows: Row[]) => (
    <div className="tw"><table>
      <thead><tr><th>Project</th><th>Status</th><th>Progress</th><th>Due</th><th>People</th><th>Your role</th></tr></thead>
      <tbody>{rows.map((p) => {
        const save = (field: 'name' | 'status' | 'due_on') => p.role === 'viewer' ? undefined : async (form: HTMLFormElement) => {
          const value = tableValue(form);
          if (field === 'name' && !value) return 'Enter a project name.';
          await updateProject(p.id, { [field]: field === 'due_on' ? value || null : value });
          await reload();
        };
        return <tr key={p.id} onClick={(e) => {
          if (!(e.target as HTMLElement).closest('[data-cell-editable], button')) setOpen(p.id);
        }}>
          <InlineTableCell label="Project" className="tname" editor={tableInput('Project', p.name, 'text', true)} save={save('name')}>
            {covers[p.id] ? <img src={covers[p.id]} alt="" className="logo" /> : null}<b>📁 {p.name}</b>{p.role !== 'owner' ? <small className="mu"> · by {who(p.owner_email)}</small> : null}
            <button type="button" className="x name-open" aria-label={`Open ${p.name}`} onClick={() => setOpen(p.id)}>📄</button>
          </InlineTableCell>
          <InlineTableCell label="Status" editor={tableSelect('Status', p.status, PROJECT_STATUSES.map((status) => [status, status]))} save={save('status')}>{p.status}</InlineTableCell>
          <td>{done(p)} / {p.tasks.length} <span className="mu">({progress(p.tasks)}%)</span></td>
          <InlineTableCell label="Due" editor={tableInput('Due', p.due_on || '', 'date')} save={save('due_on')}>{p.due_on ? fmtDate(p.due_on) : '—'}</InlineTableCell>
          <td>{p.members.length + 1}</td>
          <td>{ROLE_L[p.role]}</td>
        </tr>;
      })}</tbody>
    </table></div>
  );
  const listV = (rows: Row[]) => (
    <div className="card"><ul className="prj-list">{rows.map((p) => (
      <li key={p.id} className="withpic">{covers[p.id] ? <img src={covers[p.id]} alt="" className="logo" /> : null}<button type="button" className="ov-open" onClick={() => setOpen(p.id)}>📁 <b>{p.name}</b></button>
        <span className="mu"> · {p.status} · {done(p)}/{p.tasks.length} done{p.due_on ? ` · due ${fmtDate(p.due_on)}` : ''} · {ROLE_L[p.role]}</span></li>
    ))}</ul></div>
  );
  const show = (rows: Row[]) => (view === 'table' ? table(rows) : view === 'list' ? listV(rows) : <div className="hg">{rows.map(card)}</div>);
  const views = (
    <div className="vtog" role="group" aria-label="Project view">
      {([['gallery', '▦', 'Gallery'], ['table', '☰', 'Table'], ['list', '¶', 'List']] as const).map(([value, icon, label]) => (
        <button key={value} type="button" className={view === value ? 'on' : ''} aria-pressed={view === value} onClick={() => setView(value)}>{icon} {label}</button>
      ))}
    </div>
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
      {tabs.length > 1 ? <div className="sub" role="tablist" aria-label="Personal or work">{tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div> : null}
      {projects.length && !mine.length && !shared.length ? <Empty>No projects here yet: ＋ New project.</Empty> : null}
      {!projects.length ? <Empty>No projects yet: ＋ New project, then add the people working on it.</Empty> : null}
      {mine.length ? (
        <section aria-labelledby="your-projects-heading">
          <div className="prj-section-heading">
            <h3 id="your-projects-heading">👑 Your projects</h3>
            {views}
          </div>
          {show(mine)}
        </section>
      ) : null}
      {shared.length ? (
        <section aria-labelledby="shared-projects-heading">
          <div className="prj-section-heading">
            <h3 id="shared-projects-heading">🤝 Shared with you</h3>
            {!mine.length ? views : null}
          </div>
          {show(shared)}
        </section>
      ) : null}
      {adding ? <ProjectForm defaults={newDefaults} onClose={() => setAdding(false)} onSaved={(id) => { setAdding(false); reload(); setCoversAt(Date.now()); setOpen(id); }} /> : null}
      {cur ? <ProjectPage p={cur} cover={covers[cur.id]} me={me} onClose={() => { setOpen(null); reload(); }} onChanged={() => { reload(); setCoversAt(Date.now()); }} /> : null}
    </div>
  );
}

function ProjectForm({ p, cover: had, defaults, onClose, onSaved }: { p?: Row; cover?: string; defaults?: { side: 'Personal' | 'Work'; biz: string }; onClose: () => void; onSaved: (id: string) => void }) {
  const [err, setErr] = useState('');
  const works = useWorks();
  const { list } = useStore();
  const [side, setSide] = useState<'Personal' | 'Work'>(p?.side || defaults?.side || 'Personal');
  // 🖼️ the cover: picked here, made small (about 320 px) so it's quick for everyone on the project
  const [cover, setCover] = useState<string | null | undefined>(undefined);
  const shown = cover === undefined ? had : cover;
  const pick = async (f?: File) => { if (!f) return; try { const { th } = await shrinkImage(f); if (th.length > 300000) return setErr('That photo is too big even when made smaller: try another.'); setCover(th); } catch { setErr('Couldn’t read that photo.'); } };
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const row = { name: String(fd.get('name') || '').trim(), about: String(fd.get('about') || ''), status: String(fd.get('status') || 'Active'), side, biz: side === 'Work' ? String(fd.get('biz') || '') : '', start_on: String(fd.get('start_on') || '') || null, due_on: String(fd.get('due_on') || '') || null, ...(cover !== undefined ? { cover } : {}) };
    if (!row.name) return setErr('Give the project a name.');
    try { if (p) { await updateProject(p.id, row); onSaved(p.id); } else onSaved((await createProject(row)).id); } catch (x: any) { setErr(x?.message || 'Couldn’t save.'); }
  };
  return (
    <Popup title={p ? `✏️ ${p.name}` : '📁 New project'} onClose={onClose}>
      <form onSubmit={save}>
        <label>📁 Project name<input name="name" defaultValue={p?.name || ''} required autoFocus placeholder="e.g. Life Manager app, Logo redesign" /></label>
        <div className="prj-cover-pick">
          {shown ? <img src={shown} alt="Cover" /> : <span className="mu">🖼️ No cover photo</span>}
          <label className="fclear">{shown ? 'Change' : '＋ Cover photo'}<input type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} /></label>
          {shown ? <button type="button" className="fclear" onClick={() => setCover(null)}>✕ Remove</button> : null}
        </div>
        <label>👥 Related to<select value={side} onChange={(e) => setSide(e.target.value as 'Personal' | 'Work')}><option value="Personal">👤 Personal</option><option value="Work">💼 Work</option></select></label>
        {side === 'Work' ? <label>🏢 Which business / job<PickField name="biz" label="Which business or job" initial={p?.biz || defaults?.biz || ''} opts={workPickOptions(list, works)} none="💼 Work (general)" showSelectedLogo /></label> : null}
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

function ProjectPage({ p, cover, me, guest, onClose, onChanged }: { p: Row; cover?: string; me: string; guest?: Guest; onClose: () => void; onChanged: () => void }) {
  // 🔗 opened from its link (no login): every call goes through the email / phone and code
  const api = guest ? {
    load: async () => { const d = await guestLoad(guest); return { tasks: d.tasks, comments: d.comments }; },
    save: (t: Partial<Task>) => guestSaveTask(guest, t), del: (id: string) => guestDeleteTask(guest, id),
    comment: (tid: string, body: string) => guestComment(guest, tid, body), uncomment: (id: string) => guestUncomment(guest, id),
  } : {
    load: () => loadProject(p.id),
    save: (t: Partial<Task>) => saveTask({ ...t, project_id: p.id }), del: (id: string) => deleteTask(id),
    comment: (tid: string, body: string) => addComment(p.id, tid, body), uncomment: (id: string) => deleteComment(id),
  };
  const { data, err, reload } = usePoll(api.load, [p.id, guest?.code]);
  const [tab, setTab] = useState<'board' | 'people' | 'about'>('board');
  const [task, setTask] = useState<Partial<Task> | null>(null);
  const [editing, setEditing] = useState(false);
  const canEdit = p.role !== 'viewer';
  // 👥 the People tab (and others' names) only for the owner and anyone they let see people
  const seesPeople = p.role === 'owner' || !!p.sees;
  const people = [{ email: p.owner_email, name: '', role: 'owner' as const }, ...p.members].filter((m) => m.email);
  const tasks = data?.tasks || [];
  const act = async (fn: () => Promise<unknown>) => { try { await fn(); await reload(); onChanged(); } catch (e: any) { alert(e?.message || 'Couldn’t save that.'); } };
  return (
    <FullView title={<>📁 {p.name}</>} onClose={onClose} onEdit={p.role !== 'viewer' && !guest ? () => setEditing(true) : undefined}
      meta={<span className="mu">{ROLE_L[p.role]} · {p.status}{p.due_on ? ` · due ${fmtDate(p.due_on)}` : ''} · {progress(tasks)}% done</span>}>
      {err ? <p style={{ color: 'var(--rd)' }}>⚠️ {err}</p> : null}
      {cover ? <img src={cover} alt="" className="prj-cover" /> : null}
      {p.role === 'owner' ? <div className="lbar" style={{ justifyContent: 'flex-end', margin: '0 0 6px' }}><button type="button" className="btn" onClick={() => setTab('people')}>🔗 Share</button></div> : null}
      <div className="sub" role="tablist" aria-label="Project">
        {([['board', '📋 Board'], ...(seesPeople ? [['people', `👥 People (${people.length})`] as const] : []), ['about', 'ℹ️ About']] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {!data ? <p className="mu">Loading…</p> : tab === 'board' ? (
        <ProjectTasks tasks={tasks} people={people} canEdit={canEdit}
          onOpen={(t) => setTask(t)}
          onEdit={async (changes) => { await api.save(changes); await reload(); onChanged(); }}
          onAdd={() => setTask({ status: 'todo' })}
          onQuickAdd={(status, title) => act(() => api.save({ title, status, priority: 'Medium', ord: tasks.filter((t) => t.status === status).length }))}
          onPlace={(rows, status) => act(async () => { for (const [i, t] of rows.entries()) { const was = tasks.find((x) => x.id === t.id); if (!was || was.ord !== i || was.status !== status) await api.save({ id: t.id, status, ord: i }); } })} />
      ) : tab === 'people' ? (
        <People p={p} me={me} people={people} onAct={act} />
      ) : (
        <Card>{p.about ? <p style={{ whiteSpace: 'pre-wrap', marginTop: 0 }}>{p.about}</p> : <p className="mu" style={{ marginTop: 0 }}>Nothing written about this project yet.</p>}
          <p className="mu" style={{ marginBottom: 0 }}>▶️ {p.start_on ? fmtDate(p.start_on) : 'No start date'} · 🏁 {p.due_on ? fmtDate(p.due_on) : 'No due date'} · 👑 {who(p.owner_email)}</p>
          {p.role === 'owner' ? <button type="button" className="fclear" style={{ marginTop: 10, color: 'var(--rd)' }} onClick={() => { if (confirm(`Delete “${p.name}” with all its tasks, for everyone?`)) act(() => deleteProject(p.id)).then(onClose); }}>🗑️ Delete project</button> : null}
        </Card>
      )}
      {task ? <TaskForm key={task.id || 'new'} t={(task.id && tasks.find((x) => x.id === task.id)) || task} p={p} people={people} comments={(data?.comments || []).filter((c) => c.task_id === task.id)} me={me} canEdit={canEdit}
        onClose={() => setTask(null)} onSave={(t) => act(async () => { await api.save(t.id ? t : { ...t, ord: tasks.filter((row) => row.status === t.status).length }); if (!t.id) setTask(null); })}
        onDelete={(t) => act(() => api.del(t.id!)).then(() => setTask(null))}
        onComment={(body) => act(() => api.comment(task.id!, body))} onUncomment={(c) => act(() => api.uncomment(c.id))} /> : null}
      {editing ? <ProjectForm p={p} cover={cover} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); onChanged(); }} /> : null}
    </FullView>
  );
}

/** Initials for a person's round badge: "Asha Rao" → AR, "dev@x.com" → DE, a phone → its last two digits. */
const initials = (label: string) => { const w = label.replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean); return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] || '?').slice(0, 2)).toUpperCase(); };
const hue = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
const DUE_CLASS = (d: string | null, done: boolean) => (!d || done ? '' : d < today() ? ' late' : d === today() ? ' today' : '');

/**
 * 📋 The board, Linear / Todoist style: a column per status with its circle and count, compact cards (priority flag,
 * due date, the assignee's initials), ✋ drag a card to another place or column, and ＋ type a task's name at the
 * bottom of a column, Enter to add it.
 */
function TaskTitleInput(props: ComponentPropsWithoutRef<'textarea'>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = (field: HTMLTextAreaElement) => {
    field.style.height = 'auto';
    field.style.height = `${field.scrollHeight + 2}px`;
  };
  useLayoutEffect(() => { if (ref.current) fit(ref.current); });
  return <textarea {...props} ref={ref} rows={2} wrap="soft" className="prj-task-title" onInput={(e) => fit(e.currentTarget)} />;
}

const TASK_VIEWS = [['board', 'Board'], ['gallery', 'Gallery'], ['table', 'Table'], ['list', 'List']] as const;
type TaskView = typeof TASK_VIEWS[number][0];
const TASK_VIEW_KEY = 'lifemgr-view-project-tasks';
const taskStatus = (t: Task) => t.status === 'review' ? 'doing' : t.status;

function ProjectTasks({ tasks, people, canEdit, onOpen, onEdit, onAdd, onQuickAdd, onPlace }: { tasks: Task[]; people: { email: string; name: string }[]; canEdit: boolean; onOpen: (t: Task) => void; onEdit: (changes: Partial<Task>) => Promise<void>; onAdd: () => void; onQuickAdd: (s: TaskStatus, title: string) => void; onPlace: (rows: Task[], status: TaskStatus) => void }) {
  const [mine, setMine] = useState('');
  const [adding, setAdding] = useState<TaskStatus | null>(null);
  const [title, setTitle] = useState('');
  const [view, setView] = useState<TaskView>('board');
  useEffect(() => {
    try {
      const saved = localStorage.getItem(TASK_VIEW_KEY);
      if (saved === 'board' || saved === 'gallery' || saved === 'table' || saved === 'list') setView(saved);
    } catch {}
  }, []);
  const pickView = (next: TaskView) => {
    setView(next);
    setAdding(null);
    try { localStorage.setItem(TASK_VIEW_KEY, next); } catch {}
  };
  const nameOf = (e: string) => (e === 'someone' || !people.some((x) => x.email === e) ? 'Someone' : who(e, people.find((x) => x.email === e)?.name));
  const shown = mine ? tasks.filter((t) => t.assignee === mine) : tasks;
  const colOf = (s: TaskStatus) => shown.filter((t) => taskStatus(t) === s).sort((a, b) => a.ord - b.ord || a.updated_at.localeCompare(b.updated_at));
  const sort = usePointerSort((_id, group, index, ids) => {
    const s = group as TaskStatus, rows = colOf(s), moved = ids.map((id) => tasks.find((t) => t.id === id)).filter(Boolean) as Task[];
    if (!moved.length) return;
    onPlace(placeManyIn(rows, moved.map((t) => ({ ...t, status: s })), index), s);
  });
  const add = (s: TaskStatus) => { const t = title.trim(); if (t) onQuickAdd(s, t); setTitle(''); };
  const ordered = view === 'board' ? [] : STATUSES.flatMap(([status]) => colOf(status));
  const statusLabel = (t: Task) => STATUSES.find(([status]) => status === taskStatus(t))?.[1] || '—';
  const dueLabel = (t: Task) => t.due_on ? fmtDate(t.due_on) : '—';
  const cardDetails = (t: Task, showStatus = false) => {
    const priority = t.priority || 'Medium';
    return <>
        <span className="pb-title"><span className={`pb-check pb-${taskStatus(t)}`} aria-hidden="true" />{t.title}</span>
        {t.notes ? <span className="pb-notes">{t.notes}</span> : null}
        <span className="pb-meta">
          {showStatus ? <span>{statusLabel(t)}</span> : null}
          <span className={`pb-pri ${priority.toLowerCase()}`} title={`${priority} priority`}>⚑ {priority}</span>
          {t.due_on ? <span className={'pb-due' + DUE_CLASS(t.due_on, t.status === 'done')}>📅 {fmtDate(t.due_on)}</span> : null}
          {t.assignee ? <span className="pb-av" title={nameOf(t.assignee)} style={{ background: `hsl(${hue(t.assignee)} 55% 45%)` }}>{initials(nameOf(t.assignee))}</span> : null}
        </span>
    </>;
  };
  return (
    <>
      <div className="pb-bar">
        <select value={mine} onChange={(e) => setMine(e.target.value)} aria-label="Assigned to">
          <option value="">👥 Everyone</option>
          {people.map((m) => <option key={m.email} value={m.email}>{nameOf(m.email)}</option>)}
        </select>
        <span className="mu">{shown.length} task{shown.length === 1 ? '' : 's'} · {shown.filter((t) => t.status === 'done').length} done{canEdit && view === 'board' ? ' · drag cards to move them' : ''}</span>
        <div className="vtog" role="group" aria-label="Project task view">
          {TASK_VIEWS.map(([value, label]) => (
            <button key={value} type="button" className={view === value ? 'on' : ''} aria-pressed={view === value} onClick={() => pickView(value)}>{label}</button>
          ))}
        </div>
        {canEdit && view !== 'board' ? <button type="button" className="btn" onClick={onAdd}>＋ Add task</button> : null}
      </div>
      {view === 'board' ? <div className="pb">
        {STATUSES.map(([s, l]) => {
          const col = colOf(s), ids = col.map((t) => t.id);
          return (
            <section key={s} className={`pb-col pb-${s}`} {...(canEdit ? sort.zone(s, col.length) : {})}>
              <header className="pb-head"><span className="pb-dot" aria-hidden="true" /><b>{l.replace(/^\S+\s/, '')}</b><span className="pb-count">{col.length}</span>
                {canEdit ? <button type="button" className="pb-plus" aria-label={`Add a task to ${l}`} title="Add a task" onClick={() => { setAdding(s); setTitle(''); }}>＋</button> : null}
              </header>
              <div className="pb-cards">
                {col.map((t, i) => (
                  <Fragment key={t.id}>
                    {sort.showsAt(s, i, ids) ? <div className="pb-ph" aria-hidden="true" /> : null}
                    <article className={'pb-card' + (t.status === 'done' ? ' done' : '')} {...(canEdit ? sort.item(t.id, s, i) : {})} role="button" tabIndex={0} onClick={() => onOpen(t)} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(t); }}>
                      {cardDetails(t)}
                    </article>
                  </Fragment>
                ))}
                {sort.showsAt(s, col.length, ids) ? <div className="pb-ph" aria-hidden="true" /> : null}
                {canEdit ? (adding === s ? (
                  <form className="pb-quick" onSubmit={(e) => { e.preventDefault(); add(s); }}>
                    <TaskTitleInput value={title} onChange={(e) => setTitle(e.target.value)} autoFocus placeholder="Task name, then Enter" aria-label={`New task in ${l}`}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing) return;
                        if (e.key === 'Escape') setAdding(null);
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          e.currentTarget.form?.requestSubmit();
                        }
                      }}
                      onBlur={() => { if (!title.trim()) setAdding(null); }} />
                  </form>
                ) : <button type="button" className="pb-add" onClick={() => { setAdding(s); setTitle(''); }}>＋ Add task</button>) : null}
              </div>
            </section>
          );
        })}
      </div> : !ordered.length ? <Empty>No tasks to show.</Empty> : view === 'gallery' ? (
        <div className="prj-task-gallery">
          {ordered.map((t) => <button key={t.id} type="button" className={'pb-card' + (t.status === 'done' ? ' done' : '')} onClick={() => onOpen(t)}>{cardDetails(t, true)}</button>)}
        </div>
      ) : view === 'table' ? (
        <div className="tw prj-task-table"><table aria-label="Project tasks">
          <thead><tr><th scope="col">Task</th><th scope="col">Status</th><th scope="col">Priority</th><th scope="col">Due</th><th scope="col">Assigned to</th></tr></thead>
          <tbody>{ordered.map((task) => {
            const save = (field: 'title' | 'status' | 'priority' | 'due_on' | 'assignee') => !canEdit ? undefined : async (form: HTMLFormElement) => {
              const value = tableValue(form);
              if (field === 'title' && !value) return 'Enter a task name.';
              await onEdit({ id: task.id, [field]: field === 'due_on' ? value || null : value });
            };
            const assignees: [string, string][] = [['', 'Unassigned'], ...people.map((person): [string, string] => [person.email, nameOf(person.email)])];
            if (task.assignee && !assignees.some(([email]) => email === task.assignee)) assignees.push([task.assignee, nameOf(task.assignee)]);
            return <tr key={task.id}>
              <InlineTableCell label="Task" className="tname" editor={tableInput('Task', task.title, 'text', true)} save={save('title')}>
                {canEdit ? <>{task.title}<button type="button" className="x name-open" aria-label={`Open ${task.title}`} onClick={() => onOpen(task)}>📄</button></>
                  : <button type="button" className="ov-open" onClick={() => onOpen(task)}>{task.title}</button>}
              </InlineTableCell>
              <InlineTableCell label="Status" editor={tableSelect('Status', taskStatus(task), STATUSES)} save={save('status')}>{statusLabel(task)}</InlineTableCell>
              <InlineTableCell label="Priority" editor={tableSelect('Priority', task.priority || 'Medium', PRIORITIES.map((item) => [item, item]))} save={save('priority')}>{task.priority || 'Medium'}</InlineTableCell>
              <InlineTableCell label="Due" editor={tableInput('Due', task.due_on || '', 'date')} save={save('due_on')}>{dueLabel(task)}</InlineTableCell>
              <InlineTableCell label="Assigned to" editor={tableSelect('Assigned to', task.assignee || '', assignees)} save={save('assignee')}>{task.assignee ? nameOf(task.assignee) : '—'}</InlineTableCell>
            </tr>;
          })}</tbody>
        </table></div>
      ) : (
        <div className="card"><ul className="prj-list prj-task-list" aria-label="Project tasks">
          {ordered.map((t) => (
            <li key={t.id}>
              <button type="button" className="ov-open" onClick={() => onOpen(t)}>{t.title}</button>
              <small className="mu">{[statusLabel(t), t.priority, t.due_on ? `Due ${dueLabel(t)}` : '', t.assignee ? nameOf(t.assignee) : ''].filter(Boolean).join(' · ')}</small>
            </li>
          ))}
        </ul></div>
      )}
    </>
  );
}

function TaskForm({ t, p, people, comments, me, canEdit, onClose, onSave, onDelete, onComment, onUncomment }: {
  t: Partial<Task>; p: Row; people: { email: string; name: string }[]; comments: Comment[]; me: string; canEdit: boolean;
  onClose: () => void; onSave: (t: Partial<Task>) => void; onDelete: (t: Partial<Task>) => void; onComment: (body: string) => void; onUncomment: (c: Comment) => void;
}) {
  const [note, setNote] = useState('');
  // 📄 a task opens as a page to read; ✏️ Edit (top right) turns it into the form. A new one starts as the form.
  const [editing, setEditing] = useState(!t.id);
  const [notesOpen, setNotesOpen] = useState<string | null>(null);
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const title = String(fd.get('title') || '').trim();
    if (!title) return;
    if (t.id) setEditing(false);
    onSave({ id: t.id, title, notes: String(fd.get('notes') || ''), status: String(fd.get('status')) as TaskStatus, priority: String(fd.get('priority')), assignee: String(fd.get('assignee') || ''), due_on: String(fd.get('due_on') || '') || null });
  };
  const nameOf = (e: string) => (e === 'someone' || !people.some((x) => x.email === e) ? 'Someone' : who(e, people.find((x) => x.email === e)?.name));
  return (
    <FullView title={t.id ? `📋 ${t.title}` : `＋ New task · ${p.name}`} onClose={onClose}
      onEdit={canEdit && t.id && !editing ? () => setEditing(true) : undefined}
      meta={<span className="mu">📁 {p.name}{t.id ? ` · ${STATUSES.find(([v]) => v === (t.status === 'review' ? 'doing' : t.status))?.[1] || ''}` : ''}</span>}>
      <div className="prj-taskpage">
      {!editing ? (
        <>
          <dl className="kv">
            <div><dt>🔖 Status</dt><dd>{STATUSES.find(([v]) => v === (t.status === 'review' ? 'doing' : t.status))?.[1] || '—'}</dd></div>
            <div><dt>🚩 Priority</dt><dd>{PRI_IC[t.priority || 'Medium']} {t.priority || 'Medium'}</dd></div>
            <div><dt>👤 Assigned to</dt><dd>{t.assignee ? nameOf(t.assignee) : 'No one yet'}</dd></div>
            <div><dt>📅 Due</dt><dd className={DUE_CLASS(t.due_on || null, t.status === 'done').trim() ? `pb-due${DUE_CLASS(t.due_on || null, t.status === 'done')}` : ''}>{t.due_on ? fmtDate(t.due_on) : '—'}</dd></div>
          </dl>
          <h4>🗒️ Notes{canEdit && notesOpen === null ? <button type="button" className="fclear" style={{ marginLeft: 8 }} onClick={() => setNotesOpen(t.notes || '')}>{t.notes ? '✏️ Edit notes' : '＋ Add notes'}</button> : null}</h4>
          {notesOpen !== null ? (
            // 🗒️ notes added or changed right here, without opening the whole form
            <form className="prj-notes-edit" onSubmit={(e) => { e.preventDefault(); onSave({ id: t.id, notes: notesOpen }); setNotesOpen(null); }}>
              <textarea aria-label="Notes" rows={5} autoFocus value={notesOpen} onChange={(e) => setNotesOpen(e.target.value)} placeholder="What to do, links, acceptance criteria…" style={{ width: '100%' }} />
              <div className="modal-act"><button type="button" className="btn ghost" onClick={() => setNotesOpen(null)}>Cancel</button><button className="btn">Save notes</button></div>
            </form>
          ) : t.notes ? <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{t.notes}</p> : <p className="mu">No notes yet{canEdit ? ': ＋ Add notes.' : '.'}</p>}
          {t.updated_by && t.updated_by !== 'someone' ? <p className="mu" style={{ fontSize: 12 }}>Last changed by {who(t.updated_by)}{t.created_by ? ` · added by ${who(t.created_by)}` : ''}</p> : null}
          {!canEdit ? <p className="mu" style={{ fontSize: 12 }}>👀 You can view this project and comment; an editor or the owner changes tasks.</p> : null}
        </>
      ) : (
      <form onSubmit={save}>
        <fieldset disabled={!canEdit} style={{ border: 0, padding: 0, margin: 0, display: 'contents' }}>
          <label style={{ flexBasis: '100%' }}>📋 Task<TaskTitleInput name="title" defaultValue={t.title || ''} required autoFocus={!t.id} placeholder="e.g. Design the login screen" /></label>
          <label>🔖 Status<select name="status" defaultValue={t.status === 'review' ? 'doing' : t.status || 'todo'}>{STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label>🚩 Priority<select name="priority" defaultValue={t.priority || 'Medium'}>{PRIORITIES.map((x) => <option key={x} value={x}>{PRI_IC[x]} {x}</option>)}</select></label>
          <label>👤 Assigned to<select name="assignee" defaultValue={t.assignee || ''}><option value="">— No one yet</option>{t.assignee && !people.some((m) => m.email === t.assignee) ? <option value={t.assignee}>👤 Someone</option> : null}{people.map((m) => <option key={m.email} value={m.email}>{nameOf(m.email)}</option>)}</select></label>
          <label>📅 Due<input type="date" name="due_on" defaultValue={t.due_on || ''} /></label>
          <label className="fnotes">🗒️ Notes<textarea name="notes" rows={4} defaultValue={t.notes || ''} placeholder="What to do, links, acceptance criteria…" /></label>
        </fieldset>
        {t.id && t.updated_by && t.updated_by !== 'someone' ? <p className="mu" style={{ margin: 0, fontSize: 12, flexBasis: '100%' }}>Last changed by {who(t.updated_by)}{t.created_by ? ` · added by ${who(t.created_by)}` : ''}</p> : null}
        {canEdit ? (
          <div className="modal-act">
            {t.id ? <button type="button" className="fclear" style={{ marginRight: 'auto', color: 'var(--rd)' }} onClick={() => { if (confirm(`Delete “${t.title}”?`)) onDelete(t); }}>🗑️ Delete</button> : null}
            <button type="button" className="btn ghost" onClick={() => (t.id ? setEditing(false) : onClose())}>Cancel</button><button className="btn">{t.id ? 'Save' : 'Add task'}</button>
          </div>
        ) : null}
      </form>
      )}
      {t.id ? (
        <div className="prj-comments">
          <h4>💬 Comments</h4>
          {comments.map((c) => (
            <div key={c.id} className="prj-comment"><b>{c.author === 'someone' ? 'Someone' : who(c.author)}</b> <small className="mu">{new Date(c.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</small>
              {c.author === me || p.role === 'owner' ? <button type="button" className="x" aria-label="Delete comment" onClick={() => onUncomment(c)}>✕</button> : null}
              <p>{c.body}</p></div>
          ))}
          <form onSubmit={(e) => { e.preventDefault(); if (note.trim()) { onComment(note.trim()); setNote(''); } }} className="prj-comment-add">
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Write a comment…" aria-label="Comment" />
            <button className="btn" disabled={!note.trim()}>Send</button>
          </form>
        </div>
      ) : null}
      </div>
    </FullView>
  );
}

function People({ p, me, people, onAct }: { p: Row; me: string; people: { email: string; name: string; role: string }[]; onAct: (fn: () => Promise<unknown>) => void }) {
  const [typed, setTyped] = useState(''), [name, setName] = useState(''), [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [sees, setSees] = useState(false);
  // 🔗 the link and secret code just made for someone, to send them
  const [invite, setInvite] = useState<{ email: string; name: string; code: string } | null>(null);
  const owner = p.role === 'owner';
  const share = (email: string, nm = '') => onAct(async () => { const code = await shareWith(p.id, email); setInvite({ email, name: nm, code }); });
  const link = joinLink(p.id);
  const message = invite ? `You're invited to the project “${p.name}” on Life Manager.\n\nOpen: ${link}\nLog in with: ${who(invite.email)}\nSecret code: ${invite.code}` : '';
  return (
    <Card title="👥 People on this project">
      {people.map((m) => (
        <div key={m.email} className="row">
          <span>👤 <b>{who(m.email, m.name)}</b>{m.email === me ? <span className="mu"> (you)</span> : null}{m.name ? <span className="mu"> · {who(m.email)}</span> : null}</span>
          {m.role === 'owner' ? <b>{ROLE_L.owner}</b> : owner ? (
            <span>
              <select value={m.role} style={{ width: 'auto' }} onChange={(e) => onAct(() => setMemberRole(p.id, m.email, e.target.value as 'editor' | 'viewer'))} aria-label={`Role of ${who(m.email)}`}><option value="editor">✏️ Editor</option><option value="viewer">👀 Viewer</option></select>
              <label className="prj-sees" title="Can they see who else is on this project?"><input type="checkbox" checked={!!(m as Member).see_people} onChange={(e) => onAct(() => setMemberSees(p.id, m.email, e.target.checked))} /> 👁 Sees people</label>
              <button type="button" className="fclear" title="Make a new link and secret code to send them (an older code stops working)" onClick={() => share(m.email, m.name)}>🔗 Share</button>
              <button type="button" className="x" aria-label={`Remove ${who(m.email)}`} onClick={() => { if (confirm(`Remove ${who(m.email, m.name)} from “${p.name}”? They lose access at once.`)) onAct(() => removeMember(p.id, m.email)); }}>✕</button>
            </span>
          ) : <b>{ROLE_L[m.role as Role]}</b>}
        </div>
      ))}
      {owner ? (
        <form className="prj-add-member" onSubmit={(e) => { e.preventDefault(); if (!typed.trim()) return; const t = typed, nm = name.trim(); onAct(async () => { await addMember(p.id, t, role, nm, sees); const code = await shareWith(p.id, memberEmail(t)); setInvite({ email: memberEmail(t), name: nm, code }); }); setTyped(''); setName(''); setSees(false); }}>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Their login email or phone number" aria-label="Email or phone" />
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name (optional)" aria-label="Name" />
          <select value={role} onChange={(e) => setRole(e.target.value as 'editor' | 'viewer')} aria-label="Role" style={{ width: 'auto' }}><option value="editor">✏️ Editor</option><option value="viewer">👀 Viewer</option></select>
          <label className="prj-sees" title="Without it they see only you and themselves (others' tasks show as “Someone”)"><input type="checkbox" checked={sees} onChange={(e) => setSees(e.target.checked)} /> 👁 Can see the people on it</label>
          <button className="btn">＋ Add person</button>
        </form>
      ) : null}
      {invite ? (
        <Popup title={`🔗 Share “${p.name}” with ${who(invite.email, invite.name)}`} onClose={() => setInvite(null)}>
          <p className="mu" style={{ marginTop: 0 }}>Send them the link and the secret code. They type the email / phone you added them with and the code, and see this project only: no account or login needed.</p>
          <div className="row"><span>🔗 <b>{link}</b></span><CopyBtn text={link} /></div>
          <div className="row"><span>👤 Log in with: <b>{who(invite.email)}</b></span><CopyBtn text={who(invite.email)} /></div>
          <div className="row"><span>🔑 Secret code: <b style={{ letterSpacing: 1 }}>{invite.code}</b></span><CopyBtn text={invite.code} /></div>
          <div className="modal-act">
            <CopyBtn text={message} />
            {typeof navigator !== 'undefined' && 'share' in navigator ? <button type="button" className="btn ghost" onClick={() => navigator.share({ title: p.name, text: message }).catch(() => {})}>📤 Send…</button> : null}
            <button type="button" className="btn" onClick={() => setInvite(null)}>Done</button>
          </div>
          <p className="mu" style={{ fontSize: 12, marginBottom: 0 }}>📋 copies the whole invite. The code is shown only now: 🔗 Share again makes a new one (the old one stops working).</p>
        </Popup>
      ) : null}
      <p className="mu" style={{ fontSize: 12, marginBottom: 0 }}>✏️ Editors add and change tasks · 👀 viewers look and comment · 👁 only those you let see people see who else is on it (others see just you and themselves) · only the owner adds or removes people and deletes the project. 🔗 Share gives each person a link and a secret code: with their email / phone and the code they open the project, no account or login needed (someone with a Life Manager login under that email also finds it in Vision and Goals › 🤝 Projects).</p>
    </Card>
  );
}

/** 🔗 A project opened from its link with the email / phone and secret code: the board, people and details, no login. */
export function GuestProject({ g, onLeave }: { g: Guest; onLeave: () => void }) {
  const [d, setD] = useState<Awaited<ReturnType<typeof guestLoad>> | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { guestLoad(g).then(setD).catch((e) => setErr(e?.message || 'Couldn’t open the project.')); }, [g]);
  if (err) return <Empty>⚠️ {err} <button type="button" className="fclear" onClick={onLeave}>Try again</button></Empty>;
  if (!d) return <p className="mu" style={{ padding: 16 }}>Opening the project…</p>;
  const row: Row = { ...d.project, owner: '', role: d.role, sees: !!d.see_people, members: d.members, tasks: d.tasks.map((t) => ({ id: t.id, status: t.status })) };
  return <ProjectPage p={row} cover={d.project.cover || undefined} me={g.mail} guest={g} onClose={onLeave} onChanged={() => {}} />;
}
