// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('@/lib/supabase', async (o) => ({ ...(await o<any>()), supabaseConfigured: true }));
const saved: any[] = [];
const P = { id: 'p1', owner: 'u1', owner_email: 'me@x.com', name: 'Life Manager app', about: '', status: 'Active', start_on: null, due_on: '2026-12-31', created_at: '', updated_at: '' };
vi.mock('@/lib/projects', async (o) => ({
  ...(await o<any>()),
  loadProjects: async () => ({ me: 'me@x.com', projects: [
    { ...P, role: 'owner', members: [{ project_id: 'p1', email: 'dev@x.com', role: 'editor', name: 'Dev' }], tasks: [{ id: 't1', project_id: 'p1', status: 'done' }, { id: 't2', project_id: 'p1', status: 'todo' }] },
    { ...P, id: 'p2', owner: 'u9', owner_email: 'boss@y.com', name: 'Logo design', role: 'viewer', members: [], tasks: [] },
  ] }),
  loadProject: async () => ({ tasks: [
    { id: 't1', project_id: 'p1', milestone_id: null, title: 'Login screen', notes: '', status: 'done', priority: 'High', assignee: 'dev@x.com', due_on: null, ord: 0, created_by: '', updated_by: '', updated_at: '1' },
    { id: 't2', project_id: 'p1', milestone_id: 'm1', title: 'Budget page', notes: '', status: 'todo', priority: 'Medium', assignee: '', due_on: '2020-01-01', ord: 0, created_by: '', updated_by: '', updated_at: '2' },
  ], milestones: [{ id: 'm1', project_id: 'p1', title: 'Beta', start_on: '2026-11-01', due_on: '2026-12-01', done: false, ord: 0 }], comments: [] }),
  saveTask: async (t: any) => { saved.push(t); },
}));

it('🤝 Vision and Goals › Projects: yours and shared with you; a board you move tasks on; milestones on a timeline', async () => {
  const { Projects } = await import('@/components/Projects');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Projects)); });
  expect(el.textContent).toContain('Your projects');
  expect(el.textContent).toContain('Shared with you');
  expect(el.textContent).toContain('1 / 2 done');
  expect(el.textContent).toContain('by boss@y.com');
  await act(async () => { ([...el.querySelectorAll('button.prj-card')].find((b) => /Life Manager app/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const page = document.body;
  expect([...page.querySelectorAll('.prj-col h4')].map((x) => x.textContent)).toEqual(['📝 To do 1', '🔨 Doing 0', '👀 Review 0', '✅ Done 1']);
  expect(page.textContent).toContain('⏰ Overdue1');
  await act(async () => { (page.querySelector('button[aria-label="Move Budget page on"]') as HTMLButtonElement).click(); });
  expect(saved[0]).toMatchObject({ id: 't2', project_id: 'p1', status: 'doing' });
  await act(async () => { ([...page.querySelectorAll('[role=tab]')].find((b) => /Milestones/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(page.querySelectorAll('.prj-tl-row').length).toBe(1);
  await act(async () => { ([...page.querySelectorAll('[role=tab]')].find((b) => /People/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(page.textContent).toContain('Dev');
  expect(page.querySelector('input[aria-label="Email or phone"]')).toBeTruthy();
});
