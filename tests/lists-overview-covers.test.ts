// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: {}, covers: { 'lists:plc': { id: 'c1', url: 'https://example.com/places.jpg' } } }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🖼️ Lists › Overview cards show each list page’s cover photo', async () => {
  const { ListsOverview } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ListsOverview)); });
  const card = [...el.querySelectorAll('.hc')].find((c) => /Places/.test(c.textContent || '')) as HTMLElement;
  expect((card.querySelector('img.hc-cover') as HTMLImageElement)?.src).toBe('https://example.com/places.jpg');
  const ideas = [...el.querySelectorAll('.hc')].find((c) => /Ideas/.test(c.textContent || '')) as HTMLElement;
  expect(ideas.querySelector('img.hc-cover')).toBeNull();
});

it('ℹ️ Lists › Overview has an info switch: off, just covers and titles', async () => {
  localStorage.removeItem('lifemgr-noinfo-listsov');
  const { ListsOverview } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ListsOverview)); });
  const card = () => [...el.querySelectorAll('.hc')].find((c) => /Places/.test(c.textContent || '')) as HTMLElement;
  expect(card().querySelectorAll('.row').length).toBeGreaterThan(0);
  await act(async () => { (el.querySelector('.info-tog') as HTMLButtonElement).click(); });
  expect(card().querySelectorAll('.row').length).toBe(0);
  expect(card().querySelector('img.hc-cover')).not.toBeNull();
});
