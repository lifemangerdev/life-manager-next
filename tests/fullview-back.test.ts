// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { FullView } from '@/components/ui';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

it('◀ Back closes an opened page (the top one only)', async () => {
  const outer = vi.fn(), inner = vi.fn();
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  // a page opened, then one opened from it
  await act(async () => { root.render(h(FullView, { title: 'Outer', onClose: outer, children: 'x' })); });
  await act(async () => { root.render(h(FullView, { title: 'Outer', onClose: outer, children: h(FullView, { title: 'Inner', onClose: inner, children: 'x' }) })); });
  expect(history.state?.lmView).toBeTruthy();
  await act(async () => { history.back(); await new Promise((r) => setTimeout(r, 50)); });
  expect(inner).toHaveBeenCalledTimes(1); expect(outer).not.toHaveBeenCalled();
});
