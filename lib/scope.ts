'use client';
/** 🗂️ All · 👤 Personal · 💼 Work: the switch at the top of the sidebar, remembered on this device (see Scope in config). */
import { useSyncExternalStore } from 'react';
import type { Scope } from './config';

const KEY = 'lifemgr-scope';
const subs = new Set<() => void>();
let locked: Scope | null = null;
/** 💼 Work access stays on one side, without touching this device's own choice. */
export const lockScope = (s: Scope | null) => { locked = s; subs.forEach((f) => f()); };
const read = (): Scope => {
  if (locked) return locked;
  try { const v = localStorage.getItem(KEY); return v === 'life' || v === 'work' ? v : 'all'; } catch { return 'all'; }
};
/** Locked to one side (a shared work-only view): the other side's rows mustn't even be counted. */
export const scopeLocked = () => !!locked;
export const setScope = (s: Scope) => {
  try { localStorage.setItem(KEY, s); } catch {}
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useScope = (): Scope => useSyncExternalStore(subscribe, read, () => 'all');
