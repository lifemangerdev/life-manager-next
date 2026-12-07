// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Goals } from '@/components/pages/goals';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { patch } = vi.hoisted(() => ({ patch: vi.fn() }));
const rows: Record<string, any[]> = {
  goal: Array.from({ length: 14 }, (_, i) => ({ id: i + 1, title: `Goal ${i + 1}`, share: 'Personal', notes: i === 13 ? 'needle' : '' })),
  todo: [{ id: 1, text: 'Parent task', share: 'Personal' }, { id: 2, parent: 1, text: 'Needle sub-task', share: 'Personal' }, { id: 3, text: 'Needle work task', share: 'Work', biz: [1] }],
  bud: [{ id: 1, name: 'Urgent purchase', tags: ['needle'], important: true, urgent: true, share: 'Personal' }],
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {}, me: {}, mission: { vision: 'Needle destination' } }, list: (k: string) => rows[k] || [], patch, add() {}, del() {}, setKey() {}, vault: 'off' }) }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'life' }));
it('searches the All overview across sections, preserves sub-task context and clears results', async () => {
  localStorage.clear();
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  await act(async () => root.render(h(Goals)));
  await act(async () => (el.querySelector('.goals-main-level button') as HTMLButtonElement).click());
  const input = el.querySelector('input[aria-label="Search Vision and Goals"]') as HTMLInputElement;
  const type = async (value: string) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await type(' NeEdLe ');
  const overview = el.querySelector('.goals-ov')!;
  expect(overview.textContent).toContain('Goal 14');
  expect(overview.textContent).not.toContain('Goal 1 ');
  expect(overview.textContent).toContain('Parent task');
  expect(overview.textContent).toContain('Needle sub-task');
  expect(overview.textContent).not.toContain('Needle work task');
  expect(overview.textContent).toContain('Urgent purchase');
  expect(overview.textContent).toContain('Needle destination');
  await type('no-such-match');
  expect(overview.textContent).toContain('No goals match this search.');
  expect(overview.textContent).toContain('No tasks match this search.');
  await act(async () => ([...el.querySelectorAll('button')].find((b) => b.textContent === 'Clear search') as HTMLButtonElement).click());
  expect(input.value).toBe('');
  expect(overview.textContent).toContain('Goal 1');
  await act(async () => root.unmount()); el.remove();
});

it('changes and clears goal and task due dates directly without opening an editor', async () => {
  localStorage.clear(); patch.mockClear();
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  await act(async () => root.render(h(Goals)));
  await act(async () => (el.querySelector('.goals-main-level button') as HTMLButtonElement).click());
  for (const [name, collection, field] of [['Goal 1', 'goal', 'by'], ['Parent task', 'todo', 'due']]) {
    const input = el.querySelector(`input[aria-label="Deadline for ${name}"]`) as HTMLInputElement;
    expect(input.type).toBe('date');
    await act(async () => input.click());
    expect(el.querySelector('[role="dialog"]')).toBeNull();
    for (const value of ['2026-11-12', '']) {
      await act(async () => {
        input.value = value ? '' : '2026-11-12';
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
      expect(patch).toHaveBeenLastCalledWith(collection, 1, expect.objectContaining({ [field]: value, edited: expect.any(String) }));
    }
  }
  await act(async () => root.unmount()); el.remove();
});

it('sorts overview goals by due date or status with undated goals last', async () => {
  const original = rows.goal;
  rows.goal = [
    { id: 101, title: 'Undated', share: 'Personal' },
    { id: 102, title: 'Later active', share: 'Personal', by: '2026-12-20', status: 'In progress' },
    { id: 103, title: 'Earlier planned', share: 'Personal', by: '2026-12-10', status: 'Not started' },
    { id: 104, title: 'Earlier active', share: 'Personal', by: '2026-12-10', status: 'In progress' },
  ];
  localStorage.clear();
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  try {
    await act(async () => root.render(h(Goals)));
    await act(async () => (el.querySelector('.goals-main-level button') as HTMLButtonElement).click());
    const sort = el.querySelector('select[aria-label="Sort goals"]') as HTMLSelectElement;
    const names = () => [...sort.closest('section')!.querySelectorAll('.ov-open')].map((n) => (n.getAttribute('aria-label') || '').replace(/^Open /, ''));
    expect(names()).toEqual(['Earlier active', 'Earlier planned', 'Later active', 'Undated']);
    await act(async () => { sort.value = 'status'; sort.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(names()).toEqual(['Earlier active', 'Later active', 'Earlier planned', 'Undated']);
  } finally {
    await act(async () => root.unmount()); el.remove(); rows.goal = original;
  }
});

it('shows records marked Todo under Todo instead of Goals and edits their original record', async () => {
  const original = rows.goal;
  rows.goal = [...original, { id: 1, title: 'Fridge transfered from home to owk office', kind: 'Todo', share: 'Personal', by: '2099-11-12', wcat: 'Inventory & Procurement' }];
  localStorage.clear(); patch.mockClear();
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  try {
    await act(async () => root.render(h(Goals)));
    await act(async () => (el.querySelector('.goals-main-level button') as HTMLButtonElement).click());
    const overview = el.querySelector('.goals-ov')!;
    const section = (heading: string) => [...overview.querySelectorAll('section')].find((s) => s.querySelector('h3')?.textContent?.includes(heading))!;
    expect(section('🏔️ Goals').textContent).not.toContain('Fridge transfered');
    const todo = section('✅ Todo');
    expect(todo.textContent).toContain('Fridge transfered');
    expect(todo.textContent).toContain('Parent task');
    const date = todo.querySelector('input[aria-label="Deadline for Fridge transfered from home to owk office"]') as HTMLInputElement;
    expect(date.value).toBe('2099-11-12');
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(date, '2099-11-13');
      date.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(patch).toHaveBeenLastCalledWith('goal', 1, expect.objectContaining({ by: '2099-11-13' }));
    const status = todo.querySelector('select[aria-label="Status for Fridge transfered from home to owk office"]') as HTMLSelectElement;
    await act(async () => { status.value = 'In progress'; status.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(patch).toHaveBeenLastCalledWith('goal', 1, expect.objectContaining({ status: 'In progress' }));
  } finally {
    await act(async () => root.unmount()); el.remove(); rows.goal = original;
  }
});

it('schedules Buy ASAP purchases without copying tasks and opens their budget editor', async () => {
  const { today, ld } = await import('@/lib/util');
  const tomorrow = new Date(today() + 'T12:00'); tomorrow.setDate(tomorrow.getDate() + 1);
  const original = rows.bud;
  rows.bud = [
    { id: 101, name: 'Printer today', share: 'Personal', important: true, urgent: true, due: today() },
    { id: 102, name: 'Desk tomorrow', share: 'Personal', important: true, urgent: true, due: ld(tomorrow) },
    { id: 103, name: 'Undated purchase', share: 'Personal', important: true, urgent: true },
    { id: 104, name: 'Already bought', share: 'Personal', important: true, urgent: true, due: today(), stock: true },
    { id: 105, name: 'Work purchase', share: 'Work', biz: [1], important: true, urgent: true, due: today() },
  ];
  const taskCount = rows.todo.length;
  localStorage.clear(); patch.mockClear();
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  try {
    await act(async () => root.render(h(Goals)));
    await act(async () => (el.querySelector('.goals-main-level button') as HTMLButtonElement).click());
    const overview = el.querySelector('.goals-ov')!;
    const section = (heading: string) => [...overview.querySelectorAll('section')].find((s) => s.querySelector('h3')?.textContent?.includes(heading))!;
    expect(section('TODAY').textContent).toContain('Printer today');
    expect(section('TODAY').textContent).not.toContain('Desk tomorrow');
    expect(section('TOMORROW').textContent).toContain('Desk tomorrow');
    // ⚡ Buy ASAP items stay out of ✅ Todo (they have their own section, and dated ones show in Today / Tomorrow)
    expect(section('✅ Todo').textContent).not.toContain('Printer today');
    expect(section('✅ Todo').textContent).not.toContain('Undated purchase');
    expect(overview.textContent).not.toContain('Already bought');
    expect(overview.textContent).not.toContain('Work purchase');
    expect(rows.todo).toHaveLength(taskCount);
    const asap = section('⚡ Buy ASAP');
    const due = asap.querySelector('input[aria-label="Deadline for Undated purchase"]') as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(due, today());
      due.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(patch).toHaveBeenLastCalledWith('bud', 103, expect.objectContaining({ due: today() }));
    // ⚡ Buy ASAP lists only undated items: a dated one is opened from its day
    expect(asap.textContent).not.toContain('Printer today');
    await act(async () => ([...section('TODAY').querySelectorAll('button')].find((b) => b.textContent?.includes('Printer today')) as HTMLButtonElement).click());
    expect(el.querySelector('[role="dialog"]')?.textContent).toContain('Printer today');
    expect((el.querySelector('.modal input[name="due"]') as HTMLInputElement)?.value).toBe(today());
  } finally {
    await act(async () => root.unmount()); el.remove(); rows.bud = original;
  }
});

it('loads more tasks and goals in place without leaving the All tab', async () => {
  const originalTasks = rows.todo;
  rows.todo = Array.from({ length: 26 }, (_, i) => ({ id: i + 1, text: `Extra task ${i + 1}`, share: 'Personal' }));
  localStorage.clear();
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  try {
    await act(async () => root.render(h(Goals)));
    await act(async () => (el.querySelector('.goals-main-level button') as HTMLButtonElement).click());
    const overview = el.querySelector('.goals-ov')!;
    const section = (heading: string) => [...overview.querySelectorAll('section')].find((s) => s.querySelector('h3')?.textContent?.includes(heading))!;
    const tasks = section('✅ Todo'), goals = section('🏔️ Goals');
    const click = async (within: Element, label: string) => act(async () => ([...within.querySelectorAll('button')].find((b) => b.textContent === label) as HTMLButtonElement).click());
    expect(tasks.querySelectorAll('.ov-row')).toHaveLength(12);
    expect(goals.querySelectorAll('.ov-row')).toHaveLength(12);
    await click(tasks, '+12 more tasks →');
    expect(tasks.querySelectorAll('.ov-row')).toHaveLength(24);
    await click(tasks, '+2 more tasks →');
    expect(tasks.querySelectorAll('.ov-row')).toHaveLength(26);
    await click(goals, '+2 more goals →');
    expect(goals.querySelectorAll('.ov-row')).toHaveLength(14);
    expect(el.querySelector('.goals-main-level [aria-selected="true"]')?.textContent).toContain('All');
    await click(tasks, '− Show fewer tasks');
    expect(tasks.querySelectorAll('.ov-row')).toHaveLength(12);
    expect(goals.querySelectorAll('.ov-row')).toHaveLength(14);
  } finally {
    await act(async () => root.unmount()); el.remove(); rows.todo = originalTasks;
  }
});

it('groups open items due later this week using the configured week end', async () => {
  const { setWeekStart } = await import('@/lib/util');
  const original = { goal: rows.goal, todo: rows.todo, bud: rows.bud };
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 8, 12));
  setWeekStart('Sun');
  rows.goal = [
    { id: 201, title: 'Weekly goal', by: '2026-12-12', share: 'Personal' },
    { id: 202, title: 'Tomorrow goal', by: '2026-12-09', share: 'Personal' },
    { id: 203, title: 'Next week goal', by: '2026-12-13', share: 'Personal' },
    { id: 204, title: 'Undated goal', share: 'Personal', steps: [{ t: 'Weekly goal step', date: '2026-12-10', kind: 'Goal' }] },
    { id: 205, title: 'Completed weekly goal', by: '2026-12-10', share: 'Personal', status: 'Completed' },
  ];
  rows.todo = [
    { id: 211, text: 'Weekly task', due: '2026-12-11', share: 'Personal' },
    { id: 212, text: 'Later child task', due: '2026-12-13', parent: 211, share: 'Personal' },
    { id: 213, text: 'Overdue task', due: '2026-12-07', share: 'Personal' },
    { id: 214, text: 'Today task', due: '2026-12-08', share: 'Personal' },
    { id: 215, text: 'Work task', due: '2026-12-11', share: 'Work' },
  ];
  rows.bud = [{ id: 221, name: 'Weekly purchase', due: '2026-12-10', important: true, urgent: true, share: 'Personal' }];
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  try {
    await act(async () => root.render(h(Goals)));
    await act(async () => el.querySelector<HTMLButtonElement>('.goals-main-level button')!.click());
    const week = el.querySelector<HTMLElement>('section[aria-label="This week"]')!;
    expect(week.textContent).toContain('Weekly goal');
    expect(week.textContent).toContain('Weekly goal step');
    expect(week.textContent).toContain('Weekly task');
    expect(week.textContent).toContain('Weekly purchase');
    for (const name of ['Tomorrow goal', 'Next week goal', 'Completed weekly goal', 'Later child task', 'Overdue task', 'Today task', 'Work task']) {
      expect(week.textContent).not.toContain(name);
    }
    const openNames = [...el.querySelectorAll('button.ov-open')].map((item) => item.textContent);
    expect(openNames.filter((name) => name?.includes('Weekly task'))).toHaveLength(1);
    expect(openNames.some((name) => name?.includes('Later child task'))).toBe(true);
    const collapse = [...el.querySelectorAll('button')].find((button) => button.textContent?.includes('Collapse all'))!;
    await act(async () => collapse.click());
    expect(week.querySelector('h3')?.getAttribute('aria-expanded')).toBe('false');
  } finally {
    await act(async () => root.unmount());
    el.remove();
    Object.assign(rows, original);
    setWeekStart();
    vi.useRealTimers();
    localStorage.clear();
  }
});
