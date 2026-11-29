import { Capacitor } from '@capacitor/core';

export const DND_KEYS = { mobile: 'dndMobile', web: 'dndWeb' } as const;
type DndPlatform = keyof typeof DND_KEYS;

/** Installed mobile app and browser each use their own setting, falling back to the old shared setting. */
export function dndOn(prof: any, platform: DndPlatform = Capacitor.isNativePlatform() ? 'mobile' : 'web') {
  return (prof?.[DND_KEYS[platform]] ?? prof?.dnd) === 'on';
}

export function dndPatch(target: DndPlatform | 'all', on: boolean) {
  const value = on ? 'on' : 'off';
  return target === 'all' ? { dnd: value, dndMobile: value, dndWeb: value } : { [DND_KEYS[target]]: value };
}

/** Whether a time falls in daily hours, which can run past midnight. */
export function inHours(start?: string, end?: string, now = new Date()) {
  if (!start || !end) return false;
  const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const at = now.getHours() * 60 + now.getMinutes(), from = mins(start), to = mins(end);
  return from <= to ? at >= from && at < to : at >= from || at < to;
}

/** 🌓 Settings' mode "By time of day": dark through the evening and night, from when you set (7 pm to 6 am at first). */
export const DARK_FROM = '19:00', DARK_TO = '06:00';
export const themeNow = (prof: any, now = new Date()) => {
  const mode = prof?.mode || 'light';
  return mode === 'time' ? (inHours(prof.darkFrom || DARK_FROM, prof.darkTo || DARK_TO, now) ? 'dark' : 'light') : mode;
};

/** The other of light and dark, from what's showing now (Auto included). */
export const flippedTheme = (prof: any, systemDark: boolean, now = new Date()) => {
  const t = themeNow(prof, now);
  return t === 'dark' || (t === 'auto' && systemDark) ? 'light' : 'dark';
};
