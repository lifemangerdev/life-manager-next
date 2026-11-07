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
