// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { PlaceLogger } from '@/components/pages/placeLogger';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const visits = [{ id: 1, place: 'Library', date: '2026-11-30' }];
vi.mock('@/lib/store', async (original) => ({
  ...(await original<any>()),
  useStore: () => ({
    S: { prof: {}, me: {} }, list: (key: string) => key === 'plog' ? visits : [],
    add() {}, del() {}, patch() {}, setKey() {}, vault: 'off',
  }),
}));

it.each([false, true])('opens Place logger in List view when mobile is %s, then remembers a new choice', async (mobile) => {
  vi.stubGlobal('matchMedia', () => ({ matches: mobile, addEventListener() {}, removeEventListener() {} }));
  localStorage.clear();
  localStorage.setItem('lifemgr-view-plog', 'table');
  localStorage.setItem('lifemgr-view-m-plog', 'gallery');

  const host = document.createElement('div');
  document.body.append(host);
  let root = createRoot(host);
  const viewButton = (label: string) => [...host.querySelectorAll<HTMLButtonElement>('[aria-label="View"] button')]
    .find((button) => button.textContent?.includes(label));
  try {
    await act(async () => root.render(createElement(PlaceLogger)));
    expect(viewButton('List')?.getAttribute('aria-pressed')).toBe('true');
    expect(host.querySelector('.lines')?.textContent).toContain('Library');
    await act(async () => viewButton('Table')?.click());
    await act(async () => root.unmount());
    root = createRoot(host);
    await act(async () => root.render(createElement(PlaceLogger)));
    expect(viewButton('Table')?.getAttribute('aria-pressed')).toBe('true');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
