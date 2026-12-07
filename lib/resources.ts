/* When a book, film, course or video was finished, so a day's journal can show it. Music has no status: a song counts on the day it's added. */
const DONE: Record<string, string> = { bk: 'Finished', mv: 'Watched', dcm: 'Watched', crs: 'Completed', video: 'Watched', blog: 'Read', word: 'Mastered' };
/** A row with its finish date kept up to date; one it can't say about is returned as it is. */
export function withFinishDate(k: string, before: any, beforeAfter: any, today: string) {
  const after = withOverdueSince(k, before, beforeAfter, today);
  const done = DONE[k];
  if (!done) return after;
  const now = after.status === done, was = before?.status === done;
  if (now && !was && !after.doneOn) return { ...after, doneOn: today };
  if (!now && was && after.doneOn) return { ...after, doneOn: '' };
  return after;
}
/** ⚠️ A to-do / goal moved off a deadline that had already passed keeps when it first fell overdue (`overdueSince`). */
const DUE_OF: Record<string, string> = { todo: 'due', goal: 'by' };
export function withOverdueSince(k: string, before: any, after: any, today: string) {
  const f = DUE_OF[k];
  if (!f || !before) return after;
  const was = String(before[f] || ''), now = String(after[f] || '');
  if (was && was < today && now !== was && after.status !== 'Completed' && !after.done) return { ...after, overdueSince: before.overdueSince || was };
  return after;
}
/** ⚠️ "Overdue since N days" for a rescheduled one ('' when it never was, or is done). */
export function overdueSinceText(r: any, today: string) {
  if (!r?.overdueSince || r.status === 'Completed' || r.done) return '';
  const days = Math.round((new Date(today + 'T12:00').getTime() - new Date(String(r.overdueSince) + 'T12:00').getTime()) / 864e5);
  return days > 0 ? `Overdue since ${days} day${days === 1 ? '' : 's'}` : '';
}
const SECTIONS: [string, string][] = [['bk', '📖 Books'], ['video', '▶️ Videos'], ['crs', '🎓 Courses'], ['mus', '🎵 Music'], ['dcm', '📽️ Documentaries'], ['mv', '🎬 Movies'], ['pod', '🎙️ Podcasts'], ['blog', '📰 Blogs']];
/** What was finished on a date, by kind. */
export const finishedOn = (date: string, list: (k: string) => any[]) => SECTIONS.map(([k, label]) => ({
  k, label, names: list(k).filter((r: any) => (k === 'mus' ? String(r.created || '').slice(0, 10) : String(r.doneOn || '')) === date).map((r: any) => String(r.title || 'Untitled')),
})).filter((x) => x.names.length);
