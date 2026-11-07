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

const drag = (type: string, el: Element, clientY = 0) => {
  const e = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(e, 'dataTransfer', { value: { setData() {}, getData: () => '', effectAllowed: '' } });
  Object.defineProperty(e, 'clientY', { value: clientY });
  el.dispatchEvent(e);
};

for (const tab of [/🗂️ All/, /👤 Personal/]) {
  it(`in Personal mode (${tab.source}): no work task under Not set, and a task dragged above another lands there`, async () => {
    rows.todo[0].ord = 0; rows.todo[1].ord = 1; delete rows.todo[2].horizon; delete rows.todo[2].ord;
    (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    const { Todo } = await import('@/components/pages/planner');
    const el = document.createElement('div'); document.body.append(el);
    await act(async () => { createRoot(el).render(h(Todo)); });
    const click = async (re: RegExp, sel = 'button') => { await act(async () => { ([...el.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
    await click(tab);
    await click(/By time horizon/, '[aria-label="Todo view"] button');
    await click(/Gallery/, '[aria-label="View"] button');
    const card = (t: string) => [...el.querySelectorAll('.tcat')].find((c) => c.querySelector('.tcat-h b')?.textContent === t)!;
    expect(card('Not set').textContent).toContain('Loose end');
    expect(el.querySelector('.tcat-grid')!.textContent).not.toMatch(/Send invoice|Client call/);
    const task = (t: string) => [...el.querySelectorAll('.tcat-list > li')].find((li) => (li.textContent || '').includes(t))!;
    await act(async () => { drag('dragstart', task('Loose end')); });
    await act(async () => { drag('dragover', task('Alpha'), -1); });
    const ph = card('1 week').querySelector('.tcat-drop-ph')!;
    expect(ph).toBeTruthy();
    expect(ph.nextElementSibling?.textContent).toContain('Alpha');
    await act(async () => { drag('drop', task('Alpha'), -1); });
    expect(rows.todo[2].horizon).toBe('1 week');
    expect(rows.todo.filter((r) => r.horizon === '1 week').sort((a, b) => a.ord - b.ord).map((r) => r.text)).toEqual(['Loose end', 'Alpha', 'Bravo']);
    expect(el.querySelector('.tcat-drop-ph')).toBeNull();
  });
}
