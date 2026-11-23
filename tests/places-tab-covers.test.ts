// @vitest-environment jsdom
import { createElement as h, act, Fragment } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = {
  S: { prof: {}, me: {}, covers: { 'places:x': { id: 'c1', url: 'https://example.com/places.jpg', type: 'link' }, 'places:x>hotel': { id: 'c2', url: 'https://example.com/hotels.jpg', type: 'link' } } },
  list: () => [], add() {}, del() {}, patch() {}, setKey(k: string, v: any) { store.S[k] = v; }, vault: 'off',
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🖼️ Places: each tab has its own cover; 📍 Places keeps the page’s', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Places } = await import('@/components/pages/lists');
  const { PageCover } = await import('@/components/PageCover');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  const draw = () => root.render(h(Fragment, null, h(PageCover, { page: 'places:x' }), h(Places)));
  await act(async () => { draw(); });
  const src = () => (el.querySelector('.cover-img') as HTMLImageElement | null)?.getAttribute('src') || '';
  const tab = (re: RegExp) => [...el.querySelectorAll('[role=tab]')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab(/^📍 Places/).click(); });
  expect(src()).toContain('places.jpg');
  await act(async () => { tab(/Hotels/).click(); });
  expect(src()).toContain('hotels.jpg');
  // a tab with none set yet: the built-in cover (not the Places one)
  await act(async () => { tab(/Malls/).click(); });
  expect(el.querySelector('.cover-img')).toBeNull();
  expect(el.querySelector('.cover-def')).toBeTruthy();
});
