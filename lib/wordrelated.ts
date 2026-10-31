/* The other words with this word in them: Psychology → Neuropsychology, Positive psychology. */

/** The word without what's in brackets: "Ramp (company)" → "Ramp". */
const bare = (w: string) => String(w || '').replace(/\s*\(.*$/, '').trim().toLowerCase();

/** Words containing this one, capitals aside, those starting with it first and then A to Z. Archived words are left out. */
export function wordsContaining<T extends { id: any; word?: string; arch?: boolean }>(word: string, rows: T[]): T[] {
  const needle = bare(word);
  if (needle.length < 2) return [];
  const self = String(word || '').trim().toLowerCase();
  const order = new Intl.Collator();
  const low = (r: T) => String(r.word || '').toLowerCase();
  return rows
    .filter((r) => !r.arch && low(r).trim() !== self && low(r).includes(needle))
    .sort((a, b) => Number(low(b).startsWith(needle)) - Number(low(a).startsWith(needle)) || order.compare(low(a), low(b)));
}
