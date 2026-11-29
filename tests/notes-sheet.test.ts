// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { note: [] };
const add = vi.fn((k: string, r: any) => rows[k].push(r));
const patch = vi.fn((k: string, id: any, ch: any) => Object.assign(rows[k].find((x) => x.id === id), ch));
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Notes › 📊 New sheet: a grid to type into, with formulas worked out and saved', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Notes } = await import('@/components/pages/notes');
  const el = document.createElement('div'); document.body.append(el);
  let root: any;
  await act(async () => { root = createRoot(el); root.render(h(Notes)); });
  const btn = [...el.querySelectorAll('button')].find((b) => /New sheet/.test(b.textContent || '')) as HTMLElement;
  await act(async () => { btn.click(); });
  expect(add).toHaveBeenCalledWith('note', expect.objectContaining({ kind: 'sheet', title: 'Untitled sheet' }));
  await act(async () => { root.render(h(Notes)); });
  const cell = (k: string) => document.querySelector(`table.sheet input[aria-label="${k}"]`) as HTMLInputElement;
  expect(cell('A1')).toBeTruthy();
  const type = async (k: string, v: string) => {
    const box = cell(k);
    await act(async () => { box.focus(); box.dispatchEvent(new FocusEvent('focus', { bubbles: true })); });
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => { set.call(box, v); box.dispatchEvent(new Event('input', { bubbles: true })); });
  };
  await type('A1', '100');
  await type('A2', '250');
  await type('A3', '=SUM(A1:A2)');
  // moved off A3: it shows its value
  await act(async () => { cell('B1').focus(); cell('B1').dispatchEvent(new FocusEvent('focus', { bubbles: true })); });
  expect(cell('A3').value).toBe('350');
  await act(async () => { await new Promise((r) => setTimeout(r, 500)); });
  expect(rows.note[0].sheet.cells).toMatchObject({ A1: '100', A2: '250', A3: '=SUM(A1:A2)' });
});

it('a sheet’s columns and rows can be resized by dragging their edge (and reset with a double-click)', async () => {
  const { SheetEditor } = await import('@/components/SheetEditor');
  const saved: any[] = [];
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(SheetEditor, { sheet: { rows: 3, cols: 2, cells: {} }, onChange: (s: any) => saved.push(s) })); });
  const ptr = (type: string, target: EventTarget, x: number, y: number) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { clientX: x, clientY: y, button: 0 }); target.dispatchEvent(e); };
  const handle = el.querySelector('[aria-label="Resize column A"]')!;
  await act(async () => { ptr('pointerdown', handle, 100, 0); });
  await act(async () => { ptr('pointermove', window, 150, 0); ptr('pointerup', window, 150, 0); });
  expect((el.querySelectorAll('col')[1] as HTMLElement).style.width).toBe('146px');
  const row = el.querySelector('[aria-label="Resize row 2"]')!;
  await act(async () => { ptr('pointerdown', row, 0, 10); });
  await act(async () => { ptr('pointermove', window, 0, 40); ptr('pointerup', window, 0, 40); });
  expect((el.querySelectorAll('tbody tr')[1] as HTMLElement).style.height).toBe('58px');
  await act(async () => { await new Promise((r) => setTimeout(r, 500)); });
  expect(saved.pop()).toMatchObject({ w: { 0: 146 }, h: { 1: 58 } });
  await act(async () => { handle.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); });
  expect((el.querySelectorAll('col')[1] as HTMLElement).style.width).toBe('96px');
});

it('a sheet’s cells save colours and text formatting', async () => {
  const { SheetEditor } = await import('@/components/SheetEditor');
  const saved: any[] = [];
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(SheetEditor, { sheet: { rows: 2, cols: 2, cells: { A1: 'Total' } }, onChange: (s: any) => saved.push(s) })); });
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  const pick = async (label: string, v: string) => { const i = el.querySelector(`input[aria-label="${label}"]`) as HTMLInputElement; await act(async () => { set.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); }); };
  await pick('Fill colour of A1', '#ffee00');
  await pick('Text colour of A1', '#cc0000');
  for (const label of ['Bold', 'Italic', 'Underline', 'Strikethrough']) {
    await act(async () => { el.querySelector<HTMLButtonElement>(`button[title="${label} A1"]`)!.click(); });
  }
  const td = (el.querySelector('table.sheet input[aria-label="A1"]') as HTMLInputElement);
  expect((td.parentElement as HTMLElement).style.background).toMatch(/rgb\(255, 238, 0\)|#ffee00/);
  expect(td.style.color).toMatch(/rgb\(204, 0, 0\)|#cc0000/);
  expect(td.style.fontWeight).toBe('700');
  expect(td.style.fontStyle).toBe('italic');
  expect(td.style.textDecorationLine).toBe('underline line-through');
  await act(async () => { await new Promise((r) => setTimeout(r, 500)); });
  expect(saved.pop().fmt).toEqual({ A1: { bg: '#ffee00', fg: '#cc0000', b: true, italic: true, underline: true, strike: true } });
});

it('wraps a cell, keeps it editable and saves the wrap setting', async () => {
  const { SheetEditor } = await import('@/components/SheetEditor');
  const save = vi.fn();
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const text = 'A long cell value that wraps onto several lines';
  await act(async () => { root.render(h(SheetEditor, { sheet: { rows: 2, cols: 2, cells: { A1: text } }, onChange: save })); });
  const toggle = Array.from(el.querySelectorAll('button')).find((button) => button.textContent === 'Wrap text')!;
  await act(async () => { toggle.click(); });
  const cell = el.querySelector<HTMLTextAreaElement>('textarea[aria-label="A1"]')!;
  expect(cell.value).toBe(text);
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(cell, 'Edited ' + text);
    cell.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => { root.unmount(); });
  expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ cells: { A1: 'Edited ' + text }, fmt: { A1: { wrap: true } } }));
  el.remove();
});

it('clicking a row number or column letter offers insert above / below (left / right), clear and delete', async () => {
  const { SheetEditor } = await import('@/components/SheetEditor');
  const saved: any[] = [];
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(SheetEditor, { sheet: { rows: 3, cols: 2, cells: { A1: '1', A2: '2', A3: '=A1+A2' } }, onChange: (s: any) => saved.push(s) })); });
  const btn = (re: RegExp) => [...el.querySelectorAll('.sheet-line button')].find((b) => re.test(b.textContent || '')) as HTMLElement;
  await act(async () => { ([...el.querySelectorAll('tbody th')][1] as HTMLElement).click(); });
  expect(el.querySelector('.sheet-line b')?.textContent).toBe('Row 2');
  await act(async () => { btn(/Insert above/).click(); });
  await act(async () => { ([...el.querySelectorAll('thead th')][2] as HTMLElement).click(); });
  expect(el.querySelector('.sheet-line b')?.textContent).toBe('Column B');
  await act(async () => { btn(/Delete/).click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 500)); });
  const last = saved.pop();
  expect(last).toMatchObject({ rows: 4, cols: 1, cells: { A1: '1', A3: '2', A4: '=A1+A3' } });
});

it('← → in a sheet’s cell move within the sheet, not to the previous / next note', async () => {
  const { FullView } = await import('@/components/ui');
  const prev = vi.fn(), next = vi.fn(), close = vi.fn();
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(FullView as any, { title: 'Sheet', onClose: close, onPrev: prev, onNext: next }, h('input', { 'aria-label': 'A1' }))); });
  const cell = document.querySelector('input[aria-label="A1"]') as HTMLInputElement;
  for (const key of ['ArrowLeft', 'ArrowRight', 'Escape']) cell.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  expect(prev).not.toHaveBeenCalled();
  expect(next).not.toHaveBeenCalled();
  expect(close).not.toHaveBeenCalled();
  // outside a box they still turn the page
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
  expect(next).toHaveBeenCalled();
});
