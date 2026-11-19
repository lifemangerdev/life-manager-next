// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, covers: { 'study:bk': { url: 'https://x.test/books.jpg' }, 'study:mv': false } }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('📚 Study › Overview: each card has its page’s cover (yours, else the built-in one; none when hidden)', async () => {
  const { StudyOverview } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(StudyOverview)); });
  const card = (t: string) => [...el.querySelectorAll('.hc')].find((c) => c.querySelector('h3')?.textContent?.includes(t))!;
  expect(card('Books').querySelector('img.hc-cover')?.getAttribute('src')).toBe('https://x.test/books.jpg');
  expect(card('Courses').querySelector('.hc-cover-def .cover-def')).toBeTruthy();
  expect(card('Movies').querySelector('.hc-cover')).toBeNull();
});
