// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { readFileSync } from 'fs';
import { expect, it, vi } from 'vitest';
import { parseCapture } from '@/lib/capture';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const add = vi.fn();
const store: any = { S: { prof: {} }, list: () => [], add, patch() {}, setKey() {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/components/pages/lists', () => ({ linkDetails: () => Promise.resolve({}) }));

it('blog posts are captured as Blogs: by site, or with blog: / article:', () => {
  expect(parseCapture('https://medium.com/@a/how-to-think-123', '2026-11-08').kind).toBe('blog');
  expect(parseCapture('Great read https://x.substack.com/p/hello', '2026-11-08').kind).toBe('blog');
  expect(parseCapture('blog: On writing well', '2026-11-08').kind).toBe('blog');
  expect(parseCapture('article: Why sleep', '2026-11-08').kind).toBe('blog');
  expect(parseCapture('web series: The Bear', '2026-11-08')).toMatchObject({ kind: 'wser', text: 'The Bear' });
  // still: a YouTube link is a video
  expect(parseCapture('https://www.youtube.com/watch?v=abc', '2026-11-08').kind).toBe('video');
});

it('the extension opens Quick capture filled in (/?capture=…&popup=1); saving closes its window', async () => {
  window.history.replaceState(null, '', '/?capture=' + encodeURIComponent('Paul Graham essay https://paulgraham.com/start.html') + '&popup=1');
  const close = vi.spyOn(window, 'close').mockImplementation(() => {});
  const { QuickCapture } = await import('@/components/QuickCapture');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(QuickCapture, { go() {} })); });
  const box = el.querySelector('.qc input') as HTMLInputElement;
  expect(box.value).toBe('Paul Graham essay https://paulgraham.com/start.html');
  // a page of no particular kind: something to read
  expect(el.querySelector('.qc-kinds [aria-checked="true"]')?.textContent).toBe('📰 Blog');
  // the address is tidied, so a reload doesn't capture it again
  expect(window.location.search).toBe('');
  vi.useFakeTimers();
  await act(async () => { (el.querySelector('.qc') as HTMLFormElement).requestSubmit(); });
  expect(add.mock.calls[0][0]).toBe('blog');
  expect(add.mock.calls[0][1]).toMatchObject({ title: 'Paul Graham essay', url: 'https://paulgraham.com/start.html', status: 'To read' });
  await act(async () => { vi.advanceTimersByTime(1000); });
  expect(close).toHaveBeenCalled();
  vi.useRealTimers();
  await act(async () => { root.unmount(); });
});

it('a word sent with kind=word goes to Words', async () => {
  add.mockClear();
  window.history.replaceState(null, '', '/?capture=serendipity&kind=word&popup=1');
  const { QuickCapture } = await import('@/components/QuickCapture');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(QuickCapture, { go() {} })); });
  expect(el.querySelector('.qc-kinds [aria-checked="true"]')?.textContent).toBe('🔤 Word');
  await act(async () => { (el.querySelector('.qc') as HTMLFormElement).requestSubmit(); });
  expect(add.mock.calls[0][0]).toBe('word'); expect(String(add.mock.calls[0][1].word).toLowerCase()).toBe('serendipity');
  await act(async () => { root.unmount(); });
});

it('the extension: a toolbar button and right-click items for words, notes, links, videos and pages', () => {
  const m = JSON.parse(readFileSync('extension/manifest.json', 'utf8'));
  expect(m.manifest_version).toBe(3);
  expect(m.permissions).toEqual(expect.arrayContaining(['contextMenus', 'storage']));
  const bg = readFileSync('extension/background.js', 'utf8');
  for (const id of ['word', 'sel', 'note', 'video', 'link', 'page']) expect(bg).toContain(`id: '${id}'`);
  expect(bg).toContain("popup: '1'");
});
