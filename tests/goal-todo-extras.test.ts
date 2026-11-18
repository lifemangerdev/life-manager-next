// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C, delegIds, delegName, workEndTime } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  schi: [{ id: 1, title: 'Wake up', from: '06:00', to: '06:30' }, { id: 2, title: 'Office work', from: '10:00', to: '18:30' }],
  con: [{ id: 9, name: 'Ravi' }, { id: 10, name: 'Asha' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
const L = (k: string) => data[k] || [];

it('🤝 Delegate to takes several people; older single ones still read', () => {
  expect(C.todo.f.find((f) => f.n === 'deleg')).toMatchObject({ many: true });
  expect(C.goal.f.find((f) => f.n === 'deleg')).toMatchObject({ many: true });
  expect(delegName(L, ['9', '10'])).toBe('Ravi, Asha');
  expect(delegName(L, '9')).toBe('Ravi');
  expect(delegIds('9')).toEqual(['9']); expect(delegIds(undefined)).toEqual([]);
});

it('⏰ a new goal / to-do starts with its deadline time and end time at the end of work (from the schedule)', () => {
  expect(workEndTime(L)).toBe('18:30');
  expect(C.goal.addDefs!(L)).toEqual({ byT: '18:30', to: '18:30' });
  expect(C.todo.addDefs!(L)).toEqual({ dueT: '18:30', to: '18:30' });
  expect(workEndTime(() => [])).toBe('');
});

it('↳ a goal whose Type is Todo has no Sub-goals box', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'goal', empty: '', editable: true, parentField: 'parent', childLabel: 'sub-goal' })); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /＋/.test(b.textContent || '')) as HTMLElement).click(); });
  const form = [...document.querySelectorAll('form')].pop() as HTMLFormElement;
  expect((form.querySelector('[name="byT"]') as HTMLInputElement)?.value).toBe('18:30');
  const subs = () => form.querySelector('[data-subs]') as HTMLElement;
  expect(subs()).toBeTruthy();
  const kind = form.querySelector('select[name="kind"]') as HTMLSelectElement;
  await act(async () => { kind.value = 'Todo'; kind.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(subs().hidden).toBe(true);
  await act(async () => { kind.value = 'Goal'; kind.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(subs().hidden).toBe(false);
});
