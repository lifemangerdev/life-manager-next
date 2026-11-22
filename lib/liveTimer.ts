/*
 * ⏱️ The running timer as a live notification (Android app): what it shows, from the running timer (S.ttRun).
 * Settings › ⏱️ Timer in the notification bar turns it off.
 */
export const liveTimerOn = (prof: any) => prof?.liveTimer !== 'off';
/** the notification for a running timer: its task, its category, when it started, and its planned end (0: none, or past) */
export function liveTimerNote(run: any, now = Date.now()): { title: string; text: string; start: number; end: number } | null {
  if (!run || !run.start) return null;
  const start = new Date(run.start).getTime();
  if (!Number.isFinite(start)) return null;
  const end = +run.plan > 0 ? start + +run.plan * 60000 : 0;
  const cat = String(run.cat || '').trim();
  return { title: `⏱️ ${String(run.task || 'Timer').trim() || 'Timer'}`, text: [cat && cat !== 'Other' ? cat : '', end > now ? `${+run.plan} min planned` : end ? `${+run.plan} min planned · over time` : ''].filter(Boolean).join(' · ') || 'Timer running', start, end: end > now ? end : 0 };
}
