'use client';
import { useEffect } from 'react';
/** Keep keyboard focus in the top dialog and return it to its opener. */
export function ModalFocus() {
  useEffect(() => {
    const stack: { dialog: HTMLElement; previous: HTMLElement | null }[] = [];
    const controls = (dialog: HTMLElement) => [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter((el) => !el.closest('[hidden], [inert]') && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden');
    const update = () => {
      while (stack.length && !stack.at(-1)!.dialog.isConnected) {
        const entry = stack.pop()!;
        if (entry.previous?.isConnected) entry.previous.focus();
      }
      const dialogs = [...document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]')];
      const dialog = dialogs.at(-1);
      if (!dialog || stack.at(-1)?.dialog === dialog) return;
      const previous = document.activeElement as HTMLElement | null;
      stack.push({ dialog, previous });
      if (!dialog.contains(previous)) {
        const first = controls(dialog)[0];
        if (first) first.focus(); else { dialog.tabIndex = -1; dialog.focus(); }
      }
    };
    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true });
    update();
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const dialog = stack.at(-1)?.dialog;
      if (!dialog?.isConnected) return;
      const elements = controls(dialog), first = elements[0], last = elements.at(-1);
      if (!first) { e.preventDefault(); dialog.focus(); return; }
      if (!dialog.contains(document.activeElement) || (e.shiftKey ? document.activeElement === first : document.activeElement === last)) { e.preventDefault(); (e.shiftKey ? last : first)?.focus(); }
    };
    document.addEventListener('keydown', key, true);
    return () => { observer.disconnect(); document.removeEventListener('keydown', key, true); };
  }, []);
  return null;
}
