// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const pic = { url: 'https://example.com/trucks.jpg' };
const data: Record<string, any[]> = {
  bcat: [{ id: 1, name: 'Logistics', subs: [] }],
  wcat: [{ id: 7, name: 'Logistics', photo: pic }],
  fcat: [{ id: 2, name: 'Diet', photo: { url: 'https://example.com/food.jpg' } }],
  pcat: [{ id: 3, name: 'Diet' }],
};
const patches: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch: (k: string, id: any, ch: any) => patches.push([k, id, ch]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🖼️ a linked business category takes its business area’s cover photo (and a life area its finance category’s)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Categories } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Categories)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  expect(patches.find(([k, id]) => k === 'bcat' && id === 1)?.[2].photo).toEqual(pic);
  expect(patches.find(([k, id]) => k === 'pcat' && id === 3)?.[2].photo).toEqual({ url: 'https://example.com/food.jpg' });
});
