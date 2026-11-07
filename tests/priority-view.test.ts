// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  todo: [
    { id: 1, text: 'Pay rent', important: true, urgent: true, status: 'Not started' },
    { id: 2, text: 'Plan trip', important: true, status: 'Not started' },
    { id: 3, text: 'Reply to forward', urgent: true, status: 'Not started' },
    { id: 4, text: 'Scroll reels', status: 'Not started' },
  ],
  goal: [
    { id: 1, title: 'Fix health', share: 'Personal', important: true, urgent: true, status: 'Not started' },
    { id: 2, title: 'Write a book', share: 'Personal', important: true, status: 'Not started' },
  ],
};
const patch = vi.fn((k: string, id: any, ch: any) => { Object.assign(rows[k].find((x) => x.id === id), ch); });
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const ptr = (type: string, target: EventTarget, x: number, y: number) => {
  const e = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(e, { clientX: x, clientY: y, button: 0, pointerType: 'mouse' });
  target.dispatchEvent(e);
};
const mount = async (C: any) => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(C)); });
  const click = async (re: RegExp, sel = 'button') => { await act(async () => { ([...el.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
  return { el, click };
};

it('Todo › By priority: the Eisenhower matrix, and dragging a task into a box sets its Important / Urgent', async () => {
  const { Todo } = await import('@/components/pages/planner');
  const { el, click } = await mount(Todo);
  await click(/By priority/, '[aria-label="Todo view"] button');
  await click(/Gallery/, '[aria-label="View"] button');
  const box = (t: string) => [...el.querySelectorAll('.tcat')].find((c) => (c.querySelector('.tcat-h b')?.textContent || '').includes(t))!;
  expect(box('Do first').textContent).toContain('Pay rent');
  expect(box('Schedule').textContent).toContain('Plan trip');
  expect(box('Delegate').textContent).toContain('Reply to forward');
  expect(box('Eliminate').textContent).toContain('Scroll reels');
  const task = [...el.querySelectorAll('.tcat-list > li')].find((li) => (li.textContent || '').includes('Scroll reels'))!;
  (document as any).elementFromPoint = () => box('Do first').querySelector('.tcat-h');
  await act(async () => { ptr('pointerdown', task, 0, 0); });
  await act(async () => { ptr('pointermove', window, 20, 20); });
  await act(async () => { ptr('pointermove', window, 30, 30); });
  await act(async () => { ptr('pointerup', window, 30, 30); });
  expect(rows.todo[3]).toMatchObject({ important: true, urgent: true });
});

it('Goals › By priority: goals in the four boxes', async () => {
  await new Promise((r) => setTimeout(r, 100));
  localStorage.setItem('lifemgr-goal-level', 'goals');
  const { Goals } = await import('@/components/pages/goals');
  const { el, click } = await mount(Goals);
  await click(/By priority/, '[aria-label="Goals view"] button');
  const group = (t: string) => [...el.querySelectorAll('.goal-group')].find((g) => (g.querySelector('h3')?.textContent || '').includes(t))!;
  expect(group('Do first').textContent).toContain('Fix health');
  expect(group('Schedule').textContent).toContain('Write a book');
  expect(group('Eliminate').textContent).not.toContain('Fix health');
});
