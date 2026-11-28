// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  schi: [{ id: 1, title: 'Morning routine', from: '05:00', photo: { url: 'https://example.com/morning.jpg' }, sub: [{ t: 'Brush teeth' }, { t: 'Stretch' }] }, { id: 2, title: 'Stretch', from: '18:00' }],
  hab: [],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/components/ui', async (o) => ({ ...(await o<any>()), useScopedList: () => (k: string) => data[k] || [] }));

it('each activity says whether it is a main activity, a sub-activity, or both', async () => {
  const { ActivityList } = await import('@/components/pages/activities');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ActivityList)); });
  const badge = (n: string) => [...el.querySelectorAll('.actlist li')].find((li) => li.querySelector('b')!.textContent === n)!.querySelector('.act-level')!.textContent;
  expect(badge('Morning routine')).toBe('🧩 Main activity');
  expect(badge('Brush teeth')).toBe('↳ Sub-activity');
  expect(badge('Stretch')).toBe('🧩 Main + ↳ Sub');
  expect(el.querySelector('.actlist img.logo')).toBeTruthy();
  const gallery = [...el.querySelectorAll('button')].find((button) => button.textContent?.includes('Gallery'))!;
  await act(async () => gallery.click());
  expect(el.querySelector('.cgrid[data-k="activity"] img.cph.fit')?.getAttribute('src')).toBe('https://example.com/morning.jpg');
});
