// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { EditLock } from '@/components/EditLock';
import { isEditLocked } from '@/lib/editLock';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
it('remembers the lock, protects form edits and allows browsing', async () => {
  const host = document.body.appendChild(document.createElement('main'));
  host.id = 'main-content';
  host.innerHTML = '<div></div><form><input><input type="search"><button type="button">Delete</button></form><button role="tab">Gallery</button>';
  const root = createRoot(host.firstElementChild!);
  const toggle = () => host.querySelector<HTMLButtonElement>('[data-edit-lock]')!;
  const allowed = (selector: string, type: string) => host.querySelector(selector)!.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
  try {
    await act(async () => root.render(h(EditLock)));
    await act(async () => toggle().click());
    expect(isEditLocked()).toBe(true);
    await act(async () => {
      expect(allowed('input', 'beforeinput')).toBe(false);
      expect(allowed('form', 'submit')).toBe(false);
      expect(allowed('form button', 'click')).toBe(false);
      expect(allowed('[type="search"]', 'beforeinput')).toBe(true);
      expect(allowed('[role="tab"]', 'click')).toBe(true);
    });
    await act(async () => root.render(null));
    await act(async () => root.render(h(EditLock)));
    expect(toggle().textContent).toContain('Unlock editing');
    await act(async () => {
      localStorage.removeItem('lifemgr-edit-locked');
      window.dispatchEvent(new StorageEvent('storage', { key: 'lifemgr-edit-locked' }));
    });
    expect(toggle().textContent).toContain('Lock editing');
    expect(allowed('input', 'beforeinput')).toBe(true);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.clear();
  }
});
