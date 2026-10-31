// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: {}, list: () => [], add() {}, patch() {}, setKey() {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('opens over a sheet you are writing in, and Esc takes you back to it with the sheet still open', async () => {
  const { QuickCapture } = await import('@/components/QuickCapture');
  const sheetEsc = vi.fn();
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') sheetEsc(); });
  const ed = document.createElement('div'); ed.contentEditable = 'true'; ed.tabIndex = 0; ed.textContent = 'notes'; document.body.append(ed); ed.focus();
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(QuickCapture, { go() {} })); });
  await act(async () => { (el.querySelector('.qc-fab') as HTMLElement).click(); });
  expect(el.querySelector('.qc input')).toBe(document.activeElement);
  await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
  expect(el.querySelector('.qc')).toBeNull();
  expect(sheetEsc).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(ed);
});
