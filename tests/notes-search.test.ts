// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  note: [
    { id: 1, title: 'Groceries', html: '<p>milk and eggs</p>', share: 'Personal', tags: [] },
    { id: 2, title: 'Trip ideas', html: '<p>Goa in March</p>', share: 'Personal', tags: [] },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('🔎 Notes has a search bar in view (no Filter click), searching titles and words', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Notes } = await import('@/components/pages/notes');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Notes)); });
  const box = el.querySelector('input[aria-label="Search notes"]') as HTMLInputElement;
  expect(box).not.toBeNull();
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'goa');
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(el.textContent).toContain('Trip ideas');
  expect(el.textContent).not.toContain('Groceries');
  expect(el.textContent).toContain('1 of 2');
});
