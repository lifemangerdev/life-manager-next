// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { cleanHtml, toggleChecklistItem, TOOLBAR } from '@/components/pages/planner';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { note: [{ id: 1, title: 'Groceries', html: '<ul data-chk="1"><li>Milk</li><li data-done="1">Eggs</li></ul>', share: 'Personal', created: '2026-11-14T00:00:00Z' }] };
const patches: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch(k: string, id: any, c: any) { patches.push([k, id, c]); }, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('a checklist keeps its marks through cleaning, and an item can be ticked / unticked', () => {
  expect(TOOLBAR.some(([cmd]) => cmd === 'checklist')).toBe(true);
  const html = '<ul data-chk="1" style="x"><li data-done="1" onclick="y">Eggs</li><li>Milk</li></ul>';
  expect(cleanHtml(html)).toBe('<ul data-chk="1"><li data-done="1">Eggs</li><li>Milk</li></ul>');
  expect(toggleChecklistItem('<ul data-chk="1"><li>Milk</li><li data-done="1">Eggs</li></ul>', 0)).toBe('<ul data-chk="1"><li data-done="1">Milk</li><li data-done="1">Eggs</li></ul>');
});

it('ticking on a note card saves it; a double-click opens the editor', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Notes } = await import('@/components/pages/notes');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Notes)); });
  const li = el.querySelector('.note .rt ul[data-chk] > li') as HTMLElement;
  expect(li.textContent).toBe('Milk');
  // a click on its box (left edge)
  await act(async () => { li.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: li.getBoundingClientRect().left + 5 })); });
  expect(patches.at(-1)[2].html).toBe('<ul data-chk="1"><li data-done="1">Milk</li><li data-done="1">Eggs</li></ul>');
  await act(async () => { (el.querySelector('.note h4') as HTMLElement).dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); });
  expect(el.ownerDocument.body.textContent).toContain('✏️ Edit note');
});
