// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

it('📺 Cast opens Chrome’s TV picker where it can, and the ways to mirror the screen where it can’t', async () => {
  const { CastButton } = await import('@/components/CastButton');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  // no Presentation API (e.g. Safari or the app): the ways
  await act(async () => { root.render(h(CastButton)); });
  await act(async () => { (el.querySelector('button') as HTMLElement).click(); });
  expect(document.body.textContent).toContain('Screen cast');
  await act(async () => { root.unmount(); });
  // Chrome: its picker
  const start = vi.fn().mockResolvedValue({});
  (window as any).PresentationRequest = vi.fn(function (this: any) { this.start = start; });
  const el2 = document.createElement('div'); document.body.append(el2);
  const root2 = createRoot(el2);
  await act(async () => { root2.render(h(CastButton)); });
  await act(async () => { (el2.querySelector('button') as HTMLElement).click(); });
  expect(start).toHaveBeenCalled();
  expect((window as any).PresentationRequest).toHaveBeenCalledWith([window.location.href]);
  await act(async () => { root2.unmount(); });
  delete (window as any).PresentationRequest;
});
