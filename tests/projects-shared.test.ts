// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('@/lib/supabase', async (o) => ({ ...(await o<any>()), supabaseConfigured: true }));
let scope = 'all';
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'biz' ? [{ id: 7, name: 'Owala Kitchen' }] : k === 'wk' ? [{ id: 3, company: 'Acme', role: 'Designer' }] : []), add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));
const saved: any[] = [];
const P = { id: 'p1', owner: 'u1', owner_email: 'me@x.com', name: 'Life Manager app', about: '', status: 'Active', side: 'Work', biz: '7', start_on: null, due_on: '2026-12-31', created_at: '', updated_at: '' };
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
  shareWith: async () => 'K7QPM-2XW9D',
  loadCovers: async () => ({ p1: 'data:image/jpeg;base64,AAAA' }),
  guestLoad: async () => ({ role: 'editor', project: { ...P, cover: null }, members: [{ project_id: 'p1', email: 'dev@x.com', role: 'editor', name: 'Dev' }], tasks: [
    { id: 't9', project_id: 'p1', milestone_id: null, title: 'Guest task', notes: '', status: 'todo', priority: 'Medium', assignee: '', due_on: null, ord: 0, created_by: '', updated_by: '', updated_at: '1' }], comments: [] }),
  checkCode: async (_p: string, id: string, code: string) => (id === 'dev@x.com' && code === 'K7QPM-2XW9D' ? 'Life Manager app' : null),
}));

it('🤝 Vision and Goals › Projects: yours and shared with you; a board you move tasks on (To do · Doing · Done)', async () => {
  const { Projects } = await import('@/components/Projects');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Projects)); });
  expect(el.textContent).toContain('Your projects');
  expect(el.textContent).toContain('Shared with you');
  expect(el.textContent).toContain('1 / 2 done');
  expect(el.textContent).toContain('by boss@y.com');
  await act(async () => { ([...el.querySelectorAll('button.prj-card')].find((b) => /Life Manager app/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const page = document.body;
  expect([...page.querySelectorAll('.pb-head')].map((x) => x.textContent)).toEqual(['To do1＋', 'Doing0＋', 'Done1＋']);
  expect(page.querySelectorAll('.pb-card[data-sort-id]').length).toBe(2); // ✋ draggable
  expect(page.querySelector('.pb-av')?.textContent).toBe('DE');
  expect(page.textContent).not.toMatch(/Review|Milestone|In progress/);
  // 📄 a task opens as a page to read; ✏️ Edit turns it into the form
  await act(async () => { ([...page.querySelectorAll('.pb-card')].find((c) => /Login screen/.test(c.textContent || '')) as HTMLElement).click(); });
  const tp = [...page.querySelectorAll('.prj-taskpage')].at(-1)!;
  expect(tp.textContent).toContain('High');
  expect(tp.querySelector('textarea[name="title"]')).toBeNull();
  await act(async () => { ([...page.querySelectorAll('button')].filter((b) => /Edit/.test(b.getAttribute('aria-label') || b.title || b.textContent || '')).at(-1) as HTMLButtonElement).click(); });
  expect(([...page.querySelectorAll('.prj-taskpage')].at(-1)!.querySelector('textarea[name="title"]') as HTMLTextAreaElement).value).toBe('Login screen');
  const edited = tp.querySelector<HTMLTextAreaElement>('textarea[name="title"]')!;
  const longTitle = 'Write tests for the project board and check that a long task title wraps while typing';
  const typeTitle = async (field: HTMLTextAreaElement, title: string) => {
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, title);
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };
  expect(edited.wrap).toBe('soft');
  Object.defineProperty(edited, 'scrollHeight', { value: 90 });
  await typeTitle(edited, longTitle);
  expect(edited.style.height).toBe('92px');
  await act(async () => edited.form!.requestSubmit());
  expect(saved[0]).toMatchObject({ id: 't1', title: longTitle });

  // ＋ quick add still submits with Enter, including when the text wraps.
  await act(async () => { page.querySelector<HTMLButtonElement>('.pb-doing .pb-add')!.click(); });
  const quick = page.querySelector<HTMLTextAreaElement>('.pb-quick textarea')!;
  expect(quick.wrap).toBe('soft');
  await typeTitle(quick, longTitle);
  await act(async () => { quick.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); });
  expect(saved[1]).toMatchObject({ project_id: 'p1', title: longTitle, status: 'doing' });
  await act(async () => { ([...page.querySelectorAll('[role=tab]')].find((b) => /People/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(page.textContent).toContain('Dev');
  expect(page.querySelector('input[aria-label="Email or phone"]')).toBeTruthy();
  expect(page.textContent).toContain('👁 Can see the people on it');
  // 🔗 share: a link and a secret code to send
  await act(async () => { ([...page.querySelectorAll('button')].find((b) => b.textContent === '🔗 Share' && b.className.includes('fclear')) as HTMLButtonElement).click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  expect(page.textContent).toContain('K7QPM-2XW9D');
  expect(page.textContent).toContain('/project-join#p1');
});

it('▦ ☰ ¶ projects show as a gallery, a table or a list', async () => {
  const { Projects } = await import('@/components/Projects');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Projects)); });
  const section = el.querySelector('section[aria-labelledby="your-projects-heading"]')!;
  const views = section.querySelector('[aria-label="Project view"]')!;
  expect(section.querySelector('h3')?.textContent).toBe('👑 Your projects');
  const view = async (label: string) => {
    await act(async () => [...views.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.includes(label))!.click());
  };
  await view('Table');
  expect(section.querySelectorAll('table tbody tr')).toHaveLength(1);
  expect(section.querySelector('table')?.textContent).toContain('Life Manager app');
  await view('List');
  expect(section.querySelectorAll('.prj-list li')).toHaveLength(1);
  await view('Gallery');
  expect(section.querySelectorAll('button.prj-card')).toHaveLength(1);
  expect(el.querySelector('button.prj-card img.hc-cover')?.getAttribute('src')).toBe('data:image/jpeg;base64,AAAA'); // 🖼️ cover
});

it('🔗 the join page checks the email / phone and code before anything else', async () => {
  const { ProjectJoin } = await import('@/app/project-join/view');
  location.hash = '#p1';
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ProjectJoin)); });
  const [id, code] = [...el.querySelectorAll('input')] as HTMLInputElement[];
  const type = async (i: HTMLInputElement, v: string) => { await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); }); };
  await type(id, 'dev@x.com'); await type(code, 'wrong');
  await act(async () => { (el.querySelector('form') as HTMLFormElement).requestSubmit(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  expect(el.textContent).toContain('don’t match this project');
  expect(el.querySelector('input[type="password"]')).toBeNull(); // only email / phone and the code
  // the right ones: the project opens right here, no login
  await type(code, 'K7QPM-2XW9D');
  await act(async () => { (el.querySelector('form') as HTMLFormElement).requestSubmit(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  expect(document.body.textContent).toContain('Guest task');
  // 👥 not let to see people: no People tab
  expect([...[...document.querySelectorAll('[aria-label="Project"]')].at(-1)!.querySelectorAll('[role=tab]')].map((b) => b.textContent)).toEqual(['📋 Board', 'ℹ️ About']);
  expect(localStorage.getItem('lifemgr-project-guest:p1')).toContain('K7QPM-2XW9D');
});

it('👤 / 💼 each project is personal or for a business / job: tabs All → Personal → each, and the switch', async () => {
  const { Projects } = await import('@/components/Projects');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Projects)); });
  expect([...el.querySelectorAll('[aria-label="Personal or work"] [role=tab]')].map((b) => b.textContent)).toEqual(['🗂️ All', '👤 Personal', '🏢 Owala Kitchen', '💼 Acme · Designer']);
  await act(async () => { ([...el.querySelectorAll('[role=tab]')].find((b) => b.textContent === '👤 Personal') as HTMLButtonElement).click(); });
  expect(el.textContent).not.toContain('Life Manager app'); // a Work project
  await act(async () => { ([...el.querySelectorAll('[role=tab]')].find((b) => b.textContent === '🏢 Owala Kitchen') as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Life Manager app');
  scope = 'life';
  await act(async () => { root.render(h(Projects, { key: 'life' } as any)); });
  expect(el.querySelector('[aria-label="Personal or work"]')).toBeNull();
  expect(el.querySelectorAll('button.prj-card').length).toBe(1); // only the one shared with you
  scope = 'all';
});

it('switches project tasks among Gallery, Table, List and the drag-and-drop Board', async () => {
  const { Projects } = await import('@/components/Projects');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const click = async (button: HTMLElement) => act(async () => button.click());
  const selectView = async (name: string) => {
    const options = [...el.querySelectorAll<HTMLButtonElement>('[aria-label="Project task view"] button')];
    await click(options.find((button) => button.textContent === name)!);
  };
  try {
    await act(async () => root.render(h(Projects)));
    await click(el.querySelector<HTMLButtonElement>('button.prj-card')!);
    await selectView('Gallery');
    expect(el.querySelectorAll('.prj-task-gallery .pb-card')).toHaveLength(2);
    expect(el.querySelector('.prj-task-gallery')?.textContent).toContain('Done');
    await selectView('Table');
    expect(el.querySelectorAll('.prj-task-table tbody tr')).toHaveLength(2);
    expect(el.querySelector('.prj-task-table')?.textContent).toContain('Budget page');
    await selectView('List');
    expect(el.querySelectorAll('.prj-task-list li')).toHaveLength(2);
    expect(localStorage.getItem('lifemgr-view-project-tasks')).toBe('list');

    const add = [...el.querySelectorAll<HTMLButtonElement>('.pb-bar button')].find((button) => button.textContent?.includes('Add task'))!;
    await click(add);
    const title = el.querySelector<HTMLTextAreaElement>('.prj-taskpage textarea[name="title"]')!;
    expect(title.value).toBe('');
    const newTitle = 'Add a task from List';
    const saveIndex = saved.length;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(title, newTitle);
      title.form!.requestSubmit();
    });
    expect(saved[saveIndex]).toMatchObject({ project_id: 'p1', title: newTitle, status: 'todo', ord: 1 });

    await click(el.querySelector<HTMLButtonElement>('.prj-task-list button')!);
    expect(el.querySelector('.prj-taskpage')).toBeTruthy();
    await selectView('Board');
    expect(el.querySelectorAll('.pb-card[data-sort-id]')).toHaveLength(2);
    expect(el.querySelector('.pb-todo .pb-card [title="Medium priority"]')?.textContent).toBe('⚑ Medium');
    expect(el.querySelector('.pb-done .pb-card [title="High priority"]')?.textContent).toBe('⚑ High');
  } finally {
    await act(async () => root.unmount());
    el.remove();
    localStorage.removeItem('lifemgr-view-project-tasks');
  }
});
