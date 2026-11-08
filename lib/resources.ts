/* When a book, film, course or video was finished, so a day's journal can show it. Music has no status: a song counts on the day it's added. */
const DONE: Record<string, string> = { bk: 'Finished', mv: 'Watched', dcm: 'Watched', crs: 'Completed', video: 'Watched', blog: 'Read' };
/** A row with its finish date kept up to date; one it can't say about is returned as it is. */
export function withFinishDate(k: string, before: any, after: any, today: string) {
  const done = DONE[k];
  if (!done) return after;
  const now = after.status === done, was = before?.status === done;
  if (now && !was && !after.doneOn) return { ...after, doneOn: today };
  if (!now && was && after.doneOn) return { ...after, doneOn: '' };
  return after;
}
const SECTIONS: [string, string][] = [['bk', '📖 Books'], ['video', '▶️ Videos'], ['crs', '🎓 Courses'], ['mus', '🎵 Music'], ['dcm', '📽️ Documentaries'], ['mv', '🎬 Movies'], ['pod', '🎙️ Podcasts'], ['blog', '📰 Blogs']];
/** What was finished on a date, by kind. */
export const finishedOn = (date: string, list: (k: string) => any[]) => SECTIONS.map(([k, label]) => ({
  k, label, names: list(k).filter((r: any) => (k === 'mus' ? String(r.created || '').slice(0, 10) : String(r.doneOn || '')) === date).map((r: any) => String(r.title || 'Untitled')),
})).filter((x) => x.names.length);
