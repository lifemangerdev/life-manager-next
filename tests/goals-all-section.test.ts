// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  goal: [
    { id: 1, title: 'Launch the portfolio', by: '2099-01-01', share: 'Personal' },
    { id: 2, title: 'Completed goal', status: 'Completed', share: 'Personal' },
  ],
  todo: [
    { id: 1, text: 'Send proposal', due: today(), share: 'Personal' },
    { id: 2, text: 'Attach the estimate', parent: '1', share: 'Personal' },
    { id: 3, text: 'Archived task', arch: true, share: 'Personal' },
  ],
  bud: [
    { id: 1, name: 'Paper', important: true, urgent: true, stock: false, share: 'Personal' },
    { id: 2, name: 'Printer ink', important: true, urgent: true, stock: false, due: today(), share: 'Personal' },
    { id: 3, name: 'Bought already', important: true, urgent: true, stock: true, share: 'Personal' },
  ],
};
const patch = vi.fn();
const state: Record<string, unknown> = {};
const setKey = (key: string, value: unknown) => { state[key] = value; };
vi.mock('@/lib/store', async original => ({
  ...(await original<any>()),
  useStore: () => ({ S: state, list: (key: string) => data[key] || [], add() {}, patch, setKey }),
}));
vi.mock('@/lib/scope', async original => ({ ...(await original<any>()), useScope: () => 'all' }));

it('combines open Todo, Goals and Buy ASAP once each, including dated purchases and subtasks', async () => {
  const { GoalsOverview } = await import('@/components/pages/goals');
  const { setFieldValue } = await import('@/components/Crud');
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as any;
  localStorage.clear();
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(GoalsOverview, { open() {} })));
    const moves = host.querySelector('section[aria-label="Next 3 Moves"]')!;
    expect(moves.nextElementSibling?.getAttribute('aria-label')).toBe('Today');
    const inputs = moves.querySelectorAll<HTMLInputElement>('input[type="text"]');
    expect([...inputs].map(input => input.value)).toEqual(['', '', '']);
    const todaySection = moves.nextElementSibling!;
    expect(todaySection.textContent).toContain('Send proposal');
    await act(async () => { inputs[0].focus(); setFieldValue(inputs[0], 'Call Maya'); inputs[0].blur(); });
    expect(state.goalsNextMove1).toEqual({ text: 'Call Maya', done: false });
    await act(async () => moves.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
    expect(state.goalsNextMove1).toEqual({ text: 'Call Maya', done: true });
    expect(todaySection.textContent).not.toContain('Call Maya');
    expect(todaySection.textContent).toContain('Send proposal');
    const section = host.querySelector('section[aria-label="All"]')!;
    expect(section.querySelector('h3')?.textContent).toBe('All (5)');
    const names = () => [...section.querySelectorAll('.ov-open')].map(button => button.getAttribute('aria-label') || button.textContent);
    expect(names()).toEqual(['Open Send proposal', '⚡ Buy Printer ink', 'Open Launch the portfolio', 'Open Attach the estimate', '⚡ Buy Paper']);

    const bought = [...section.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === '🛒 Bought')!;
    await act(async () => bought.click());
    expect(patch).toHaveBeenCalledWith('bud', 2, expect.objectContaining({ stock: true }));

    const search = host.querySelector<HTMLInputElement>('input[aria-label="Search Vision and Goals"]')!;
    await act(async () => setFieldValue(search, 'printer'));
    expect(names()).toEqual(['⚡ Buy Printer ink']);
    const header = section.querySelector('h3')!;
    await act(async () => header.click());
    expect(header.getAttribute('aria-expanded')).toBe('false');
    expect(names()).toEqual([]);
  } finally {
    await act(async () => root.unmount());
    delete state.goalsNextMove1;
    host.remove();
    localStorage.clear();
  }
});

it('drops Buy ASAP above a Todo and restores the mixed order after remounting', async () => {
  const { GoalsOverview } = await import('@/components/pages/goals');
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as any;
  localStorage.clear();
  const host = document.body.appendChild(document.createElement('div'));
  let root = createRoot(host);
  const hitTest = document.elementFromPoint;
  const pointer = (type: string, x: number, y: number) =>
    Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }), { pointerType: 'mouse' });
  const ids = () => [...host.querySelectorAll('[data-sort-zone="all-items"] > [data-sort-id]')]
    .map(row => row.getAttribute('data-sort-id'));
  try {
    await act(async () => root.render(h(GoalsOverview, { open() {} })));
    const target = host.querySelector<HTMLElement>('[data-sort-zone="all-items"] > [data-sort-id="todo:1"]')!;
    const grip = host.querySelector('[aria-label="Reorder Paper"]')!;
    document.elementFromPoint = () => target;
    await act(async () => {
      grip.dispatchEvent(pointer('pointerdown', 10, 130));
      window.dispatchEvent(pointer('pointermove', 10, -1));
    });
    expect(target.previousElementSibling?.hasAttribute('data-sort-ph')).toBe(true);
    await act(async () => { window.dispatchEvent(pointer('pointerup', 10, -1)); });
    const expected = ['budget:1', 'todo:1', 'budget:2', 'goal:1', 'todo:2'];
    expect(state.goalsOverviewAllOrder).toEqual(expected);
    expect(ids()).toEqual(expected);

    await act(async () => root.unmount());
    root = createRoot(host);
    await act(async () => root.render(h(GoalsOverview, { open() {} })));
    expect(ids()).toEqual(expected);
    const reset = [...host.querySelectorAll('button')].find(button => button.textContent === 'Reset order')!;
    await act(async () => { reset.click(); });
    expect(state.goalsOverviewAllOrder).toEqual([]);
  } finally {
    await act(async () => root.unmount());
    document.elementFromPoint = hitTest;
    delete state.goalsOverviewAllOrder;
    host.remove();
    localStorage.clear();
  }
});

it('reschedules items between date sections and returns them to their original lists', async () => {
  const { GoalsOverview } = await import('@/components/pages/goals');
  const { ld } = await import('@/lib/util');
  const tomorrow = new Date(today() + 'T12:00');
  tomorrow.setDate(tomorrow.getDate() + 1);
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as any;
  localStorage.clear();
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const original = document.elementFromPoint;
  const originalDue = data.todo[0].due;
  const paperDue = data.bud[0].due;
  patch.mockClear();
  const drop = async (from: string, name: string, to: string) => {
    const grip = host.querySelector(`[data-sort-zone="date-${from}"] [title="Drag ${name} to reschedule"]`)!;
    const target = host.querySelector(`[data-sort-zone="date-${to}"]`)!;
    document.elementFromPoint = () => target;
    const pointer = (type: string, y: number) =>
      Object.assign(new MouseEvent(type, { bubbles: true, clientX: 10, clientY: y }), { pointerType: 'mouse' });
    await act(async () => {
      grip.dispatchEvent(pointer('pointerdown', 130));
      window.dispatchEvent(pointer('pointermove', 160));
    });
    expect(target.getAttribute('data-reschedule-target')).toBe('true');
    await act(async () => { window.dispatchEvent(pointer('pointerup', 160)); });
  };
  try {
    await act(async () => root.render(h(GoalsOverview, { open() {} })));
    await drop('today', 'Send proposal', 'tomorrow');
    expect(patch).toHaveBeenLastCalledWith('todo', 1, expect.objectContaining({ due: ld(tomorrow) }));
    data.todo[0].due = ld(tomorrow);
    await act(async () => root.render(h(GoalsOverview, { open() {} })));
    await drop('tomorrow', 'Send proposal', 'today');
    expect(patch).toHaveBeenLastCalledWith('todo', 1, expect.objectContaining({ due: today() }));
    await drop('asap', 'Paper', 'today');
    expect(patch).toHaveBeenLastCalledWith('bud', 1, expect.objectContaining({ due: today() }));
    data.bud[0].due = today();
    await act(async () => root.render(h(GoalsOverview, { open() {} })));
    await drop('today', 'Paper', 'asap');
    expect(patch).toHaveBeenLastCalledWith('bud', 1, expect.objectContaining({ due: '' }));
  } finally {
    await act(async () => root.unmount());
    document.elementFromPoint = original;
    data.todo[0].due = originalDue;
    data.bud[0].due = paperDue;
    host.remove();
    localStorage.clear();
  }
});

it('copies drops into empty Next 3 Moves slots without rescheduling or replacing existing moves', async () => {
  const { GoalsOverview } = await import('@/components/pages/goals');
  const { setFieldValue } = await import('@/components/Crud');
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as any;
  localStorage.clear();
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const original = document.elementFromPoint;
  const slot = (n: number) => host.querySelector<HTMLInputElement>(`[aria-label="Next move ${n}"]`)!;
  const section = () => host.querySelector('section[aria-label="Next 3 Moves"]')!;
  const drop = async (selector: string, target: Element) => {
    const source = host.querySelector(selector)!;
    document.elementFromPoint = () => target;
    const pointer = (type: string, y: number) =>
      Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: 10, clientY: y }), { pointerType: 'mouse' });
    await act(async () => { source.dispatchEvent(pointer('pointerdown', 350)); });
    await act(async () => { window.dispatchEvent(pointer('pointermove', 150)); });
    expect(section().getAttribute('data-reschedule-target')).toBe('true');
    await act(async () => { window.dispatchEvent(pointer('pointerup', 150)); });
  };
  try {
    await act(async () => root.render(h(GoalsOverview, { open() {} })));
    patch.mockClear();
    await act(async () => { slot(1).focus(); setFieldValue(slot(1), 'Keep this'); });
    await drop('[data-sort-zone="date-today"] [title="Drag Send proposal to reschedule"]', slot(3));
    expect(slot(3).value).toBe('Send proposal');
    await drop('[aria-label="Reorder Paper"]', slot(1));
    expect(slot(1).value).toBe('Keep this');
    expect(slot(2).value).toBe('Buy Paper');
    await drop('[data-sort-zone="date-today"] [data-sort-id="t:1"]', section());
    expect(section().textContent).toContain('All three moves are full');
    expect(state.goalsNextMove3).toEqual({ text: 'Send proposal', done: false });

    // A cleared field is available immediately, including before the usual autosave delay.
    await act(async () => setFieldValue(slot(2), ''));
    expect(section().textContent).not.toContain('All three moves are full');
    await drop('[aria-label="Reorder Launch the portfolio"]', section());
    expect(slot(2).value).toBe('Launch the portfolio');
    // The pointer sorter consumes the click generated at the end of a drag.
    slot(2).click();
    await act(async () => section().querySelector<HTMLInputElement>('[aria-label="Complete move 3"]')!.click());
    await drop('[aria-label="Reorder Paper"]', slot(3));
    expect(state.goalsNextMove3).toEqual({ text: 'Buy Paper', done: false });
    expect(slot(1).value).toBe('Keep this');
    expect(slot(2).value).toBe('Launch the portfolio');
    slot(1).click();
    await act(async () => section().querySelector<HTMLButtonElement>('[aria-label="Clear move 1"]')!.click());
    expect(slot(1).value).toBe('');
    await act(async () => setFieldValue(slot(1), ' \u2060\u200e '));
    await drop('[data-sort-zone="date-today"] [data-sort-id="t:1"]', slot(1));
    expect(slot(1).value).toBe('Send proposal');
    expect(patch).not.toHaveBeenCalled();
    expect(state.goalsOverviewAllOrder).toBeUndefined();
  } finally {
    await act(async () => root.unmount());
    for (const n of [1, 2, 3]) delete state[`goalsNextMove${n}`];
    document.elementFromPoint = original;
    host.remove();
    localStorage.clear();
  }
});

it('moves whole collapsed sections, remembers the order when expanded and supports reset', async () => {
  const { GoalsOverview } = await import('@/components/pages/goals');
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as any;
  localStorage.clear();
  const host = document.body.appendChild(document.createElement('div'));
  let root = createRoot(host);
  const original = document.elementFromPoint;
  const click = async (text: string) => act(async () => {
    [...host.querySelectorAll('button')].find(b => b.textContent?.includes(text))!.click();
  });
  const first = () => host.querySelector('.goals-ov > section')?.getAttribute('aria-label');
  const handles = () => host.querySelectorAll<HTMLButtonElement>('.ov-section-grip');
  const pointer = (type: string, y: number) =>
    Object.assign(new MouseEvent(type, { bubbles: true, clientX: 10, clientY: y }), { pointerType: 'mouse' });
  try {
    await act(async () => root.render(h(GoalsOverview, { open() {} })));
    patch.mockClear();
    expect(handles()).toHaveLength(0);
    await click('Collapse all');
    expect(handles()).toHaveLength(11);
    const target = host.querySelector<HTMLElement>('section[aria-label="Next 3 Moves"]')!;
    target.getBoundingClientRect = () => new DOMRect(0, 100, 300, 80);
    document.elementFromPoint = () => target.querySelector('h3');
    await act(async () => {
      handles()[10].dispatchEvent(pointer('pointerdown', 400));
      window.dispatchEvent(pointer('pointermove', 115));
    });
    expect(target.previousElementSibling?.hasAttribute('data-sort-ph')).toBe(true);
    await act(async () => { window.dispatchEvent(pointer('pointerup', 115)); });
    expect(first()).toBe('Archived');
    expect(host.querySelectorAll('.goals-ov > section.ov-shut')).toHaveLength(11);
    expect(state.goalsOverviewSectionOrder).toEqual(['arch', 'nextMoves', 'today', 'overdue', 'tomorrow', 'week', 'vision', 'goals', 'todo', 'asap', 'all']);
    await act(async () => root.unmount());
    root = createRoot(host);
    await act(async () => root.render(h(GoalsOverview, { open() {} })));
    expect(first()).toBe('Archived');
    await click('Expand all');
    expect(handles()).toHaveLength(0);
    expect(first()).toBe('Archived');
    expect(host.querySelector('section[aria-label="Today"]')?.textContent).toContain('Send proposal');
    await click('Collapse all');
    await act(async () => { handles()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true })); });
    expect((state.goalsOverviewSectionOrder as string[])[1]).toBe('arch');
    // The mock store saves synchronously without notifying React subscribers.
    await act(async () => root.render(h(GoalsOverview, { open() {} })));
    expect(first()).toBe('Next 3 Moves');
    await click('Reset section order');
    expect(state.goalsOverviewSectionOrder).toEqual([]);
    expect(patch).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
    delete state.goalsOverviewSectionOrder;
    document.elementFromPoint = original;
    host.remove();
    localStorage.clear();
  }
});

it('wraps move and star buttons for budget items in All like todo and goal rows', async () => {
  const { GoalsOverview } = await import('@/components/pages/goals');
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as any;
  localStorage.clear();
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const getNameRow = () => {
    const all = host.querySelector('section[aria-label="All"]')!;
    const budgetRow = [...all.querySelectorAll('li.ov-row')].find(row => row.textContent?.includes('Buy Paper'))!;
    return budgetRow.querySelector('.ov-item-line > .ov-namecell > .ov-name-row')!;
  };
  try {
    await act(async () => root.render(h(GoalsOverview, { open() {} })));
    const nameRow = getNameRow();
    expect(nameRow).toBeTruthy();
    expect([...nameRow.children].map(child => child.tagName)).toEqual(['SPAN', 'BUTTON', 'BUTTON']);
    expect(nameRow.children[0].className).toContain('ov-move-grip');
    expect(nameRow.children[1].className).toContain('ov-star');
    expect(nameRow.children[2].className).toContain('ov-t');

    await act(async () => (nameRow.children[1] as HTMLButtonElement).click());
    expect(state.todayStar).toEqual(expect.objectContaining({ key: 'b:1' }));
    expect(state.goalsNextMovelife1).toEqual({ text: 'Paper', status: 'Not started', done: false });

    await act(async () => root.render(h(GoalsOverview, { open() {}, key: 'starred' } as any)));
    await act(async () => (getNameRow().children[1] as HTMLButtonElement).click());
    expect(state.todayStar).toBeNull();
    expect(state.goalsNextMovelife1).toEqual({ text: '', status: 'Not started', done: false });
  } finally {
    await act(async () => root.unmount());
    delete state.todayStar;
    for (const n of [1, 2, 3]) {
      delete state[`goalsNextMove${n}`];
      delete state[`goalsNextMovelife${n}`];
    }
    host.remove();
    localStorage.clear();
  }
});

it('shows marked stars and status pickers on all Next Moves points even when only the last item holds todayStar', async () => {
  const { GoalsOverview } = await import('@/components/pages/goals');
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as any;
  localStorage.clear();
  state.goalsNextMovelife1 = { text: 'Launch the portfolio', status: 'Not started', done: false };
  state.goalsNextMovelife2 = { text: 'Send proposal', status: 'Not started', done: false };
  state.goalsNextMovelife3 = { text: 'Paper', status: 'In progress', done: false };
  state.todayStar = { date: today(), key: 'b:1' };
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(GoalsOverview, { open() {} })));
    const movesSection = host.querySelector('section[aria-label^="Next "][aria-label$=" Moves"]')!;
    const stars = [...movesSection.querySelectorAll<HTMLButtonElement>('.ov-move-star')];
    expect(stars).toHaveLength(3);
    expect(stars.map(button => button.textContent)).toEqual(['⭐', '⭐', '⭐']);
    expect(stars.every(button => button.classList.contains('on') && button.getAttribute('aria-pressed') === 'true')).toBe(true);
    expect(movesSection.querySelectorAll('select[aria-label^="Status for move "]')).toHaveLength(3);

    await act(async () => stars[0].click());
    expect(state.goalsNextMovelife1).toEqual({ text: '', status: 'Not started', done: false });
    expect((state.goalsNextMovelife2 as any).text).toBe('Send proposal');
    expect((state.goalsNextMovelife3 as any).text).toBe('Paper');
    await act(async () => root.render(h(GoalsOverview, { open() {}, key: 'unstarred-first' } as any)));
    const remainingStars = [...host.querySelectorAll<HTMLButtonElement>('section[aria-label^="Next "][aria-label$=" Moves"] .ov-move-star')];
    expect(remainingStars.map(button => button.textContent)).toEqual(['⭐', '⭐']);
  } finally {
    await act(async () => root.unmount());
    delete state.todayStar;
    for (const n of [1, 2, 3]) {
      delete state[`goalsNextMove${n}`];
      delete state[`goalsNextMovelife${n}`];
    }
    host.remove();
    localStorage.clear();
  }
});
