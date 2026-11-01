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

it('Personal splits by life area on the same page, sub-tasks staying with their main task', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Todo } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Todo)); });
  const click = async (re: RegExp, sel = 'button') => { await act(async () => { ([...el.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
  await click(/Personal/);
  await click(/Tasks/);
  const tabs = () => [...el.querySelectorAll('[aria-label="Life area"] button')].map((b) => b.textContent);
  expect(tabs().join('|')).toMatch(/All \(4\).*Health.*\(2\).*Family.*\(1\).*No life area \(1\)/);
  expect(tabs().join('|')).not.toMatch(/Work|Spirituality/);
  await click(/Health/, '[aria-label="Life area"] button');
  const text = el.textContent || '';
  expect(text).toContain('Run');
  expect(text).toContain('Stretch');
  expect(text).not.toContain('Call mum');
  expect(text).not.toContain('Invoice');
});
