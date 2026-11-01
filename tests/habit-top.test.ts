// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let scope = 'work';
const hab = (id: number, name: string, cat: string) => ({ id, name, cat, rec: 'Daily', log: {} });
const rows: Record<string, any[]> = { pcat: [{ id: 1, name: 'Work' }, { id: 2, name: 'Health' }], hab: [hab(1, 'Morning run', 'Health'), hab(2, 'Read', 'Health'), hab(3, 'Inbox zero', 'Work'), hab(4, 'Sales calls', 'Work')] };
const setKey = vi.fn();
const store: any = { S: { prof: {}, me: {}, habTop: ['1', '3', '2'] }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));

const show = async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Habits } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Habits)); });
  return el.querySelector('.htop') as HTMLElement;
};

it('Work shows only work top habits, and picking one keeps the personal picks', async () => {
  const box = await show();
  expect(box.textContent).toContain('Inbox zero');
  expect(box.textContent).not.toContain('Morning run');
  expect(box.querySelector('option[value="1"]')).toBeNull();
  const pick = box.querySelector('select') as HTMLSelectElement;
  const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!;
  await act(async () => { set.call(pick, '4'); pick.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(setKey).toHaveBeenCalledWith('habTop', ['1', '3', '2', '4']);
});

it('Personal shows only personal ones', async () => {
  scope = 'life';
  const box = await show();
  expect(box.textContent).toContain('Morning run');
  expect(box.textContent).toContain('Read');
  expect(box.querySelector('.htop-h')!.textContent).not.toContain('Inbox zero');
});
