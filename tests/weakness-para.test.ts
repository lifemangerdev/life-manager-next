// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { word: [{ id: 1, word: 'I put things off when they feel big, and then rush at the end.', weak: true }, { id: 2, word: 'frugal' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a weakness can be a line or a paragraph: its box is called Weakness and takes paragraphs; Words keeps a Word box', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Weaknesses } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Weaknesses)); });
  expect(el.textContent).toContain('I put things off when they feel big, and then rush at the end.');
  expect(el.textContent).not.toContain('frugal');
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Add weakness/.test(b.textContent || '')) as HTMLElement).click(); });
  const box = document.querySelector('form [data-f="word"]')!;
  expect(box.textContent).toMatch(/Weakness/);
  expect(box.className).toMatch(/fnotes/); // the paragraph box
  await act(async () => { root.unmount(); });
  // the Words list itself is unchanged
  const { C } = await import('@/lib/config');
  expect(C.word.f.find((f) => f.n === 'word')).toMatchObject({ l: 'Word' });
  expect(C.word.f.find((f) => f.n === 'word')?.para).toBeFalsy();
});
