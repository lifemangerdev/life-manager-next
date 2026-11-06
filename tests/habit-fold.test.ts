// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { hab: [
  { id: 1, name: 'Morning routine', rec: 'Daily', log: {} },
  { id: 2, name: 'Brush teeth', rec: 'Daily', parent: 1, log: {} },
  { id: 3, name: 'Drink water', rec: 'Daily', parent: 1, log: {} },
  { id: 4, name: 'Read', rec: 'Daily', log: {} },
] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a habit’s sub-habits fold away in the tracker, one or all at once', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Habits } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Habits)); });
  // in the tracker (the top-habits picker lists every habit, whatever is folded)
  const shows = (name: string) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if ((n.textContent || '').includes(name) && !n.parentElement?.closest('select')) return true;
    return false;
  };
  const btn = (pred: (b: HTMLButtonElement) => boolean) => [...el.querySelectorAll('button')].find(pred) as HTMLButtonElement;
  expect(shows('Brush teeth')).toBe(true);
  // ▾ on the main habit folds its sub-habits
  await act(async () => { btn((b) => b.classList.contains('hab-fold')).click(); });
  expect(shows('Brush teeth')).toBe(false);
  expect(shows('Drink water')).toBe(false);
  expect(shows('Read')).toBe(true);
  // ⊞ Expand all brings them back
  await act(async () => { btn((b) => /Expand all/.test(b.textContent || '')).click(); });
  expect(shows('Brush teeth')).toBe(true);
  await act(async () => { btn((b) => /Collapse all/.test(b.textContent || '')).click(); });
  expect(shows('Drink water')).toBe(false);
});
