'use client';
import { useSyncExternalStore } from 'react';

const key = 'lifemgr-edit-locked';
const changed = 'lifemgr:edit-lock';
let fallback = false;

let memoryOnly = false;
export function isEditLocked() {
  if (memoryOnly) return fallback;
  if (typeof window === 'undefined') return false;
  try { return localStorage.getItem(key) === '1'; } catch { return fallback; }
}

export function setEditingLocked(locked: boolean) {
  fallback = locked;
  try { localStorage.setItem(key, locked ? '1' : '0'); memoryOnly = false; } catch {
    // Storage can be full even when reading still works.
    memoryOnly = true;
  }
  window.dispatchEvent(new Event(changed));
}


function subscribe(refresh: () => void) {
  const sync = (event: StorageEvent) => {
    if (event.key === key || event.key === null) { memoryOnly = false; refresh(); }
  };
  window.addEventListener('storage', sync);
  window.addEventListener(changed, refresh);
  return () => {
    window.removeEventListener('storage', sync);
    window.removeEventListener(changed, refresh);
  };
}

export const useEditLock = () => useSyncExternalStore(subscribe, isEditLocked, () => false);

export function requireEditing() {
  if (isEditLocked()) throw new Error('Editing is locked. Unlock editing in the page header first.');
}
