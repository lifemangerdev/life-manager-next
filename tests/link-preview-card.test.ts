// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const patched: any[] = [];
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {} }, list: () => [], patch: (...a: any[]) => patched.push(a), add() {}, setKey() {} }) }));
vi.mock('@/lib/youtube', async (o) => ({ ...(await o<any>()), linkPreview: vi.fn(async () => ({ title: 'Intro to SQL', image: 'https://x.test/c.jpg', site: 'Coursera', lang: '', hours: 0 })), ytInfo: vi.fn(async () => ({ title: 'Lesson 1', author: 'Ann' })) }));

it('🔗 a course link shows a preview card, fetched once and kept on the row', async () => {
  const { LinkPreviewCard } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  const row: any = { id: 5, title: 'Module 1', url: 'https://coursera.org/learn/sql' };
  await act(async () => { root.render(h(LinkPreviewCard, { url: row.url, k: 'video', row })); });
  await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  expect(patched[0]).toEqual(['video', 5, { pv: { url: row.url, title: 'Intro to SQL', image: 'https://x.test/c.jpg', site: 'Coursera' } }]);
  // kept on the row: shown without asking again
  row.pv = patched[0][2].pv;
  await act(async () => { root.render(h(LinkPreviewCard, { url: row.url, k: 'video', row: { ...row } })); });
  expect(el.querySelector('.lpv img')?.getAttribute('src')).toBe('https://x.test/c.jpg');
  expect(el.textContent).toContain('Intro to SQL'); expect(el.textContent).toContain('Coursera');
  expect(patched).toHaveLength(1);
  // YouTube: its own thumbnail and title
  await act(async () => { root.render(h(LinkPreviewCard, { url: 'https://youtu.be/dQw4w9WgXcQ', k: 'video', row: { id: 6 } })); });
  await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  expect(patched[1][2].pv).toMatchObject({ title: 'Lesson 1', image: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg', site: 'YouTube · Ann' });
});
