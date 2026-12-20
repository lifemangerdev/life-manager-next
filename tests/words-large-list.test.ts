// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows = Array.from({ length: 750 }, (_, index) => ({ id: index + 1, word: index === 749 ? 'Exact word' : 'Word ' + index, parent: index < 749 ? String(750) : '', pos: 'Noun', picTried: true, status: 'Learning' }));
vi.mock('@/lib/store', async (original) => ({
  ...(await original<object>()),
  useStore: () => ({ S: {}, list: (key: string) => key === 'word' ? rows : key === 'wtpl' ? [{ id: 1 }] : [], patch() {}, setKey() {} }),
}));
it('limits rendered words while searching the full list', async () => {
  const { Words } = await import('@/components/pages/lists');
  localStorage.setItem('lifemgr-viewreset-word', 'gallery-1');
  localStorage.setItem('lifemgr-view-word', 'table');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  await act(async () => root.render(h(Words)));
  expect(host.querySelectorAll('tbody tr')).toHaveLength(50);
  expect(host.textContent).toContain('Showing 50 of 750');
  const input = host.querySelector<HTMLInputElement>('input[type="search"]')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Exact word');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(host.querySelectorAll('tbody tr')).toHaveLength(50);
  expect(host.textContent).toContain('Showing 50 of 750');
  await act(async () => [...host.querySelectorAll('button')].find((button) => button.textContent === 'Show more')!.click());
  expect(host.querySelectorAll('tbody tr')).toHaveLength(100);
  await act(async () => [...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Hierarchy'))!.click());
  expect(host.querySelectorAll('.wt-row')).toHaveLength(50);
  expect(host.querySelector('.wt-row')?.textContent).toContain('Exact word');
  await act(async () => [...host.querySelectorAll('button')].find((button) => button.textContent === 'Show more')!.click());
  expect(host.querySelectorAll('.wt-row')).toHaveLength(100);
  await act(async () => root.unmount());
  host.remove();
});
