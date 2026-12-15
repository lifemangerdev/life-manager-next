// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { goalToTodo, todoToGoal } from '@/lib/convertTask';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { todo: [{ id: 5, text: 'Clear Paisabazaar debt', due: '2026-12-31', cat: 'Finance', share: 'Personal', status: 'In progress', important: true, tags: ['debt'], notes: 'Call them' }], goal: [] };
const ops: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => ops.push(['add', k, r]), del: (k: string, id: any) => ops.push(['del', k, id]), patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('✅ ⇄ 🏔️ a todo becomes a goal (and back), keeping what both have', () => {
  const g = todoToGoal(data.todo[0], 1);
  expect(g).toMatchObject({ id: 1, kind: 'Goal', title: 'Clear Paisabazaar debt', by: '2026-12-31', area: 'Finance', share: 'Personal', status: 'In progress', important: true, notes: 'Call them', tags: ['debt'] });
  expect(todoToGoal({ text: 'Pitch', work: 'biz:7' }).biz).toEqual(['7']);
  expect(todoToGoal({ text: 'Report', work: '3' }).biz).toEqual(['wk:3']);
  const t = goalToTodo({ title: 'Launch app', by: '2027-01-15', area: 'Work', biz: ['wk:3'], status: 'Completed' }, 2);
  expect(t).toMatchObject({ id: 2, text: 'Launch app', due: '2027-01-15', cat: 'Work', work: '3', status: 'Completed', done: true });
  expect(goalToTodo({ title: 'X', biz: ['7'] }).work).toBe('biz:7');
});

it('✏️ the todo’s edit form has “Make it a goal”: it moves to Goals', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (window as any).confirm = () => true;
  const { Crud } = await import('@/components/Crud');
  let api: any;
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud, { k: 'todo', editable: true, controller: (a: any) => { api = a; } })); });
  await act(async () => { api.edit(data.todo[0]); });
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent === '🏔️ Make it a goal') as HTMLButtonElement;
  expect(btn).toBeTruthy();
  await act(async () => { btn.click(); });
  expect(ops[0]).toEqual(['add', 'goal', expect.objectContaining({ title: 'Clear Paisabazaar debt', kind: 'Goal' })]);
  expect(ops[1]).toEqual(['del', 'todo', 5]);
});
