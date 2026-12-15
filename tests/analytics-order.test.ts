// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { AnalyticsOrderSurface, moveAnalyticsItems } from '@/components/AnalyticsOrder';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

it('moves analytics cards to the drop position while preserving the other cards', () => {
  expect(moveAnalyticsItems(['a', 'b', 'c'], ['a'], 3)).toEqual(['b', 'c', 'a']);
  expect(moveAnalyticsItems(['a', 'b', 'c'], ['a', 'c'], 2)).toEqual(['b', 'a', 'c']);
});

it('persists keyboard reordering and reset restores the default order', async () => {
  localStorage.clear();
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  await act(async () => root.render(h(AnalyticsOrderSurface, {
    id: 'test',
    children: h('div', { className: 'an-grid' },
      h('article', { key: 'first', className: 'card' }, h('h3', null, 'First'), 'First chart'),
      h('article', { key: 'second', className: 'card' }, h('h3', null, 'Second'), 'Second chart')),
  })));
  const cards = host.querySelectorAll<HTMLElement>('.an-grid > .card');
  expect(cards).toHaveLength(2);
  await act(async () => cards[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true })));
  const storageKey = `lifemgr-analytics-order:${window.location.pathname}:test`;
  const stored = JSON.parse(localStorage.getItem(storageKey) || '{}');
  expect(Object.values(stored)[0]).toEqual(expect.arrayContaining([expect.stringContaining('/second/0'), expect.stringContaining('/first/0')]));
  expect(host.textContent).toContain('Reset to default');
  await act(async () => (host.querySelector('button') as HTMLButtonElement).click());
  expect(localStorage.getItem(storageKey)).toBeNull();
  await act(async () => root.unmount());
  host.remove();
});

it('reorders analytics cards with a mouse drag-and-drop gesture', async () => {
  localStorage.clear();
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const oldElementFromPoint = document.elementFromPoint;
  const pointer = (type: string, x: number, y: number) => {
    const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 });
    Object.defineProperty(event, 'pointerType', { value: 'mouse' });
    return event;
  };
  await act(async () => root.render(h(AnalyticsOrderSurface, {
    id: 'pointer',
    children: h('div', { className: 'an-grid' },
      h('article', { key: 'first', className: 'card' }, h('h3', null, 'First'), 'First chart'),
      h('article', { key: 'second', className: 'card' }, h('h3', null, 'Second'), 'Second chart')),
  })));
  const [first, second] = [...host.querySelectorAll<HTMLElement>('.an-grid > .card')];
  const bounds = (top: number) => ({ x: 0, y: top, left: 0, top, right: 200, bottom: top + 100, width: 200, height: 100, toJSON() {} });
  first.getBoundingClientRect = () => bounds(0);
  second.getBoundingClientRect = () => bounds(100);
  document.elementFromPoint = () => second;
  try {
    await act(async () => {
      first.dispatchEvent(pointer('pointerdown', 10, 10));
      window.dispatchEvent(pointer('pointermove', 10, 175));
      window.dispatchEvent(pointer('pointerup', 10, 175));
    });
    const storageKey = `lifemgr-analytics-order:${window.location.pathname}:pointer`;
    const stored = JSON.parse(localStorage.getItem(storageKey) || '{}');
    const order = Object.values(stored)[0] as string[];
    expect(order[0]).toContain('/second/0');
    expect(order[1]).toContain('/first/0');
  } finally {
    document.elementFromPoint = oldElementFromPoint;
    await act(async () => root.unmount());
    host.remove();
  }
});
