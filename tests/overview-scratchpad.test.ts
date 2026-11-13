// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: {}, setKey: vi.fn((k, value) => { store.S[k] = value; }) };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('saves multiline scratchpad notes and restores them when Overview is reopened', async () => {
  const { Scratchpad } = await import('@/components/pages/home');
  const el = document.createElement('div'); document.body.append(el);
  let root = createRoot(el);
  await act(async () => { root.render(h(Scratchpad)); });
  const input = el.querySelector('textarea')!;
  expect(input.value).toBe('');
  const notes = 'Call supplier\nIdea for tomorrow';
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input, notes);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  // typing doesn't save (or redraw the page) on every key…
  expect(store.setKey).not.toHaveBeenCalled();
  expect(input.value).toBe(notes);
  // …it saves on leaving the box (or after a pause)
  await act(async () => { input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
  expect(store.setKey).toHaveBeenLastCalledWith('overviewScratchpad', notes);
  await act(async () => { root.unmount(); });
  root = createRoot(el);
  await act(async () => { root.render(h(Scratchpad)); });
  expect(el.querySelector('textarea')!.value).toBe(notes);
  await act(async () => { root.unmount(); }); el.remove();
});

it('saves after a pause while typing, and on leaving the page', async () => {
  vi.useFakeTimers();
  store.S = {}; store.setKey.mockClear();
  const { Scratchpad } = await import('@/components/pages/home');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Scratchpad)); });
  const input = el.querySelector('textarea')!;
  const type = async (v: string) => act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input, v); input.dispatchEvent(new Event('input', { bubbles: true })); });
  await type('a'); await type('ab'); await type('abc');
  expect(store.setKey).not.toHaveBeenCalled();
  await act(async () => { vi.advanceTimersByTime(800); });
  expect(store.setKey).toHaveBeenCalledTimes(1);
  expect(store.setKey).toHaveBeenLastCalledWith('overviewScratchpad', 'abc');
  await type('abcd');
  await act(async () => { root.unmount(); });
  expect(store.setKey).toHaveBeenLastCalledWith('overviewScratchpad', 'abcd');
  el.remove();
  vi.useRealTimers();
});
