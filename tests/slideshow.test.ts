// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useFullSrc: (p: any) => (p ? p.url : ''), useStore: () => ({ S: { prof: {} }, list: () => [] }) }));

it('▶ the slideshow steps through the photos on its own, and by hand', async () => {
  vi.useFakeTimers();
  const { Slideshow } = await import('@/components/pages/photos');
  const photos = [1, 2, 3].map((n) => ({ id: n, url: `https://x.test/${n}.jpg`, caption: `Photo ${n}`, date: '2026-11-20' }));
  const close = vi.fn();
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Slideshow, { photos, start: 1, onClose: close })); });
  const src = () => (el.querySelector('.slide-img') as HTMLImageElement).getAttribute('src');
  expect(src()).toBe('https://x.test/2.jpg');
  expect(el.querySelector('.slide-n')?.textContent).toBe('2 / 3');
  await act(async () => { vi.advanceTimersByTime(5000); });
  expect(src()).toBe('https://x.test/3.jpg');
  await act(async () => { (el.querySelector('[aria-label="Next photo"]') as HTMLButtonElement).click(); });
  expect(src()).toBe('https://x.test/1.jpg'); // wraps round
  await act(async () => { (el.querySelector('[aria-label="Pause"]') as HTMLButtonElement).click(); });
  await act(async () => { vi.advanceTimersByTime(20000); });
  expect(src()).toBe('https://x.test/1.jpg'); // paused
  await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
  expect(close).toHaveBeenCalled();
  vi.useRealTimers();
});
