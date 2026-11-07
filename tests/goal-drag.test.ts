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

// a pointer drag: press on `from`, move over `over` (its top half when y < 0), let go
const ptr = (type: string, target: EventTarget, x: number, y: number, pointerType = 'mouse') => {
  const e = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(e, { clientX: x, clientY: y, button: 0, pointerType });
  target.dispatchEvent(e);
};
const pointerDrag = async (act: any, from: Element, over: () => Element, y: number, pointerType = 'mouse') => {
  (document as any).elementFromPoint = () => over();
  await act(async () => { ptr('pointerdown', from, 0, 0, pointerType); });
  if (pointerType !== 'mouse') await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
  await act(async () => { ptr('pointermove', window, 20, y, pointerType); });
  await act(async () => { ptr('pointermove', window, 30, y, pointerType); });
};
const pointerUp = async (act: any) => { await act(async () => { ptr('pointerup', window, 30, 0); }); };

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
  // over Alpha's top half: the placeholder goes above Alpha
  await pointerDrag(act, cardOf('Charlie'), () => cardOf('Alpha'), -1);
  const ph = el.querySelector('.goal-drop-ph')!;
  expect(ph).toBeTruthy();
  expect(ph.nextElementSibling?.textContent).toContain('Alpha');
  expect(document.querySelector('.sort-ghost')).toBeTruthy();
  await pointerUp(act);
  expect(document.querySelector('.sort-ghost')).toBeNull();
  expect(el.querySelector('.goal-drop-ph')).toBeNull();
  const order = rows.goal.slice().sort((a, b) => a.ord - b.ord).map((g) => g.title);
  expect(order).toEqual(['Charlie', 'Alpha', 'Bravo']);
});

it('By area: a goal with a photo drops into another (empty) area, and its photo doesn’t start the browser’s own drag', async () => {
  rows.goal.push({ id: 9, title: 'Learn guitar', share: 'Personal', area: 'Health', photo: { id: 'p9', url: 'https://example.com/g.jpg', name: 'g.jpg' }, status: 'Not started' });
  rows.pcat = [{ id: 1, name: 'Health', icon: '💪' }, { id: 2, name: 'Hobbies', icon: '🎸' }];
  localStorage.removeItem('lifemgr-goal-level');
  // (the click that ends a drag is swallowed for a moment; the last test's drag has just ended)
  await new Promise((r) => setTimeout(r, 100));
  const { Goals } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Goals)); });
  const click = async (re: RegExp, sel = 'button') => { await act(async () => { ([...el.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
  await click(/By area/, '[aria-label="Goals view"] button');
  await click(/Gallery/, '[aria-label="View"] button');
  const group = (t: string) => [...el.querySelectorAll('.goal-group')].find((g) => (g.querySelector('h3')?.textContent || '').includes(t))!;
  const guitar = [...el.querySelectorAll('.goal-group-card')].find((c) => (c.textContent || '').includes('Learn guitar'))!;
  const img = guitar.querySelector('img');
  if (img) {
    const native = new Event('dragstart', { bubbles: true, cancelable: true });
    img.dispatchEvent(native);
    expect(native.defaultPrevented).toBe(true);
  }
  // over the empty Hobbies group
  await pointerDrag(act, img || guitar, () => group('Hobbies').querySelector('.goal-group-empty, .goal-drop-ph') || group('Hobbies'), 5);
  expect(group('Hobbies').querySelector('.goal-drop-ph')).toBeTruthy();
  await pointerUp(act);
  expect(rows.goal.find((g) => g.id === 9)!.area).toBe('Hobbies');
});
