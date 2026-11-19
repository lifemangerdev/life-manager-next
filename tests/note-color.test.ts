// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const notes: any[] = [{ id: 1, title: 'Groceries', html: '<p>milk</p>', created: '2026-11-01T10:00:00Z' }];
const patches: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => (k === 'note' ? notes : []), add() {}, del() {}, patch: (k: string, id: number, c: any) => { patches.push([k, id, c]); Object.assign(notes.find((n) => n.id === id), c); }, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🎨 a note gets a background colour from its card', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-note', 'cards');
  const { Notes } = await import('@/components/pages/notes');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Notes)); });
  const btn = el.querySelector('button[aria-label="Background colour"]') as HTMLButtonElement;
  expect(btn).toBeTruthy();
  await act(async () => { btn.click(); });
  await act(async () => { (el.querySelector('.nc-sw[aria-label="Yellow"]') as HTMLButtonElement).click(); });
  expect(patches.at(-1)?.[2].color).toBe('yellow');
  await act(async () => { root.render(h(Notes, { key: 2 } as any)); });
  expect(el.querySelector('.nc-yellow')).toBeTruthy();
});

it('🗑️ a note can be deleted from its edit page (after asking)', async () => {
  const dels: any[] = [];
  store.del = (k: string, id: number) => dels.push([k, id]);
  const { Notes } = await import('@/components/pages/notes');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Notes)); });
  await act(async () => { (el.querySelector('button[title="Edit"]') as HTMLButtonElement).click(); });
  await act(async () => { (el.querySelector('button.note-del') as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Delete note?');
  await act(async () => { ([...el.querySelectorAll('[role=alertdialog] button')].find((b) => b.textContent === 'Delete') as HTMLButtonElement).click(); });
  expect(dels).toEqual([['note', 1]]);
  expect(el.querySelector('#note-edit-title')).toBeNull();
});
