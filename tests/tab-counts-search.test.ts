// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { word: [
  { id: 1, word: 'Apple', status: 'Learning', prio: 'Must', pos: 'Noun', picTried: true },
  { id: 2, word: 'Apricot', status: 'Mastered', prio: 'Should', pos: 'Noun', picTried: true },
  { id: 3, word: 'Banana', prio: 'Could', pos: 'Noun', picTried: true },
] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Words groups by status and priority while preserving search and counts', async () => {
  const { Words } = await import('@/components/pages/lists');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const buttons = (group: string) => [...el.querySelectorAll<HTMLButtonElement>(`[aria-label="${group}"] button`)];
  const labels = (group: string) => buttons(group).map((button) => button.textContent);
  const click = (group: string, index: number) => act(async () => { buttons(group)[index].click(); });
  try {
    await act(async () => { root.render(h(Words)); });
    expect(labels('Words grouping')).toEqual(['All (3)', 'Status', 'Priority']);
    expect(el.textContent).toContain('Apple');
    expect(el.textContent).toContain('Apricot');
    expect(el.textContent).toContain('Banana');

    await click('Words grouping', 1);
    expect(labels('Words by status')).toEqual(['Not started (1)', 'In progress (1)', 'Completed (1)']);
    expect(el.textContent).toContain('Banana');
    expect(el.textContent).not.toContain('Apple');
    await click('Words by status', 1);
    expect(el.textContent).toContain('Apple');
    await click('Words by status', 2);
    expect(el.textContent).toContain('Apricot');
    expect(el.textContent).not.toContain('Apple');

    const box = el.querySelector('input.lsearch') as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'ap');
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(labels('Words grouping')).toContain('All (2)');
    expect(labels('Words by status')).toEqual(['Not started (0)', 'In progress (1)', 'Completed (1)']);
    await click('Words grouping', 2);
    expect(labels('Words by priority')).toEqual(['Must (1)', 'Should (1)', 'Could (0)']);
    expect(box.value).toBe('ap');
    expect(el.textContent).toContain('Apple');
    await click('Words by priority', 1);
    expect(el.textContent).toContain('Apricot');
    expect(el.textContent).not.toContain('Apple');

    await click('Words grouping', 0);
    expect(el.textContent).toContain('Apple');
    expect(el.textContent).toContain('Apricot');
    expect(el.textContent).not.toContain('Banana');
  } finally {
    await act(async () => root.unmount());
    el.remove();
  }
});
