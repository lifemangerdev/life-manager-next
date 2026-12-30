// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rect = (el: Element, left: number, top: number, width: number, height: number) => {
  (el as any).getBoundingClientRect = () => ({ left, top, right: left + width, bottom: top + height, width, height, x: left, y: top, toJSON() {} });
};
const pointer = (el: EventTarget, type: string, clientX: number, clientY: number) => {
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, clientX, clientY, pointerId: 1 }));
};

it('↔ ↕ drags header right edges and row bottom edges on every table, remembers sizes and resets on double-click', async () => {
  const { default: TableResize } = await import('@/components/TableResize');
  localStorage.removeItem('lifemgr-table-sizes');
  const el = document.createElement('div'); document.body.append(el);
  el.innerHTML = '<table data-resize-key="demo"><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>a1</td><td>b1</td></tr><tr><td>a2</td><td>b2</td></tr></tbody></table>';
  const table = el.querySelector('table')!;
  const [thA, thB] = [...table.querySelectorAll('thead th')] as HTMLTableCellElement[];
  const rows = [...table.querySelectorAll('tbody tr')] as HTMLTableRowElement[];
  rect(thA, 0, 0, 120, 30); rect(thB, 120, 0, 100, 30);
  rows.forEach((row, ri) => [...row.cells].forEach((cell, ci) => rect(cell, ci ? 120 : 0, 30 + ri * 30, ci ? 100 : 120, 30)));
  const root = createRoot(document.createElement('div'));
  await act(async () => { root.render(h(TableResize)); });

  // drag the right edge of header A: its whole column (header and cells) grows
  await act(async () => {
    pointer(thA, 'pointerdown', 116, 10);
    pointer(window, 'pointermove', 160, 10);
    pointer(window, 'pointerup', 160, 10);
  });
  expect(thA.style.width).toBe('164px');
  expect(rows[0].cells[0].style.width).toBe('164px');
  expect(rows[1].cells[0].style.width).toBe('164px');
  expect(thB.style.width).toBe('');
  expect(JSON.parse(localStorage.getItem('lifemgr-table-sizes')!).demo.w[0]).toBe(164);

  // drag the bottom edge of the first body row: the whole row grows
  await act(async () => {
    pointer(rows[0].cells[0], 'pointerdown', 10, 58);
    pointer(window, 'pointermove', 10, 80);
    pointer(window, 'pointerup', 10, 80);
  });
  expect(rows[0].style.height).toBe('52px');
  expect(rows[0].cells[1].style.height).toBe('52px');
  expect(rows[1].style.height).toBe('');
  expect(JSON.parse(localStorage.getItem('lifemgr-table-sizes')!).demo.h[1]).toBe(52);

  // dragging a body cell's right edge resizes its column too, and a header's bottom edge resizes the header row
  await act(async () => {
    pointer(rows[0].cells[1], 'pointerdown', 216, 40);
    pointer(window, 'pointermove', 246, 40);
    pointer(window, 'pointerup', 246, 40);
  });
  expect(thB.style.width).toBe('130px');
  expect(rows[1].cells[1].style.width).toBe('130px');
  await act(async () => {
    pointer(thB, 'pointerdown', 150, 26);
    pointer(window, 'pointermove', 150, 40);
    pointer(window, 'pointerup', 150, 40);
  });
  expect(table.rows[0].style.height).toBe('44px');
  expect(rows[0].style.height).toBe('52px');

  // double-clicking a header edge resets that column
  await act(async () => { thA.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, clientX: 116, clientY: 10 })); });
  expect(thA.style.width).toBe('');
  expect(rows[0].cells[0].style.width).toBe('');
  expect(JSON.parse(localStorage.getItem('lifemgr-table-sizes')!).demo.w[0]).toBeUndefined();
  expect(JSON.parse(localStorage.getItem('lifemgr-table-sizes')!).demo.h[1]).toBe(52);

  await act(async () => { root.unmount(); });
  el.remove();
});

it('☰ every Crud Table view has stable resize memory and a Reset sizes button', async () => {
  const { default: TableResize, resetTableSizes } = await import('@/components/TableResize');
  const store: any = { S: { prof: {} }, list: (k: string) => k === 'schi' ? [{ id: 1, title: 'Wake up', from: '05:00', notes: 'Note', moreInfo: 'Info' }] : [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
  vi.doMock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
  const { Crud } = await import('@/components/Crud');
  localStorage.clear();
  localStorage.setItem('lifemgr-view-schi', 'table');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h('div', null, h(Crud, { k: 'schi' }), h(TableResize))); });
  const table = el.querySelector('table')!;
  expect(table.getAttribute('data-resize-key')).toBe('schi');
  const [thA] = [...table.querySelectorAll('thead th')].filter((x) => !x.classList.contains('selcol')) as HTMLTableCellElement[];
  rect(thA, 36, 0, 200, 32);
  [...table.querySelectorAll('tbody td')].forEach((cell, ci) => rect(cell, ci ? 36 : 0, 32, 200, 32));
  await act(async () => {
    pointer(thA, 'pointerdown', 232, 10);
    pointer(window, 'pointermove', 292, 10);
    pointer(window, 'pointerup', 292, 10);
  });
  expect(thA.style.width).toBe('260px');
  expect(JSON.parse(localStorage.getItem('lifemgr-table-sizes')!).schi.w[1]).toBe(260);

  // the table's ↺ Reset sizes button clears those remembered sizes
  const btn = [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Reset sizes')) as HTMLButtonElement;
  expect(btn).toBeTruthy();
  await act(async () => { btn.click(); });
  expect(thA.style.width).toBe('');
  expect(JSON.parse(localStorage.getItem('lifemgr-table-sizes')!).schi).toBeUndefined();
  resetTableSizes('schi');
  await act(async () => { root.unmount(); });
  el.remove();
  vi.doUnmock('@/lib/store');
});
