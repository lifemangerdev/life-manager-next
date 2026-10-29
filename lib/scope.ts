'use client';
/** 🗂️ All · 👤 Personal · 💼 Work: the switch at the top of the sidebar, remembered on this device (see Scope in config). */
import { useSyncExternalStore } from 'react';
import type { Scope } from './config';

const KEY = 'lifemgr-scope';
const subs = new Set<() => void>();
const read = (): Scope => {
  try { const v = localStorage.getItem(KEY); return v === 'life' || v === 'work' ? v : 'all'; } catch { return 'all'; }
};
export const setScope = (s: Scope) => {
  try { localStorage.setItem(KEY, s); } catch {}
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useScope = (): Scope => useSyncExternalStore(subscribe, read, () => 'all');
