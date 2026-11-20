// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { word: [
  { id: 1, word: 'Apple', status: 'Learning', picTried: true }, { id: 2, word: 'Apricot', status: 'Mastered', picTried: true }, { id: 3, word: 'Banana', status: 'Learning', picTried: true },
] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🔎 Words: the tab counts follow the search', async () => {
  const { Words } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Words)); });
  const tabs = () => [...el.querySelectorAll('.sub button')].map((b) => b.textContent);
  expect(tabs()).toContain('🗂️ All words (3)');
  const box = el.querySelector('input.lsearch') as HTMLInputElement;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'ap'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(tabs()).toContain('🗂️ All words (2)');
  expect(tabs()).toContain('🧠 Learning (1)');
  expect(tabs()).toContain('✅ Mastered (1)');
});
