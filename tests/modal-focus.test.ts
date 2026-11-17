// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { ModalFocus } from '@/components/ModalFocus';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
it('traps Tab in the top modal and restores its opener on close', async () => {
  const host = document.createElement('div'); document.body.append(host);
  const opener = document.createElement('button'); document.body.append(opener); opener.focus();
  const root = createRoot(host);
  await act(async () => { root.render(h(ModalFocus)); });
  const dialog = document.createElement('div'); dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true'); dialog.innerHTML = '<button>First</button><button>Last</button>';
  await act(async () => { document.body.append(dialog); await Promise.resolve(); });
  const buttons = dialog.querySelectorAll('button');
  expect(document.activeElement).toBe(buttons[0]);
  buttons[1].focus();
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
  expect(document.activeElement).toBe(buttons[0]);
  await act(async () => { dialog.remove(); await Promise.resolve(); });
  expect(document.activeElement).toBe(opener);
  await act(async () => { root.unmount(); });
  host.remove(); opener.remove();
});
