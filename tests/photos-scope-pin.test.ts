// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let scope = 'work';
const photos = [
  { id: 1, date: '2026-01-01', album: 'Family', caption: 'Diwali', tags: ['family'], th: 'data:,' },
  { id: 2, date: '2026-02-01', album: 'Kitchen', caption: 'New fryer', share: 'Work', biz: ['b1'], th: 'data:,' },
  { id: 3, date: '2025-01-01', album: 'Kitchen', caption: 'Opening day', share: 'Work', pinned: 5, tags: ['festival'], th: 'data:,' },
];
const put = vi.fn(async () => {});
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'biz' ? [{ id: 'b1', name: 'Owala’s Kitchen' }] : []), add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store, usePhotos: () => ({ photos, reload: async () => {} }), useFullSrc: () => '', photoDB: { put, remove: async () => {} } }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));

it('🖼️ in 💼 Work mode only work photos show (an older one with nothing set is personal); 📌 pinned first', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Photos } = await import('@/components/pages/photos');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Photos)); });
  const caps = [...el.querySelectorAll('button.th span')].map((x) => x.textContent);
  expect(caps).toEqual(['Opening day', 'New fryer']);
  // pin from the photo's details
  await act(async () => { ([...el.querySelectorAll('button.th')][1] as HTMLButtonElement)?.click(); });
  const pinBtn = [...document.querySelectorAll('.lbp button')].find((b) => /Pin to top/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { pinBtn.click(); });
  expect(put).toHaveBeenCalledWith(expect.objectContaining({ id: 2, pinned: expect.any(Number) }));
});

it('👤 in Personal mode the work photos are hidden', async () => {
  scope = 'life';
  const { Photos } = await import('@/components/pages/photos');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Photos)); });
  const caps = [...el.querySelectorAll('button.th span')].map((x) => x.textContent);
  expect(caps).toEqual(['Diwali']);
});

it('✏️ a photo’s details are edited in a form and 💾 saved (caption, tags, Personal / Work)', async () => {
  scope = 'all';
  put.mockClear();
  const { Photos } = await import('@/components/pages/photos');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Photos)); });
  const tile = [...el.querySelectorAll('button.th')].find((b) => /Diwali/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tile.click(); });
  const edit = [...el.querySelectorAll('.lbp button')].find((b) => /Edit details/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { edit.click(); });
  const form = el.querySelector('form.pedit') as HTMLFormElement;
  (form.elements.namedItem('caption') as HTMLInputElement).value = 'Diwali 2026';
  // 🏷️ several tags: the one it has, plus one picked from the searchable list of existing tags
  const tagBox = form.querySelector('[data-chips="tags"] input:not([type=hidden])') as HTMLInputElement;
  await act(async () => { tagBox.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(tagBox, 'fest'); tagBox.dispatchEvent(new Event('input', { bubbles: true })); });
  const opt = [...document.querySelectorAll('[role=option], .sug-menu button, .sug li')].find((o) => /festival/.test(o.textContent || '')) as HTMLElement;
  expect(opt).toBeTruthy();
  await act(async () => { tagBox.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  expect([...form.querySelectorAll('[data-chips="tags"] input[type=hidden]')].map((x) => (x as HTMLInputElement).value)).toEqual(['family', 'festival']);
  expect([...form.querySelectorAll('button')].some((b) => /Save/.test(b.textContent || ''))).toBe(true);
  await act(async () => { form.requestSubmit(); });
  expect(put).toHaveBeenCalledWith(expect.objectContaining({ id: 1, caption: 'Diwali 2026', tags: ['family', 'festival'], share: 'Personal' }));
});
