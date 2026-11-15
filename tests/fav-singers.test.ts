// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  mus: [{ id: 1, title: 'Tum Hi Ho', artist: 'Arijit Singh' }, { id: 2, title: 'Kesariya', artist: 'arijit singh' }, { id: 3, title: 'Brown Munde', artist: 'AP Dhillon' }],
  sing: [{ id: 9, name: 'Arijit Singh', rank: 1 }],
  nm: [{ id: 5, name: 'AP Dhillon', photo: { url: 'https://example.com/ap.jpg' } }],
};
const added: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => added.push([k, r]), del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🎤 Fav Music has a Fav singers tab: each with their songs; ＋ adds the singers of your songs (with their Figures photo)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-sing', 'table');
  const { Music } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Music)); });
  const tab = [...el.querySelectorAll('.sub button')].find((b) => /Fav singers \(1\)/.test(b.textContent || '')) as HTMLButtonElement;
  expect(tab).toBeTruthy();
  await act(async () => { tab.click(); });
  const row = [...el.querySelectorAll('tbody tr')].find((tr) => /Arijit Singh/.test(tr.textContent || ''))!;
  expect(row.textContent).toContain('2');
  expect(row.textContent).toContain('Tum Hi Ho');
  const more = [...el.querySelectorAll('button')].find((b) => /Add the 1 singer from your songs/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { more.click(); });
  expect(added).toEqual([['sing', expect.objectContaining({ name: 'AP Dhillon', photo: { url: 'https://example.com/ap.jpg' } })]]);
});
