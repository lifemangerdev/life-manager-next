// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  todo: [
    { id: 1, text: 'Alpha', cat: 'Health', horizon: '1 week', ord: 0, status: 'Not started' },
    { id: 2, text: 'Bravo', cat: 'Health', horizon: '1 week', ord: 1, status: 'Not started' },
    { id: 3, text: 'Loose end', cat: 'Health', status: 'Not started' },
    { id: 4, text: 'Send invoice', cat: 'Work', status: 'Not started' },
    { id: 5, text: 'Client call', share: 'Work', status: 'Not started' },
  ],
};
const patch = vi.fn((k: string, id: any, ch: any) => { Object.assign(rows[k].find((x) => x.id === id), ch); });
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'life' }));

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

{
  it('in Personal mode (no All / Personal / Today tabs: just personal tasks): no work task under Not set, and a task dragged above another lands there', async () => {
    rows.todo[0].ord = 0; rows.todo[1].ord = 1; delete rows.todo[2].horizon; delete rows.todo[2].ord;
    (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    const { Todo } = await import('@/components/pages/planner');
    const el = document.createElement('div'); document.body.append(el);
    await act(async () => { createRoot(el).render(h(Todo)); });
    const click = async (re: RegExp, sel = 'button') => { await act(async () => { ([...el.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
    expect([...el.querySelectorAll('.sub button')].map((b) => b.textContent).join('|')).not.toMatch(/👤 Personal|📅 Today/);
    await click(/By time horizon/, '[aria-label="Todo view"] button');
    await click(/Gallery/, '[aria-label="View"] button');
    const card = (t: string) => [...el.querySelectorAll('.tcat')].find((c) => c.querySelector('.tcat-h b')?.textContent === t)!;
    expect(card('Not set').textContent).toContain('Loose end');
    expect(el.querySelector('.tcat-grid')!.textContent).not.toMatch(/Send invoice|Client call/);
    const task = (t: string) => [...el.querySelectorAll('.tcat-list > li')].find((li) => (li.textContent || '').includes(t))!;
    // with a finger: held, then moved over Alpha's top half
    await pointerDrag(act, task('Loose end'), () => task('Alpha'), -1, 'touch');
    const ph = card('1 week').querySelector('.tcat-drop-ph')!;
    expect(ph).toBeTruthy();
    expect(ph.nextElementSibling?.textContent).toContain('Alpha');
    await pointerUp(act);
    expect(rows.todo[2].horizon).toBe('1 week');
    expect(rows.todo.filter((r) => r.horizon === '1 week').sort((a, b) => a.ord - b.ord).map((r) => r.text)).toEqual(['Loose end', 'Alpha', 'Bravo']);
    expect(el.querySelector('.tcat-drop-ph')).toBeNull();
  });
}

it('By time horizon: a task dragged by its name from 1 year to 1 quarter moves there (a plain click still opens it)', async () => {
  await new Promise((r) => setTimeout(r, 100));
  rows.todo.push({ id: 6, text: 'Learn Spanish', cat: 'Health', horizon: '1 year', status: 'Not started' });
  const { Todo } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Todo)); });
  const click = async (re: RegExp, sel = 'button') => { await act(async () => { ([...el.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
  await click(/By time horizon/, '[aria-label="Todo view"] button');
  await click(/Gallery/, '[aria-label="View"] button');
  const card = (t: string) => [...el.querySelectorAll('.tcat')].find((c) => c.querySelector('.tcat-h b')?.textContent === t)!;
  const name = [...card('1 year').querySelectorAll('.tcat-t')].find((b) => (b.textContent || '').includes('Learn Spanish'))!;
  expect(name.tagName).toBe('BUTTON');
  await pointerDrag(act, name, () => card('1 quarter').querySelector('.tcat-h')!, 5);
  expect(card('1 quarter').querySelector('.tcat-drop-ph')).toBeTruthy();
  await pointerUp(act);
  expect(rows.todo.find((r) => r.id === 6)!.horizon).toBe('1 quarter');
});
