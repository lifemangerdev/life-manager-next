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
