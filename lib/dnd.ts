/** Do not disturb (Settings › Reminders): on until turned off, or during daily quiet hours, which can run past midnight. */
export function dndOn(prof: any, now = new Date()) {
  if (prof?.dnd === 'on') return true;
  return inHours(prof?.dndFrom, prof?.dndTo, now);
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
