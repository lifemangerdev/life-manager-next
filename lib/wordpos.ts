/* A word's part of speech, worked out on this device with no lookups, so a long list takes seconds. It's a best guess: the form lets you change it. */
import nlp from 'compromise';

const KINDS = ['Noun', 'Verb', 'Adjective', 'Adverb'] as const;

export function guessPos(text: string): string {
  const w = String(text || '').trim();
  if (!w || /^https?:|^www\.|\.(com|org|in|io|ai|co|net)\b/i.test(w)) return 'Other';
  // "Mercury (planet)", "Ramp (company)": the name of something
  if (/^[^(]+\(/.test(w)) return 'Noun';
  if (!/\p{Script=Latin}/u.test(w)) return 'Other';
  if (w.split(/\s+/).length > 6 || /[.?!:]["”]?$/.test(w)) return 'Phrase / Idiom';
  const terms: any[] = (nlp(w).json() as any[]).flatMap((s) => s.terms || []);
  const kind = (t: any) => KINDS.find((k) => t?.tags?.includes(k));
  if (!terms.length) return 'Other';
  if (terms.length === 1) return kind(terms[0]) || 'Other';
  // "ramp-up", "backward-looking": one word
  if (!/\s/.test(w)) return /-\w+(ing|ed)$/i.test(w) ? 'Adjective' : kind(terms[terms.length - 1]) || 'Noun';
  // "Kick the bucket" is a verb with its object; "Supply chain", "power dynamic" and "Cost of capital" name a thing
  const small = terms.some((t) => ['Determiner', 'Pronoun', 'Preposition'].some((g) => t.tags?.includes(g)));
  if (small && kind(terms[0]) === 'Verb') return 'Phrase / Idiom';
  return !small || kind(terms[terms.length - 1]) === 'Noun' ? 'Noun' : 'Phrase / Idiom';
}

/** Parts of speech for rows that have none, a batch at a time so the page stays usable: id → part of speech. */
export async function posFor(rows: { id: any; word?: string }[], stopped: () => boolean = () => false) {
  const out = new Map<any, string>();
  let next = 0;
  while (next < rows.length && !stopped()) {
    // Yield before the first batch as well, so the browser can paint the list.
    await new Promise((resolve) => setTimeout(resolve, 0));
    const deadline = performance.now() + 8;
    while (next < rows.length && !stopped() && performance.now() < deadline) {
      const row = rows[next++];
      out.set(row.id, guessPos(String(row.word || '')));
    }
  }
  return out;
}
