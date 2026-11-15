// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { mus: [{ id: 1, title: 'Tum Hi Ho', love: true, tags: ['rainy day'] }, { id: 2, title: 'Kesariya' }] };
const patches: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch: (k: string, id: any, ch: any) => patches.push([k, id, ch]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🎵 songs have ❤️ love (click the heart by the name; a filter) and tags', async () => {
  expect(C.mus.f.find((f) => f.n === 'love')).toMatchObject({ t: 'checkbox', filter: true });
  expect(C.mus.f.find((f) => f.n === 'tags')).toMatchObject({ t: 'tags', filter: true });
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-mus', 'table');
  const { Music } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Music)); });
  expect(el.querySelector('button[aria-label="Unlove Tum Hi Ho"]')?.textContent).toBe('❤️');
  const heart = el.querySelector('button[aria-label="Love Kesariya"]') as HTMLButtonElement;
  expect(heart.textContent).toBe('🤍');
  await act(async () => { heart.click(); });
  expect(patches).toEqual([['mus', 2, { love: true }]]);
});
