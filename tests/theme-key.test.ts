// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { flippedTheme } from '@/lib/dnd';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const setKey = vi.fn();
const store: any = { S: { prof: { mode: 'light', accent: 'green' } }, setKey };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('flips from whatever is showing', () => {
  expect(flippedTheme({ mode: 'light' }, false)).toBe('dark');
  expect(flippedTheme({ mode: 'dark' }, false)).toBe('light');
  expect(flippedTheme({ mode: 'auto' }, true)).toBe('light');
  expect(flippedTheme({ mode: 'auto' }, false)).toBe('dark');
  expect(flippedTheme({ mode: 'time' }, false, new Date('2026-11-02T22:00:00'))).toBe('light');
  expect(flippedTheme({}, false)).toBe('dark');
});

it('D switches, but not while typing or in a pop-up', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { useTheme } = await import('@/components/Shell');
  const Probe = () => { useTheme(); return h('input'); };
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Probe)); });
  el.querySelector('input')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'd', bubbles: true }));
  expect(setKey).not.toHaveBeenCalled();
  const bg = document.createElement('div'); bg.className = 'modal-bg'; document.body.append(bg);
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }));
  expect(setKey).not.toHaveBeenCalled();
  bg.remove();
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }));
  expect(setKey.mock.calls[0][1]).toMatchObject({ mode: 'dark', accent: 'green' });
  await act(async () => { root.unmount(); });
});
