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
  expect(store.setKey).toHaveBeenLastCalledWith('overviewScratchpad', notes);
  await act(async () => { root.unmount(); });
  root = createRoot(el);
  await act(async () => { root.render(h(Scratchpad)); });
  expect(el.querySelector('textarea')!.value).toBe(notes);
  await act(async () => { root.unmount(); }); el.remove();
});
