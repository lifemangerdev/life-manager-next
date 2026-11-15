// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let scope = 'work';
const photos = [
  { id: 1, date: '2026-01-01', album: 'Family', caption: 'Diwali', th: 'data:,' },
  { id: 2, date: '2026-02-01', album: 'Kitchen', caption: 'New fryer', share: 'Work', biz: ['b1'], th: 'data:,' },
  { id: 3, date: '2025-01-01', album: 'Kitchen', caption: 'Opening day', share: 'Work', pinned: 5, th: 'data:,' },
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
  await act(async () => { (el.querySelector('button.th:nth-of-type(2)') as HTMLButtonElement)?.click(); });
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
