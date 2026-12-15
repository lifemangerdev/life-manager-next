// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { todo: [{ id: 1, text: 'Launch website', status: 'In progress' }, { id: 2, text: 'Write copy', parent: '1', status: 'Not started' }, { id: 3, text: 'Buy domain', parent: '1', done: true }] };
const ops: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch: (k: string, id: any, ch: any) => ops.push([k, id, ch]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🔖 a task’s ↳ sub-tasks: change each one’s status right in its form', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  let api: any;
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud, { k: 'todo', editable: true, parentField: 'parent', childLabel: 'sub-task', controller: (a: any) => { api = a; } })); });
  await act(async () => { api.edit(data.todo[0]); });
  const sel = document.querySelector('select[aria-label="Status of Write copy"]') as HTMLSelectElement;
  expect([...sel.options].map((o) => o.value)).toEqual(['Not started', 'In progress', 'On hold', 'Completed']);
  expect((document.querySelector('select[aria-label="Status of Buy domain"]') as HTMLSelectElement).value).toBe('Completed');
  await act(async () => { sel.value = 'In progress'; sel.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(ops.at(-1)).toEqual(['todo', 2, expect.objectContaining({ status: 'In progress', done: false })]);
});
