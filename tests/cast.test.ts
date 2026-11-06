// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

it('📺 Cast shows how to mirror this screen to a TV (casting the link is refused by design)', async () => {
  const { CastButton } = await import('@/components/CastButton');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(CastButton)); });
  await act(async () => { (el.querySelector('button') as HTMLElement).click(); });
  const text = document.body.textContent || '';
  expect(text).toContain('Cast tab');
  expect(text).toContain('Screen cast');
  expect(text).toContain('refused to connect');
  await act(async () => { root.unmount(); });
});
