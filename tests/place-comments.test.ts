// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { readFileSync } from 'fs';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  mall: [{ id: 5, name: 'Ambience Mall', comments: [{ id: 'c1', at: '2026-11-20T10:00:00.000Z', text: 'Parking full on Sundays' }] }],
  sect: [{ id: 7, name: 'Sector 29' }],
};
const patch = vi.fn((k: string, id: any, c: any) => { rows[k] = rows[k].map((r) => (r.id === id ? { ...r, ...c } : r)); });
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));
const dist: any = { on: false, has: () => false, get: () => undefined, here: null, enable() {} };

const mount = async (el: any) => {
  const box = document.createElement('div');
  document.body.append(box);
  const root = createRoot(box);
  await act(async () => { root.render(el); });
  return { box, done: async () => { await act(async () => root.unmount()); box.remove(); } };
};

it('💬 a place’s page shows its comments, and a new one is saved on the place', async () => {
  const { PlacePage } = await import('@/components/pages/lists');
  const { box, done } = await mount(h(PlacePage, { k: 'mall', r: rows.mall[0], dist, onClose() {}, onEdit() {}, onOpenSect() {} }));
  const page = document.body;
  expect(page.textContent).toContain('💬 Comments');
  expect(page.textContent).toContain('Parking full on Sundays');
  const ta = page.querySelector('.con-comments textarea') as HTMLTextAreaElement;
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
  await act(async () => { set.call(ta, 'Food court on 3rd floor'); ta.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { (page.querySelector('.con-comment-add') as HTMLFormElement).requestSubmit(); });
  expect(patch).toHaveBeenCalledWith('mall', 5, expect.objectContaining({ comments: expect.arrayContaining([expect.objectContaining({ text: 'Food court on 3rd floor' })]) }));
  void box;
  await done();
});

it('💬 a sector’s page has comments, and every Places tab a 💬 Comments column', async () => {
  const { SectorPage } = await import('@/components/pages/lists');
  const { done } = await mount(h(SectorPage, { s: rows.sect[0], dist, onClose() {}, onEdit() {}, onOpenSect() {}, onOpenItem() {} }));
  expect(document.body.textContent).toContain('💬 Comments');
  await done();
  const src = readFileSync('components/pages/lists.tsx', 'utf8');
  expect(src.match(/extra=\{\[distCol, dirCol, commentCol/g)?.length).toBe(7); // 🏟️ Sports too
});
