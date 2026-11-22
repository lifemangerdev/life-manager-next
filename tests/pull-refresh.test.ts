// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('@capacitor/core', async (o) => ({ ...(await o<any>()), Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android' } }));

it('↻ a pull only starts at the top, outside pop-ups and scrolled boxes', async () => {
  const { canPull, pullDist, PULL_AT } = await import('@/lib/pullRefresh');
  document.body.innerHTML = '<div id="box"><p id="in">x</p></div>';
  expect(canPull(document.getElementById('in'))).toBe(true);
  (document.getElementById('box') as any).scrollTop = 40;
  Object.defineProperty(document.getElementById('box'), 'scrollTop', { value: 40 });
  expect(canPull(document.getElementById('in'))).toBe(false);
  document.body.innerHTML = '<div class="modal-bg"></div><p id="p">x</p>';
  expect(canPull(document.getElementById('p'))).toBe(false);
  expect(pullDist(0)).toBe(0);
  expect(pullDist(PULL_AT * 2)).toBe(PULL_AT);
  expect(pullDist(1000)).toBeLessThanOrEqual(110);
});

it('↻ pulling down far enough and letting go reloads the app', async () => {
  document.body.innerHTML = '';
  const reload = vi.fn();
  Object.defineProperty(window, 'location', { value: { ...window.location, reload }, writable: true });
  vi.useFakeTimers();
  const { PullRefresh } = await import('@/components/PullRefresh');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(PullRefresh)); });
  const touch = (type: string, y: number) => { const e: any = new Event(type); e.touches = type === 'touchend' ? [] : [{ clientX: 100, clientY: y }]; window.dispatchEvent(e); };
  await act(async () => { touch('touchstart', 100); touch('touchmove', 140); });
  expect(el.textContent).toContain('Pull to refresh');
  await act(async () => { touch('touchmove', 300); });
  expect(el.textContent).toContain('Release to refresh');
  await act(async () => { touch('touchend', 300); });
  expect(el.textContent).toContain('Refreshing');
  await act(async () => { vi.advanceTimersByTime(200); });
  expect(reload).toHaveBeenCalled();
  vi.useRealTimers();
});
