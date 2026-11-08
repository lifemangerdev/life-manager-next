// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { LockScreen, lockNow, lockPhoto } from '@/components/LockScreen';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const key = (k: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));

it('L opens the lock screen (a photo and the time); any key or a tap closes it; not while typing', async () => {
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(LockScreen)); });
  const lock = () => document.querySelector('.lockscr') as HTMLElement | null;
  expect(lock()).toBeNull();
  await act(async () => { key('l'); });
  expect(lock()).toBeTruthy();
  expect(lock()!.style.backgroundImage).toContain(lockPhoto());
  expect(lock()!.querySelector('.lock-time b')?.textContent).toMatch(/\d{1,2}:\d{2}/);
  await act(async () => { key('Shift'); });
  expect(lock()).toBeTruthy(); // a modifier alone doesn't close it
  await act(async () => { key('x'); });
  expect(lock()).toBeNull();
  // the 🔒 button, then a tap
  await act(async () => { lockNow(); });
  expect(lock()).toBeTruthy();
  await act(async () => { lock()!.click(); });
  expect(lock()).toBeNull();
  // typing an L in a box doesn't lock
  const box = document.createElement('input'); document.body.append(box); box.focus();
  await act(async () => { key('l'); });
  expect(lock()).toBeNull();
  await act(async () => { root.unmount(); });
});

it('the photo is the same all day and new each day', () => {
  expect(lockPhoto(new Date('2026-11-08T08:00:00Z'))).toBe(lockPhoto(new Date('2026-11-08T20:00:00Z')));
  expect(lockPhoto(new Date('2026-11-08T08:00:00Z'))).not.toBe(lockPhoto(new Date('2026-11-09T08:00:00Z')));
});
