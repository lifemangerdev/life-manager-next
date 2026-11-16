/*
 * 🤝 Shared projects (Vision and Goals › Projects): kept in their own Supabase tables (see
 * supabase/migrations/20261116120000_projects.sql), apart from your Life Manager data, so the people you add see the
 * project and nothing else. Who may do what is decided by the database (row level security): owner, editor, viewer.
 */
import { emailPhone, loginEmail, supabase } from './supabase';

export type Role = 'owner' | 'editor' | 'viewer';
export type Project = { id: string; owner: string; owner_email: string; name: string; cover?: string | null; side: 'Personal' | 'Work'; biz: string; about: string; status: string; start_on: string | null; due_on: string | null; created_at: string; updated_at: string };
export type Member = { project_id: string; email: string; role: 'editor' | 'viewer'; name: string; see_people?: boolean };
export type Milestone = { id: string; project_id: string; title: string; start_on: string | null; due_on: string | null; done: boolean; ord: number };
export type Task = { id: string; project_id: string; milestone_id: string | null; title: string; notes: string; status: TaskStatus; priority: string; assignee: string; due_on: string | null; ord: number; created_by: string; updated_by: string; updated_at: string };
export type Comment = { id: string; task_id: string; author: string; body: string; created_at: string };
export type TaskStatus = 'todo' | 'doing' | 'review' | 'done';

// (a task saved as 'review' before that column went shows under 🔨 Doing)
export const STATUSES: [TaskStatus, string][] = [['todo', '📝 To do'], ['doing', '🔨 Doing'], ['done', '✅ Done']];
export const PROJECT_STATUSES = ['Planning', 'Active', 'On hold', 'Done'];
export const PRIORITIES = ['High', 'Medium', 'Low'];

/** The email you're signed in with (a phone login's hidden one too): what others add you by. */
export async function myEmail() {
  const { data } = await supabase.auth.getSession();
  return String(data.session?.user.email || '').toLowerCase();
}
/** How to show a person: a phone login as its number, else the email. */
export const who = (email: string, name = '') => name || emailPhone(email) || email || 'Someone';
/** What someone typed to add a person (an email or a phone number) as the email they log in with. */
export const memberEmail = (typed: string) => loginEmail(typed.trim());

const ok = <T>(r: { data: T | null; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data as T; };

/** Your projects and the ones shared with you, with your role in each. */
export async function loadProjects() {
  const me = await myEmail();
  const { data: s } = await supabase.auth.getSession();
  const uid = s.session?.user.id || '';
  // (covers come once, from loadCovers: not every 30 seconds)
  const projects = ok(await supabase.from('projects').select('id, owner, owner_email, name, about, status, side, biz, start_on, due_on, created_at, updated_at').order('updated_at', { ascending: false })) as Project[];
  const members = ok(await supabase.from('project_members').select('*')) as Member[];
  const tasks = ok(await supabase.from('project_tasks').select('id, project_id, status')) as Pick<Task, 'id' | 'project_id' | 'status'>[];
  const roleOf = (p: Project): Role => (p.owner === uid ? 'owner' : members.find((m) => m.project_id === p.id && m.email === me)?.role || 'viewer');
  // 👥 who's on it: the owner sees everyone; a member only when the owner lets them (see_people)
  const seesOf = (p: Project) => p.owner === uid || !!members.find((m) => m.project_id === p.id && m.email === me)?.see_people;
  return { me, projects: projects.map((p) => ({ ...p, role: roleOf(p), sees: seesOf(p), members: members.filter((m) => m.project_id === p.id), tasks: tasks.filter((t) => t.project_id === p.id) })) };
}
export async function loadProject(id: string) {
  const [tasks, milestones, comments] = await Promise.all([
    supabase.from('project_tasks').select('*').eq('project_id', id).order('ord'),
    supabase.from('project_milestones').select('*').eq('project_id', id).order('ord'),
    supabase.from('project_comments').select('*').eq('project_id', id).order('created_at'),
  ]);
  return { tasks: ok(tasks) as Task[], milestones: ok(milestones) as Milestone[], comments: ok(comments) as Comment[] };
}

/** 🖼️ Each project's cover photo, by id (fetched once, apart from the list that refreshes). */
export async function loadCovers() {
  const rows = ok(await supabase.from('projects').select('id, cover').not('cover', 'is', null)) as { id: string; cover: string }[];
  return Object.fromEntries(rows.map((r) => [r.id, r.cover])) as Record<string, string>;
}
export const createProject = async (p: Partial<Project>) => ok(await supabase.from('projects').insert(p).select().single()) as Project;
export const updateProject = async (id: string, p: Partial<Project>) => { ok(await supabase.from('projects').update(p).eq('id', id)); };
export const deleteProject = async (id: string) => { ok(await supabase.from('projects').delete().eq('id', id)); };

export const addMember = async (project_id: string, typed: string, role: 'editor' | 'viewer', name = '', see_people = false) => {
  const email = memberEmail(typed);
  if (!email || !email.includes('@')) throw new Error('Type the email or phone number they log in with.');
  ok(await supabase.from('project_members').upsert({ project_id, email, role, name, see_people }));
};
export const setMemberRole = async (project_id: string, email: string, role: 'editor' | 'viewer') => { ok(await supabase.from('project_members').update({ role }).eq('project_id', project_id).eq('email', email)); };
export const setMemberSees = async (project_id: string, email: string, see_people: boolean) => { ok(await supabase.from('project_members').update({ see_people }).eq('project_id', project_id).eq('email', email)); };
export const removeMember = async (project_id: string, email: string) => { ok(await supabase.from('project_members').delete().eq('project_id', project_id).eq('email', email)); };

export const saveTask = async (t: Partial<Task> & { project_id: string }) => {
  const me = await myEmail();
  const row = { ...t, updated_by: me, updated_at: new Date().toISOString() };
  if (t.id) ok(await supabase.from('project_tasks').update(row).eq('id', t.id));
  else ok(await supabase.from('project_tasks').insert({ ...row, created_by: me }));
};
export const deleteTask = async (id: string) => { ok(await supabase.from('project_tasks').delete().eq('id', id)); };

export const saveMilestone = async (m: Partial<Milestone> & { project_id: string }) => {
  if (m.id) ok(await supabase.from('project_milestones').update(m).eq('id', m.id));
  else ok(await supabase.from('project_milestones').insert(m));
};
export const deleteMilestone = async (id: string) => { ok(await supabase.from('project_milestones').delete().eq('id', id)); };

export const addComment = async (project_id: string, task_id: string, body: string) => {
  const author = await myEmail();
  ok(await supabase.from('project_comments').insert({ project_id, task_id, body, author }));
};
export const deleteComment = async (id: string) => { ok(await supabase.from('project_comments').delete().eq('id', id)); };

/** How far a set of tasks is: done of all, as a %. */
export const progress = (tasks: { status: string }[]) => (tasks.length ? Math.round((tasks.filter((t) => t.status === 'done').length / tasks.length) * 100) : 0);

/* ---------- 🔗 Share links: a link plus a secret code per person ---------- */
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** A new secret code, e.g. "K7QPM-2XW9D" (no 0/O or 1/I to mix up). */
export const newCode = () => {
  const b = crypto.getRandomValues(new Uint8Array(10));
  const s = [...b].map((x) => CODE_CHARS[x % CODE_CHARS.length]).join('');
  return `${s.slice(0, 5)}-${s.slice(5)}`;
};
/** The link that opens a project's join page. */
export const joinLink = (pid: string) => `${location.origin}/project-join#${pid}`;
/** 👑 Gives a member a new secret code (the old one stops working) and returns it, to send with the link. */
export async function shareWith(pid: string, email: string) {
  const code = newCode();
  ok(await supabase.rpc('set_project_code', { pid, mail: email, code }));
  return code;
}
/** 🔗 Opening a link: the project's name when this email (or phone) and code are the ones its owner gave, else null. */
export async function checkCode(pid: string, typed: string, code: string) {
  const { data, error } = await supabase.rpc('check_project_code', { pid, mail: memberEmail(typed), code: code.trim().toUpperCase() });
  if (error) throw new Error(error.message);
  return (data as string | null) || null;
}
/** After joining, the app opens on Vision and Goals › 🤝 Projects with this project open. */
export const OPEN_PROJECT = 'lifemgr-open-project';

/* ---------- 🔗 Opening a project from its link, without logging in ---------- */
/** Who opened the link: the email (a phone as its login email) and the secret code, checked again on every call. */
export type Guest = { pid: string; mail: string; code: string };
const guestKey = (pid: string) => `lifemgr-project-guest:${pid}`;
/** The link's email / phone and code, kept in this browser so the project opens again next time. */
export const savedGuest = (pid: string): Guest | null => { try { const v = JSON.parse(localStorage.getItem(guestKey(pid)) || 'null'); return v?.mail && v?.code ? { pid, mail: v.mail, code: v.code } : null; } catch { return null; } };
export const keepGuest = (g: Guest) => { try { localStorage.setItem(guestKey(g.pid), JSON.stringify({ mail: g.mail, code: g.code })); } catch {} };
export const forgetGuest = (pid: string) => { try { localStorage.removeItem(guestKey(pid)); } catch {} };
const rpc = async <T>(fn: string, args: Record<string, unknown>) => { const { data, error } = await supabase.rpc(fn, args); if (error) throw new Error(error.message); return data as T; };
const gArgs = (g: Guest) => ({ pid: g.pid, mail: g.mail, code: g.code });
export const guestLoad = (g: Guest) => rpc<{ role: 'editor' | 'viewer'; see_people: boolean | null; project: Project; members: Member[]; tasks: Task[]; comments: Comment[] }>('guest_project', gArgs(g));
export const guestSaveTask = (g: Guest, t: Partial<Task>) => rpc<string>('guest_save_task', { ...gArgs(g), t });
export const guestDeleteTask = (g: Guest, tid: string) => rpc<void>('guest_delete_task', { ...gArgs(g), tid });
export const guestComment = (g: Guest, tid: string, body: string) => rpc<void>('guest_add_comment', { ...gArgs(g), tid, body });
export const guestUncomment = (g: Guest, cid: string) => rpc<void>('guest_delete_comment', { ...gArgs(g), cid });
