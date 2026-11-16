/*
 * 🤝 Shared projects (Vision and Goals › Projects): kept in their own Supabase tables (see
 * supabase/migrations/20261116120000_projects.sql), apart from your Life Manager data, so the people you add see the
 * project and nothing else. Who may do what is decided by the database (row level security): owner, editor, viewer.
 */
import { emailPhone, loginEmail, supabase } from './supabase';

export type Role = 'owner' | 'editor' | 'viewer';
export type Project = { id: string; owner: string; owner_email: string; name: string; about: string; status: string; start_on: string | null; due_on: string | null; created_at: string; updated_at: string };
export type Member = { project_id: string; email: string; role: 'editor' | 'viewer'; name: string };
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
  const projects = ok(await supabase.from('projects').select('*').order('updated_at', { ascending: false })) as Project[];
  const members = ok(await supabase.from('project_members').select('*')) as Member[];
  const tasks = ok(await supabase.from('project_tasks').select('id, project_id, status')) as Pick<Task, 'id' | 'project_id' | 'status'>[];
  const roleOf = (p: Project): Role => (p.owner === uid ? 'owner' : members.find((m) => m.project_id === p.id && m.email === me)?.role || 'viewer');
  return { me, projects: projects.map((p) => ({ ...p, role: roleOf(p), members: members.filter((m) => m.project_id === p.id), tasks: tasks.filter((t) => t.project_id === p.id) })) };
}
export async function loadProject(id: string) {
  const [tasks, milestones, comments] = await Promise.all([
    supabase.from('project_tasks').select('*').eq('project_id', id).order('ord'),
    supabase.from('project_milestones').select('*').eq('project_id', id).order('ord'),
    supabase.from('project_comments').select('*').eq('project_id', id).order('created_at'),
  ]);
  return { tasks: ok(tasks) as Task[], milestones: ok(milestones) as Milestone[], comments: ok(comments) as Comment[] };
}

export const createProject = async (p: Partial<Project>) => ok(await supabase.from('projects').insert(p).select().single()) as Project;
export const updateProject = async (id: string, p: Partial<Project>) => { ok(await supabase.from('projects').update(p).eq('id', id)); };
export const deleteProject = async (id: string) => { ok(await supabase.from('projects').delete().eq('id', id)); };

export const addMember = async (project_id: string, typed: string, role: 'editor' | 'viewer', name = '') => {
  const email = memberEmail(typed);
  if (!email || !email.includes('@')) throw new Error('Type the email or phone number they log in with.');
  ok(await supabase.from('project_members').upsert({ project_id, email, role, name }));
};
export const setMemberRole = async (project_id: string, email: string, role: 'editor' | 'viewer') => { ok(await supabase.from('project_members').update({ role }).eq('project_id', project_id).eq('email', email)); };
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
