// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  todo: [
    { id: 1, text: 'Bring back tiffins', status: 'Not started' },
    { id: 2, text: 'Tiffin from Arpit', parent: 1, status: 'Not started' },
    { id: 3, text: 'Old idea', status: 'Not started', arch: true },
  ],
  goal: [{ id: 10, title: 'Run a marathon', status: 'In progress' }],
  bud: [{ id: 20, name: 'Printer ink', important: true, urgent: true, stock: false }],
};
const patch = vi.fn((k: string, id: any, ch: any) => { const r = data[k].find((x) => x.id === id); Object.assign(r, ch); });
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🏔️ Vision and Goals › All: 🗄️ archive to-dos (with sub-tasks), goals and Buy ASAP into 🗄️ Archived, last; ↩️ brings them back', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  const draw = async () => { await act(async () => { root.render(h(GoalsOverview, { open() {}, key: Math.random() })); }); };
  await draw();
  const secs = [...el.querySelectorAll('section.ov-sec')];
  expect(secs[secs.length - 1].getAttribute('aria-label')).toBe('Archived');
  expect(secs[secs.length - 1].textContent).toContain('Old idea');
  const arch = (name: string) => (el.querySelector(`[aria-label="Archive ${name}"]`) as HTMLButtonElement);
  await act(async () => { arch('Bring back tiffins').click(); });
  expect(data.todo[0].arch).toBe(true);
  expect(data.todo[1]).toMatchObject({ arch: true, archBy: '1' });
  await act(async () => { arch('Run a marathon').click(); arch('Printer ink').click(); });
  expect(data.goal[0].arch).toBe(true);
  expect(data.bud[0].arch).toBe(true);
  await draw();
  const last = [...el.querySelectorAll('section.ov-sec')].pop()!;
  for (const n of ['Bring back tiffins', 'Run a marathon', 'Printer ink']) expect(last.textContent).toContain(n);
  expect(last.textContent).not.toContain('Tiffin from Arpit'); // goes back with its task
  await act(async () => { (last.querySelector('[aria-label="Unarchive Bring back tiffins"]') as HTMLButtonElement).click(); });
  expect(data.todo[0].arch).toBe(false);
  expect(data.todo[1].arch).toBe(false);
});

it('⊟ Collapse all folds every section to its title; ⊞ Expand all opens them (and sub-tasks)', async () => {
  localStorage.clear();
  data.todo.forEach((r) => { r.arch = r.id === 3; });
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(GoalsOverview, { open() {} })); });
  const btn = (re: RegExp) => [...el.querySelectorAll('button')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement | undefined;
  expect(el.querySelectorAll('section.ov-shut').length).toBe(0);
  await act(async () => { btn(/Collapse all/)!.click(); });
  expect(el.querySelectorAll('section.ov-shut').length).toBe(el.querySelectorAll('section.ov-sec').length);
  await act(async () => { btn(/Expand all/)!.click(); });
  expect(el.querySelectorAll('section.ov-shut').length).toBe(0);
  expect(el.textContent).toContain('Tiffin from Arpit');
  // one section folds by its title
  const h3 = el.querySelector('section[aria-label="Archived"] h3') as HTMLElement;
  await act(async () => { h3.click(); });
  expect(el.querySelector('section[aria-label="Archived"]')!.classList.contains('ov-shut')).toBe(true);
});
