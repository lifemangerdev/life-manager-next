// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  note: [
    { id: 1, title: 'Groceries', html: '<p>milk</p>', share: 'Personal', folder: 'Home', tags: [] },
    { id: 2, title: 'Trip ideas', html: '<p>Goa</p>', share: 'Personal', tags: [] },
  ],
};
const S: any = { prof: {}, me: {} };
const store: any = { S, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey: (k: string, v: any) => { S[k] = v; }, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('📁 Notes: a folder bar (All, each folder with its count), open one to see its notes, ＋ New folder makes an empty one', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Notes } = await import('@/components/pages/notes');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Notes)); });
  const bar = () => el.querySelector('[aria-label="Folders"]')!;
  const tabs = () => [...bar().querySelectorAll('[role=tab]')].map((b) => b.textContent);
  expect(tabs()).toEqual(['🗂️ All (2)', '📁 Home (1)']);
  await act(async () => { ([...bar().querySelectorAll('[role=tab]')][1] as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Groceries'); expect(el.textContent).not.toContain('Trip ideas');
  await act(async () => { ([...bar().querySelectorAll('button')].find((b) => b.textContent === '＋ New folder') as HTMLButtonElement).click(); });
  const box = bar().querySelector('input[aria-label="New folder name"]') as HTMLInputElement;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'Ideas'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { (bar().querySelector('form') as HTMLFormElement).requestSubmit(); });
  expect(S.prof.noteFolders).toEqual(['Ideas']);
  await act(async () => { root.render(h(Notes)); });
  expect(tabs()).toEqual(['🗂️ All (2)', '📁 Home (1)', '📁 Ideas (0)']);
  // the new folder is open, and empty: it can be deleted
  await act(async () => { ([...bar().querySelectorAll('[role=tab]')][2] as HTMLButtonElement).click(); });
  await act(async () => { ([...bar().querySelectorAll('button')].find((b) => /Delete empty folder/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(S.prof.noteFolders).toEqual([]);
});
