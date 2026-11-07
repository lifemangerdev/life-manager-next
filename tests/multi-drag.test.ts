// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  todo: [
    { id: 1, text: 'Alpha', cat: 'Health', horizon: '1 week', ord: 0, status: 'Not started' },
    { id: 2, text: 'Bravo', cat: 'Health', horizon: '1 year', ord: 0, status: 'Not started' },
    { id: 3, text: 'Charlie', cat: 'Health', horizon: '1 year', ord: 1, status: 'Not started' },
  ],
};
const patch = vi.fn((k: string, id: any, ch: any) => { const r = (rows[k] || []).find((x) => x.id === id); if (r) Object.assign(r, ch); });
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'life' }));

const ptr = (type: string, target: EventTarget, x: number, y: number) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { clientX: x, clientY: y, button: 0, pointerType: 'mouse' }); target.dispatchEvent(e); };

it('picking two tasks and dragging one moves both, in order, to where it lands', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Todo } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Todo)); });
  const click = async (re: RegExp, sel = 'button') => { await act(async () => { ([...el.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
  await click(/By time horizon/, '[aria-label="Todo view"] button');
  await click(/Gallery/, '[aria-label="View"] button');
  const card = (t: string) => [...el.querySelectorAll('.tcat')].find((c) => c.querySelector('.tcat-h b')?.textContent === t)!;
  const task = (t: string) => [...el.querySelectorAll('.tcat-list > li')].find((li) => (li.textContent || '').includes(t)) as HTMLElement;
  await act(async () => { (el.querySelector('[aria-label="Pick Bravo"]') as HTMLElement).click(); });
  await act(async () => { (el.querySelector('[aria-label="Pick Charlie"]') as HTMLElement).click(); });
  expect(el.querySelector('.sort-bar')?.textContent).toContain('2 picked');
  expect(task('Bravo').dataset.picked).toBe('1');
  (document as any).elementFromPoint = () => task('Alpha');
  await act(async () => { ptr('pointerdown', task('Bravo'), 0, 0); });
  await act(async () => { ptr('pointermove', window, 20, -1); ptr('pointermove', window, 30, -1); });
  expect(document.querySelector('.sort-ghost .sort-many')?.textContent).toBe('+1');
  await act(async () => { ptr('pointerup', window, 30, -1); });
  expect(rows.todo.filter((r) => r.horizon === '1 week').sort((a, b) => a.ord - b.ord).map((r) => r.text)).toEqual(['Bravo', 'Charlie', 'Alpha']);
  expect(el.querySelector('.sort-bar')).toBeNull();
  void card;
});

it('Ctrl / ⌘-click picks a card too, and several budget items move to a category together', async () => {
  // (the click that ends a drag is ignored for a moment; the last test's drag has just ended)
  await new Promise((r) => setTimeout(r, 100));
  const { GroupedCards } = await import('@/components/Crud');
  const moved: any[] = [];
  const items = [{ id: 7, name: 'Milk', cat: 'Food' }, { id: 8, name: 'Bread', cat: 'Food' }, { id: 9, name: 'Netflix', cat: 'Fun' }];
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(GroupedCards as any, { k: 'bud', rows: items, none: 'None', groupOf: (r: any) => r.cat, onOpen() {}, img: () => null, onMove: (r: any, g: string) => moved.push([r.name, g]) })); });
  const item = (t: string) => [...el.querySelectorAll('.role-p')].find((x) => (x.textContent || '').includes(t)) as HTMLElement;
  await act(async () => { item('Milk').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true })); });
  await act(async () => { item('Bread').dispatchEvent(new MouseEvent('click', { bubbles: true, metaKey: true })); });
  expect(el.querySelector('.sort-bar')?.textContent).toContain('2 picked');
  const fun = [...el.querySelectorAll('.role-c')].find((c) => (c.querySelector('h4')?.textContent || '').includes('Fun'))!;
  (document as any).elementFromPoint = () => fun.querySelector('h4');
  await act(async () => { ptr('pointerdown', item('Milk'), 0, 0); });
  await act(async () => { ptr('pointermove', window, 20, 20); ptr('pointermove', window, 30, 30); ptr('pointerup', window, 30, 30); });
  // in the order they're shown (a card's items are A–Z)
  expect(moved).toEqual([['Bread', 'Fun'], ['Milk', 'Fun']]);
});

it('within one card: dropped in a gap between cards it lands there (not at the end), and the card keeps that order', async () => {
  await new Promise((r) => setTimeout(r, 100));
  const { GroupedCards } = await import('@/components/Crud');
  const order: any[] = [];
  const items = [{ id: 7, name: 'Bread', cat: 'Food' }, { id: 8, name: 'Milk', cat: 'Food' }, { id: 9, name: 'Rice', cat: 'Food' }];
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(GroupedCards as any, { k: 'bud', rows: items, none: 'None', groupOf: (r: any) => r.cat, onOpen() {}, img: () => null, onMove() {}, onReorder: (rs: any[]) => order.push(rs.map((r) => r.name)) })); });
  const item = (t: string) => [...el.querySelectorAll('.role-p')].find((x) => (x.textContent || '').includes(t)) as HTMLElement;
  const food = el.querySelector('.role-c')!;
  // over the card's heading / a gap, above every item (jsdom puts them all at y 0): before the first one
  (document as any).elementFromPoint = () => food.querySelector('h4');
  await act(async () => { ptr('pointerdown', item('Rice'), 0, 0); });
  await act(async () => { ptr('pointermove', window, 20, -1); ptr('pointermove', window, 30, -1); });
  expect(food.querySelector('.goal-drop-ph')?.nextElementSibling?.textContent).toContain('Bread');
  await act(async () => { ptr('pointerup', window, 30, -1); });
  expect(order.pop()).toEqual(['Rice', 'Bread', 'Milk']);
});

it('By status is always one row of three: Not started, In progress, Completed (Todo and Goals), and a dropped task takes the status', async () => {
  await new Promise((r) => setTimeout(r, 100));
  const { readFileSync } = await import('node:fs');
  expect(readFileSync('app/globals.css', 'utf8')).toContain('.st-grid3,.goal-group-grid.st-grid3{grid-template-columns:repeat(3,minmax(0,1fr))!important}');
  const { Todo } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Todo)); });
  await act(async () => { ([...el.querySelectorAll('[aria-label="Todo view"] button')].find((b) => /By status/.test(b.textContent || '')) as HTMLElement).click(); });
  await act(async () => { ([...el.querySelectorAll('[aria-label="View"] button')].find((b) => /Gallery/.test(b.textContent || '')) as HTMLElement).click(); });
  const grid = el.querySelector('.st-grid3')!;
  expect([...grid.querySelectorAll('.tcat-h b')].map((b) => b.textContent)).toEqual(['○ Not started', '🔄 In progress', '✅ Completed']);
  const task = [...grid.querySelectorAll('.tcat-list > li')].find((li) => (li.textContent || '').includes('Alpha')) as HTMLElement;
  (document as any).elementFromPoint = () => [...grid.querySelectorAll('.tcat')][1].querySelector('.tcat-h');
  patch.mockClear();
  await act(async () => { ptr('pointerdown', task, 0, 0); });
  await act(async () => { ptr('pointermove', window, 20, 20); ptr('pointermove', window, 30, 30); ptr('pointerup', window, 30, 30); });
  expect(patch).toHaveBeenCalledWith('todo', 1, expect.objectContaining({ status: 'In progress', done: false }));
});

it('Goals and Todo have no Kanban view (By status does that)', async () => {
  const { readFileSync } = await import('node:fs');
  for (const f of ['components/pages/goals.tsx', 'components/pages/planner.tsx']) expect(readFileSync(f, 'utf8')).not.toMatch(/KanbanView|label: 'Kanban'|=== 'kanban'/);
});
