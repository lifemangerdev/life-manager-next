// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

const { list, patch } = vi.hoisted(() => {
  const rows: Record<string, any[]> = {
    exp: [{ id: 9, desc: 'Pens', date: '2026-11-29', qty: 2, unit: 10, amt: 20, share: 'Personal', pay: 'Cash', notes: 'Keep this', doc: 77 }],
  };
  return { list: (key: string) => rows[key] || [], patch: vi.fn() };
});
vi.mock('@/lib/store', async (original) => ({
  ...await original<object>(),
  useStore: () => ({ S: { prof: {} }, list, patch, add: vi.fn() }),
}));

it('edits an expense quantity inside the table and saves the calculated amount without replacing other fields', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  localStorage.setItem('lifemgr-view-exp', 'table');
  const { Crud, setFieldValue } = await import('@/components/Crud');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const onEdited = vi.fn();
  const cell = (label: string) => host.querySelector<HTMLTableCellElement>(`td[title="Double-click to edit ${label}"]`)!;
  const open = (label: string) => act(async () => cell(label).dispatchEvent(new MouseEvent('dblclick', { bubbles: true })));
  try {
    await act(async () => root.render(h(Crud, { k: 'exp', empty: '', editable: true, onEdited })));
    await open('Qty');
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    const editor = host.querySelector<HTMLFormElement>('td form.table-cell-editor')!;
    await act(async () => setFieldValue(editor.querySelector<HTMLInputElement>('input[name="qty"]')!, '3'));
    await act(async () => editor.requestSubmit());
    expect(patch).toHaveBeenCalledWith('exp', 9, { qty: 3, amt: 30, edited: expect.any(String) });
    expect(onEdited).toHaveBeenCalledWith(list('exp')[0], expect.objectContaining({ qty: 3, amt: 30, doc: 77, notes: 'Keep this' }));

    await open('Qty');
    const next = host.querySelector<HTMLInputElement>('td form input[name="qty"]')!;
    await act(async () => setFieldValue(next, '4'));
    await act(async () => next.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(host.querySelector('.table-cell-editor')).toBeNull();
    expect(patch).toHaveBeenCalledTimes(1);
  } finally {
    localStorage.removeItem('lifemgr-view-exp');
    await act(async () => root.unmount());
    host.remove();
  }
});

it('hides a property independently in Table, Gallery, and List and remembers the setting', async () => {
  patch.mockClear();
  const { Crud } = await import('@/components/Crud');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  localStorage.setItem('lifemgr-view-exp', 'table');
  const click = (element: HTMLElement) => act(async () => element.click());
  const menu = () => host.querySelector<HTMLElement>('summary[aria-label="Property visibility"]')!;
  const quantity = () => host.querySelector<HTMLButtonElement>('.property-choice[aria-label="Qty"]')!;
  const display = {
    Table: () => [...host.querySelectorAll('th')].some((element) => element.textContent === 'Qty'),
    Gallery: () => [...host.querySelectorAll('.ccard dt')].some((element) => element.textContent?.endsWith(' Qty')),
    List: () => !!host.querySelector('.line-m[title="Qty"]'),
  };
  try {
    await act(async () => root.render(h(Crud, { k: 'exp', empty: '', editable: true })));
    for (const view of ['Table', 'Gallery', 'List'] as const) {
      const button = [...host.querySelectorAll<HTMLButtonElement>('[aria-label="View"] button')].find((element) => element.textContent?.includes(view))!;
      await click(button);
      expect(display[view]()).toBe(true);
      await click(menu());
      expect(quantity().getAttribute('aria-pressed')).toBe('true');
      await click(quantity());
      expect(display[view]()).toBe(false);
      expect(quantity().getAttribute('aria-pressed')).toBe('false');
    }
    const table = [...host.querySelectorAll<HTMLButtonElement>('[aria-label="View"] button')].find((element) => element.textContent?.includes('Table'))!;
    await click(table);
    expect(display.Table()).toBe(false);
    await click(menu());
    await click(host.querySelector<HTMLButtonElement>('.property-heading button')!);
    expect(display.Table()).toBe(true);
    expect(patch).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
    host.remove();
    for (const view of ['table', 'gallery', 'list']) localStorage.removeItem(`lifemgr-properties-exp-${view}`);
    localStorage.removeItem('lifemgr-view-exp');
  }
});

it('drags columns into a new order and restores the default after reset', async () => {
  const { Crud } = await import('@/components/Crud');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  localStorage.setItem('lifemgr-view-exp', 'table');
  const props = { k: 'exp', empty: '', editable: true };
  const order = () => [...host.querySelectorAll('th')].map((header) => header.textContent);
  const click = (element: HTMLElement) => act(async () => element.click());
  const hitTest = document.elementFromPoint;
  try {
    await act(async () => root.render(h(Crud, props)));
    const before = order();
    await click(host.querySelector<HTMLElement>('.property-menu summary')!);
    const qty = host.querySelector<HTMLButtonElement>('[aria-label="Reorder Qty"]')!;
    const date = host.querySelector<HTMLButtonElement>('[aria-label="Reorder Date"]')!;
    const drag = (target: EventTarget, type: string, clientY: number) => {
      const event = new MouseEvent(type, { bubbles: true, clientX: 100, clientY });
      Object.defineProperty(event, 'pointerType', { value: 'mouse' });
      target.dispatchEvent(event);
    };
    document.elementFromPoint = () => date;
    vi.spyOn(date.closest('.property-row')!, 'getBoundingClientRect').mockReturnValue(new DOMRect(80, 100, 200, 30));
    await act(async () => {
      drag(qty, 'pointerdown', 160);
      drag(window, 'pointermove', 101);
      drag(window, 'pointerup', 101);
    });
    expect(order().indexOf('Qty')).toBeLessThan(order().indexOf('Date'));
    expect(before.indexOf('Qty')).toBeGreaterThan(before.indexOf('Date'));
    expect([...host.querySelectorAll('tbody tr:first-child td')][order().indexOf('Qty')].textContent).toBe('2');
    expect(JSON.parse(localStorage.getItem('lifemgr-column-order-exp')!).ids).toContain('qty');

    await act(async () => qty.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true })));
    expect(order().indexOf('Qty')).toBeGreaterThan(order().indexOf('Date'));
    await new Promise((resolve) => setTimeout(resolve, 60));
    await click(host.querySelector<HTMLButtonElement>('.property-heading button')!);
    expect(order()).toEqual(before);
  } finally {
    document.elementFromPoint = hitTest;
    await act(async () => root.unmount());
    host.remove();
    localStorage.removeItem('lifemgr-column-order-exp');
    localStorage.removeItem('lifemgr-view-exp');
  }
});
