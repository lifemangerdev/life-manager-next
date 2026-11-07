// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  goal: [
    { id: 1, title: 'Alpha', share: 'Personal', horizon: '1 year', ord: 0, status: 'Not started' },
    { id: 2, title: 'Bravo', share: 'Personal', horizon: '1 year', ord: 1, status: 'Not started' },
    { id: 3, title: 'Charlie', share: 'Personal', horizon: '1 year', ord: 2, status: 'Not started' },
  ],
};
const patch = vi.fn((k: string, id: any, ch: any) => { const r = rows[k].find((x) => x.id === id); Object.assign(r, ch); });
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const drag = (type: string, el: Element, clientY = 0) => {
  const e = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(e, 'dataTransfer', { value: { setData() {}, getData: () => '', effectAllowed: '' } });
  Object.defineProperty(e, 'clientY', { value: clientY });
  el.dispatchEvent(e);
};

it('a goal dragged above another shows a placeholder there, and lands there', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-goal-view', 'horizon');
  const { Goals } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Goals)); });
  const click = async (re: RegExp, sel = 'button') => { await act(async () => { ([...el.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
  await click(/By time horizon/, '[aria-label="Goals view"] button');
  await click(/Gallery/, '[aria-label="View"] button');
  const cardOf = (t: string) => [...el.querySelectorAll('.goal-group-card')].find((c) => (c.textContent || '').includes(t))!;
  expect(cardOf('Charlie')).toBeTruthy();
  await act(async () => { drag('dragstart', cardOf('Charlie')); });
  // over Alpha's top half: the placeholder goes above Alpha
  await act(async () => { drag('dragover', cardOf('Alpha'), -1); });
  const ph = el.querySelector('.goal-drop-ph')!;
  expect(ph).toBeTruthy();
  expect(ph.nextElementSibling?.textContent).toContain('Alpha');
  await act(async () => { drag('drop', cardOf('Alpha'), -1); });
  expect(el.querySelector('.goal-drop-ph')).toBeNull();
  const order = rows.goal.slice().sort((a, b) => a.ord - b.ord).map((g) => g.title);
  expect(order).toEqual(['Charlie', 'Alpha', 'Bravo']);
});
