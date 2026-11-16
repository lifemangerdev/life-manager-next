// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let scope = 'work';
const photos = [
  { id: 1, date: '2026-11-01', album: 'Kitchen', caption: 'New tandoor', share: 'Work', biz: ['7'], th: 'data:,' },
  { id: 2, date: '2026-11-02', album: 'Designs', caption: 'Logo draft', share: 'Work', biz: ['wk:3'], th: 'data:,' },
  { id: 3, date: '2026-11-03', album: 'Family', caption: 'Trip', th: 'data:,' },
];
const data: Record<string, any[]> = { biz: [{ id: 7, name: 'Owala Kitchen' }], wk: [{ id: 3, company: 'Acme', role: 'Designer' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store, usePhotos: () => ({ photos, reload: async () => {} }), useFullSrc: () => '', photoDB: { put: async () => {}, remove: async () => {} } }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));

it('🖼️ Photos: a tab for each business and job, with just its photos (not in Personal mode)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Photos } = await import('@/components/pages/photos');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Photos)); });
  const tabs = () => [...el.querySelectorAll('.sub button')].map((b) => b.textContent);
  expect(tabs()).toEqual(expect.arrayContaining(['🏢 Owala Kitchen', '🏢 Acme · Designer']));
  await act(async () => { ([...el.querySelectorAll('.sub button')].find((b) => b.textContent === '🏢 Owala Kitchen') as HTMLButtonElement).click(); });
  const shown = [...el.querySelectorAll('img')].map((i) => i.getAttribute('alt') || '').join(' ') + el.textContent;
  expect(shown).toContain('New tandoor');
  expect(shown).not.toContain('Logo draft');
  expect(shown).not.toContain('Trip');
  scope = 'life';
  await act(async () => { root.render(h(Photos, { key: 'life' } as any)); });
  expect(tabs()).not.toContain('🏢 Owala Kitchen');
});
