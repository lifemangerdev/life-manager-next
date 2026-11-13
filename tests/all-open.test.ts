// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  todo: [
    { id: 1, text: 'Buy milk', cat: 'Health', status: 'Not started' },
    { id: 2, text: 'Send invoice', cat: 'Work', status: 'Not started' },
  ],
  goal: [
    { id: 1, title: 'Run a marathon', share: 'Personal', status: 'Not started' },
    { id: 2, title: 'Double revenue', share: 'Work', status: 'Not started' },
  ],
  bud: [{ id: 9, name: 'Printer ink', share: 'Personal', important: true, urgent: true, stock: false, qty: '1', rec: 'Monthly' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'life' }));

const mount = async (C: any) => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(C)); });
  const click = async (re: RegExp, sel = 'button') => { await act(async () => { ([...el.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
  return { el, click };
};


it('Vision and Goals › All: a task and a goal open in their edit pop-ups on a click', async () => {
  localStorage.setItem('lifemgr-goal-level', 'all');
  const { Goals } = await import('@/components/pages/goals');
  const { el, click } = await mount(Goals);
  await click(/Buy milk/, '.ov-open');
  expect(el.querySelector('.modal-bg #edit-title')?.textContent).toContain('Buy milk');
  await click(/^Exit$|^Cancel$/, '.modal-bg button');
  await click(/^Exit$/, '.modal-bg button');
  expect(el.querySelector('.modal-bg #edit-title')).toBeNull();
  // the goal's row (not only its name) opens it too
  await click(/Run a marathon/, '.ov-row');
  expect(el.querySelector('.modal-bg #edit-title')?.textContent).toContain('Run a marathon');
  localStorage.removeItem('lifemgr-goal-level');
});

it('Vision and Goals › All: a ⚡ Buy ASAP item opens in Budget’s edit pop-up on a click', async () => {
  localStorage.setItem('lifemgr-goal-level', 'all');
  const { Goals } = await import('@/components/pages/goals');
  const { el, click } = await mount(Goals);
  await click(/Printer ink/, '.ov-row');
  expect(el.querySelector('.modal-bg #edit-title')?.textContent).toContain('Printer ink');
  localStorage.removeItem('lifemgr-goal-level');
});

it('Vision and Goals › All: 📅 Today and 🌅 Tomorrow list the goals and tasks due then', async () => {
  const { today, ld } = await import('@/lib/util');
  const t1 = new Date(today() + 'T12:00'); t1.setDate(t1.getDate() + 1);
  rows.todo.push({ id: 3, text: 'Call the plumber', due: today(), status: 'Not started' }, { id: 4, text: 'Pay rent', due: ld(t1), status: 'Not started' });
  localStorage.setItem('lifemgr-goal-level', 'all');
  const { Goals } = await import('@/components/pages/goals');
  const { el } = await mount(Goals);
  expect(el.querySelector('[aria-label="Today"]')?.textContent).toContain('Call the plumber');
  expect(el.querySelector('[aria-label="Tomorrow"]')?.textContent).toContain('Pay rent');
  expect(el.querySelector('[aria-label="Today"]')?.textContent).not.toContain('Pay rent');
  rows.todo.splice(2);
  localStorage.removeItem('lifemgr-goal-level');
});

it('Vision and Goals › All: ⚠️ Overdue lists open goals and tasks whose date has passed, before Today', async () => {
  rows.todo.push({ id: 5, text: 'File taxes', due: '2020-03-31', status: 'Not started' }, { id: 6, text: 'Done long ago', due: '2020-01-01', status: 'Completed' });
  rows.goal.push({ id: 7, title: 'Learn Spanish', share: 'Personal', status: 'In progress', by: '2021-01-01' });
  localStorage.setItem('lifemgr-goal-level', 'all');
  const { Goals } = await import('@/components/pages/goals');
  const { el } = await mount(Goals);
  const over = el.querySelector('[aria-label="Overdue"]')!;
  expect(over.textContent).toContain('OVERDUE (2)');
  expect(over.textContent).toContain('File taxes');
  expect(over.textContent).toContain('Learn Spanish');
  expect(over.textContent).not.toContain('Done long ago');
  // it comes before Today
  const secs = [...el.querySelectorAll('.goals-ov > section')].map((s) => s.getAttribute('aria-label'));
  expect(secs.indexOf('Overdue')).toBeLessThan(secs.indexOf('Today'));
  rows.todo.splice(rows.todo.findIndex((r) => r.id === 5), 2); rows.goal.pop();
  localStorage.removeItem('lifemgr-goal-level');
});
