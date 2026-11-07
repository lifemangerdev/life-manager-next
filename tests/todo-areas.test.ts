// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  pcat: [{ id: 1, name: 'Health', icon: '💪' }, { id: 2, name: 'Family', icon: '👪' }, { id: 3, name: 'Work', icon: '💼' }, { id: 4, name: 'Spirituality', icon: '🕉️' }],
  todo: [
    { id: 1, text: 'Run', cat: 'Health', status: 'Not started' },
    { id: 2, text: 'Stretch', cat: 'Family', parent: 1, status: 'Not started' },
    { id: 3, text: 'Call mum', cat: 'Family', status: 'Not started' },
    { id: 4, text: 'Loose', status: 'Not started' },
    { id: 5, text: 'Invoice', cat: 'Work', status: 'Not started' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Personal has no life-area tabs (By area groups by area): its personal tasks, sub-tasks staying with their main task', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Todo } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Todo)); });
  const click = async (re: RegExp, sel = 'button') => { await act(async () => { ([...el.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
  await click(/Personal/);
  expect(el.querySelector('[aria-label="Life area"]')).toBeNull();
  expect(el.textContent).not.toMatch(/No life area/);
  const text = el.textContent || '';
  for (const t of ['Run', 'Stretch', 'Call mum', 'Loose']) expect(text).toContain(t);
  expect(text).not.toContain('Invoice');
  // 🧩 By area still groups them
  await click(/By area/, '[aria-label="Todo view"] button');
  expect([...el.querySelectorAll('.tcat-h b')].map((b) => b.textContent).join('|')).toMatch(/Health/);
});
