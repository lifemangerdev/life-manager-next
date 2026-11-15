// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { textLines } from '@/lib/ocr';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const added: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'word' ? [{ id: 1, word: 'Serendipity' }] : []), add: (k: string, r: any) => added.push([k, r]), del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/ocr', async (o) => ({ ...(await o<any>()), readImageText: async () => '1. Petrichor\n• Limerence\n\n  Serendipity \n7' }));

it('📷 a photo’s lines become words: bullets and numbers dropped, blanks and repeats left out', () => {
  expect(textLines('1. Petrichor\n• Limerence\n\nPetrichor\n- 42\nA')).toEqual(['Petrichor', 'Limerence']);
});

it('＋ Add many reads words from a photo into the box, to check and add', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })));
  const { Words } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Words)); });
  await act(async () => { ([...el.querySelectorAll('.sub button')].find((b) => /Add many/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const input = document.querySelector('input[type="file"][accept="image/*"]') as HTMLInputElement;
  const file = new File(['x'], 'page.png', { type: 'image/png' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 0)); });
  const ta = document.querySelector('[role="dialog"] textarea, .modal textarea') as HTMLTextAreaElement;
  expect(ta.value.split('\n')).toEqual(['Petrichor', 'Limerence', 'Serendipity']);
  const go = [...document.querySelectorAll('button')].find((b) => /^Add 2 words/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { go.click(); });
  expect(added.filter(([k]) => k === 'word').map(([, r]) => r.word)).toEqual(['Petrichor', 'Limerence']);
  vi.unstubAllGlobals();
});
