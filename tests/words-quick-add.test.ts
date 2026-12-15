// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { word: [{ id: 1, word: 'Serendipity', status: 'Learning' }] };
const added: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => added.push([k, r]), del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
const type = async (input: HTMLInputElement | HTMLTextAreaElement, v: string) => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')!.set!.call(input, v);
  await act(async () => { input.dispatchEvent(new Event('input', { bubbles: true })); });
};

it('🔎 a word searched that isn’t there is added from the search box (several, comma-separated), no form', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })));
  const { Words } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Words)); });
  const search = el.querySelector('input.lsearch') as HTMLInputElement;
  await type(search, 'serendipity');
  expect(el.querySelector('.quick-add')).toBeNull();
  await type(search, 'ephemeral, ubiquitous, serendipity');
  const btn = el.querySelector('.quick-add') as HTMLButtonElement;
  expect(btn.textContent).toContain('Add 2 words');
  const budget = [...el.querySelectorAll('label')].find(label => label.textContent?.includes('Is it a budget item too?'))?.querySelector('input');
  expect(budget).toBeTruthy();
  await act(async () => { budget!.click(); });
  await act(async () => { search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  expect(added.filter(([k]) => k === 'word').map(([, r]) => [r.word, r.inBudget])).toEqual([['ephemeral', true], ['ubiquitous', true]]);
  vi.unstubAllGlobals();
});

it('＋ Add many: one a line, skipping words already there', async () => {
  added.length = 0;
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })));
  const { Words } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Words)); });
  await act(async () => { ([...el.querySelectorAll('.sub button')].find((b) => /Add many/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const ta = document.querySelector('.modal textarea, [role="dialog"] textarea') as HTMLTextAreaElement;
  await type(ta, 'Petrichor\nSerendipity\nLimerence');
  const go = [...document.querySelectorAll('button')].find((b) => /^Add 2 words/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { go.click(); });
  expect(added.filter(([k]) => k === 'word').map(([, r]) => r.word)).toEqual(['Petrichor', 'Limerence']);
  vi.unstubAllGlobals();
});

it('gives words without a cover photo a stable colored gallery cover', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const original = data.word;
  data.word = [
    { id: 1, word: 'Serendipity', picTried: true },
    { id: 2, word: 'Limerence', picTried: true },
    { id: 3, word: 'With photo', photo: { id: 'photo-3', name: 'With photo', type: 'link', url: 'https://example.com/cover.jpg' }, picTried: true },
  ];
  const { Words } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  try {
    await act(async () => root.render(h(Words)));
    await act(async () => ([...el.querySelectorAll('.vtog button')].find((button) => button.textContent?.includes('Gallery')) as HTMLButtonElement).click());
    const covers = [...el.querySelectorAll('.cgrid[data-k="word"] .ccard .cph-text')] as HTMLElement[];
    expect(covers).toHaveLength(2);
    expect(covers[0].style.backgroundColor).toMatch(/^rgb\(/);
    expect(covers[0].style.color).toBe('rgb(255, 255, 255)');
    expect(covers[0].style.backgroundColor).not.toBe(covers[1].style.backgroundColor);
    expect(el.querySelector('.cgrid[data-k="word"] .ccard img.cph')).toBeTruthy();
  } finally {
    await act(async () => root.unmount());
    el.remove();
    data.word = original;
  }
});
