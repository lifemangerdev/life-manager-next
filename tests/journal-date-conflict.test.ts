// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Journal } from '@/components/pages/planner';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const entries: { id: number; date: string; html: string; photo?: { id: string } }[] = [
  { id: 1, date: '2026-11-20', html: '<p>First entry</p>' },
  { id: 2, date: '2026-11-20', html: '<p>Second entry</p>' },
  { id: 3, date: '2026-11-21', html: '<p>Following day</p>' },
];
const patch = vi.fn();
const del = vi.fn();
vi.mock('@/lib/store', async (original) => ({
  ...(await original<any>()),
  useStore: () => ({
    S: { prof: {}, me: {} }, list: (key: string) => key === 'jr' ? entries : [],
    add() {}, del, patch, transaction: (action: () => void) => action(), setKey() {}, vault: 'off',
  }),
}));

it('saves an existing entry on a shared date and opens the target for an occupied date change', async () => {
  localStorage.clear();
  patch.mockClear();
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const editButtons = () => host.querySelectorAll<HTMLButtonElement>('.jh button[title="Edit"]');
  try {
    await act(async () => root.render(createElement(Journal)));
    await act(async () => editButtons()[1].click());
    const editor = host.querySelector<HTMLElement>('.modal [contenteditable]')!;
    editor.innerHTML = '<p>Updated second entry</p>';
    await act(async () => host.querySelector<HTMLFormElement>('.modal form')!.requestSubmit());
    expect(patch).toHaveBeenCalledWith('jr', 2, expect.objectContaining({
      date: '2026-11-20', html: expect.stringContaining('<p>Updated second entry</p>'),
    }));

    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Close full page view"]')!.click());
    await act(async () => editButtons()[1].click());
    const date = host.querySelector<HTMLInputElement>('.modal input[name="date"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(date, '2026-11-21');
      date.dispatchEvent(new Event('input', { bubbles: true }));
      date.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(host.querySelector('.modal [role="alert"]')?.textContent).toContain('An entry already exists');
    const save = host.querySelector<HTMLButtonElement>('.modal button.btn:last-child')!;
    expect(save.disabled).toBe(true);
    await act(async () => host.querySelector<HTMLFormElement>('.modal form')!.requestSubmit());
    expect(patch).toHaveBeenCalledTimes(1);

    const open = [...host.querySelectorAll<HTMLButtonElement>('.modal button')]
      .find((button) => button.textContent?.includes('open existing entry'))!;
    await act(async () => open.click());
    expect(host.querySelector('.modal')).toBeNull();
    expect(host.querySelector('[aria-label="Full page view"]')?.textContent).toContain('Following day');
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it('merges a duplicate date into one entry while retaining the writing and photos', async () => {
  patch.mockClear();
  del.mockClear();
  entries[0].photo = { id: 'first-photo' };
  entries[1].photo = { id: 'second-photo' };
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(createElement(Journal)));
    const merge = [...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Merge entries for'))!;
    await act(async () => merge.click());
    expect(patch).toHaveBeenCalledWith('jr', 2, expect.objectContaining({
      html: expect.stringMatching(/Second entry.*First entry/),
      photo: { id: 'second-photo' },
      pics: [{ id: 'first-photo' }],
    }));
    expect(del).toHaveBeenCalledExactlyOnceWith('jr', 1);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
