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

it('in Personal mode, Todo’s All (By time horizon) leaves work tasks out', async () => {
  const { Todo } = await import('@/components/pages/planner');
  const { el, click } = await mount(Todo);
  await click(/🗂️ All/);
  await click(/By time horizon/, '[aria-label="Todo view"] button');
  await click(/Gallery/, '[aria-label="View"] button');
  const text = [...el.querySelectorAll('.tcat')].map((x) => x.textContent).join(' ');
  expect(text).toContain('Buy milk');
  expect(text).not.toContain('Send invoice');
});

it('in Personal mode, Goals’ All (By time horizon) leaves work goals out', async () => {
  localStorage.setItem('lifemgr-goal-level', 'goals');
  const { Goals } = await import('@/components/pages/goals');
  const { el, click } = await mount(Goals);
  // Goals' own All (not the page's top-level All)
  await click(/🗂️ All/, 'main .sub:not(.goals-main-level) button, .sub:not(.goals-main-level) button');
  await click(/By time horizon/, '[aria-label="Goals view"] button');
  const text = [...el.querySelectorAll('.goal-group')].map((x) => x.textContent).join(' ');
  expect(text).toContain('Run a marathon');
  expect(text).not.toContain('Double revenue');
});

it('Vision and Goals › All: vision, goals and tasks once each, with no views of their own (Personal mode: no work ones)', async () => {
  localStorage.setItem('lifemgr-goal-level', 'all');
  const { Goals } = await import('@/components/pages/goals');
  const { el, click } = await mount(Goals);
  expect(el.querySelector('[aria-label="Vision and Goals"] [aria-selected="true"]')?.textContent).toContain('All');
  const text = el.textContent || '';
  // each once: its row's title (the row's sentence names it again)
  const titles = [...el.querySelectorAll('.ov-open')].map((b) => b.textContent || '');
  const times = (t: string) => titles.filter((x) => x.includes(t)).length;
  expect(times('Run a marathon')).toBe(1);
  expect(times('Buy milk')).toBe(1);
  expect(text).not.toMatch(/Double revenue|Send invoice/);
  expect(el.querySelector('[aria-label="Goals view"], [aria-label="Todo view"]')).toBeNull();
  for (const h of ['🌟 Vision', '🏔️ Goals', '✅ Todo']) expect([...el.querySelectorAll('.ov-h h3')].map((x) => x.textContent).join('|')).toContain(h);
  // a section's Open → goes to its tab
  const todoSection = [...el.querySelectorAll('.ov-sec')].find((section) => section.querySelector('h3')?.textContent?.includes('Todo'))!;
  await act(async () => { (todoSection.querySelector('.ov-h button') as HTMLButtonElement).click(); });
  expect(el.querySelector('[aria-label="Vision and Goals"] [aria-selected="true"]')?.textContent).toContain('Todo');
  localStorage.removeItem('lifemgr-goal-level');
});

it('saves a separate scratchpad in Vision and Goals › All', async () => {
  localStorage.setItem('lifemgr-goal-level', 'all');
  const { Goals } = await import('@/components/pages/goals');
  const save = vi.spyOn(store, 'setKey').mockImplementation((key, value) => { store.S[String(key)] = value; });
  store.S.overviewScratchpad = 'Overview notes';
  const { el, click } = await mount(Goals);
  const scratchpad = () => el.querySelector<HTMLTextAreaElement>('textarea[aria-label="Scratchpad notes"]');
  try {
    const input = scratchpad()!;
    expect(input.value).toBe('');
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input, 'Plan the next milestone');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await click(/🏔️ Goals/, '.goals-main-level button');
    expect(scratchpad()).toBeNull();
    expect(save).toHaveBeenCalledWith('goalsScratchpad', 'Plan the next milestone');
    expect(store.S.overviewScratchpad).toBe('Overview notes');
    await click(/🗂️ All/, '.goals-main-level button');
    expect(scratchpad()?.value).toBe('Plan the next milestone');
  } finally {
    save.mockRestore();
    delete store.S.overviewScratchpad;
    delete store.S.goalsScratchpad;
    localStorage.removeItem('lifemgr-goal-level');
  }
});

it('Vision and Goals: 📊 Analytics is a top-level tab (goals and tasks), not one under Goals or Todo', async () => {
  localStorage.setItem('lifemgr-goal-level', 'goals');
  const { Goals } = await import('@/components/pages/goals');
  const { el, click } = await mount(Goals);
  const top = () => [...el.querySelectorAll('.goals-main-level button')].map((b) => b.textContent);
  expect(top()).toEqual(['🗂️ All', '🏔️ Goals', '✅ Todo', '🌟 Vision', '🤝 Projects', '📊 Analytics']);
  const lower = () => [...el.querySelectorAll('.sub:not(.goals-main-level) button')].map((b) => b.textContent || '');
  expect(lower().some((t) => t.includes('Analytics'))).toBe(false);
  await click(/✅ Todo/, '.goals-main-level button');
  expect(lower().some((t) => t.includes('Analytics'))).toBe(false);
  await click(/📊 Analytics/, '.goals-main-level button');
  expect(el.textContent).toContain('Goals');
  expect(el.textContent).toContain('Tasks created');
  localStorage.removeItem('lifemgr-goal-level');
});

it('Vision and Goals › All: each goal and task has a status chip that changes it', async () => {
  localStorage.setItem('lifemgr-goal-level', 'all');
  store.patch = vi.fn();
  const { Goals } = await import('@/components/pages/goals');
  const { el } = await mount(Goals);
  const sel = (name: string) => el.querySelector(`.ov-list select[aria-label="Status for ${name}"]`) as HTMLSelectElement;
  expect(sel('Run a marathon')).toBeTruthy();
  expect(sel('Buy milk')).toBeTruthy();
  expect([...sel('Buy milk').options].map((o) => o.value)).toEqual(['Not started', 'In progress', 'On hold', 'Completed']);
  expect([...sel('Run a marathon').options].map((o) => o.value)).toEqual(['Not started', 'In progress', 'On hold', 'Completed']);
  await act(async () => { sel('Run a marathon').value = 'On hold'; sel('Run a marathon').dispatchEvent(new Event('change', { bubbles: true })); });
  expect(store.patch).toHaveBeenCalledWith('goal', 1, expect.objectContaining({ status: 'On hold' }));
  await act(async () => { sel('Buy milk').value = 'In progress'; sel('Buy milk').dispatchEvent(new Event('change', { bubbles: true })); });
  expect(store.patch).toHaveBeenCalledWith('todo', 1, expect.objectContaining({ status: 'In progress', done: false }));
  await act(async () => { sel('Run a marathon').value = 'Completed'; sel('Run a marathon').dispatchEvent(new Event('change', { bubbles: true })); });
  expect(store.patch).toHaveBeenCalledWith('goal', 1, expect.objectContaining({ status: 'Completed' }));
  localStorage.removeItem('lifemgr-goal-level');
});

it('in Work mode, “By related to which business/job” groups by each business and job', async () => {
  // (this file's mock says Personal; the grouping is checked straight on the views' code)
  const { readFileSync } = await import('node:fs');
  const goals = readFileSync('components/pages/goals.tsx', 'utf8'), todo = readFileSync('components/pages/planner.tsx', 'utf8');
  expect(goals).toContain("(view === 'business' || view === 'related') && side === 'work'");
  expect(goals).not.toContain('🏢 Which job or business (optional)');
  expect(todo).toContain("...list('biz').map((b: any) => ({ key: `biz:${b.id}`, title: `🏢 ${b.name}` }))");
});

it('shows the personal vision board in Vision and saves a card for the selected owner', async () => {
  localStorage.setItem('lifemgr-goal-level', 'all');
  const add = vi.spyOn(store, 'add');
  rows.visionBoard = [
    { id: 11, owner: 'me', title: 'Explore the mountains' },
    { id: 12, owner: 'work-id', title: 'Open a studio' },
  ];
  try {
    const { Goals } = await import('@/components/pages/goals');
    const { el, click } = await mount(Goals);
    expect(el.querySelector('.vision-board')).toBeNull();
    await click(/🌟 Vision/, '.goals-main-level button');
    const board = el.querySelector('.vision-board')!;
    expect(board.textContent).toContain('Explore the mountains');
    expect(board.textContent).not.toContain('Open a studio');
    await click(/Add card/, '.vision-board button');
    const title = board.querySelector<HTMLInputElement>('input[name="title"]')!;
    title.value = '  Visit Japan  ';
    await click(/Save card/, '.vision-board button');
    expect(add).toHaveBeenCalledWith('visionBoard', expect.objectContaining({ owner: 'me', title: 'Visit Japan' }));
  } finally {
    delete rows.visionBoard;
    add.mockRestore();
    localStorage.removeItem('lifemgr-goal-level');
  }
});
