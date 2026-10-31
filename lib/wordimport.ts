/* Words from a pasted list or a text file, one a line: section headings, one-letter slips and repeats are left out. */
export const IMPORT_TAG = 'Imported';

/** The new words in `text`: none that are already in `have` (capitals don't count), or repeated in the text. */
export function parseWords(text: string, have: string[] = []) {
  const seen = new Set(have.map((w) => String(w || '').trim().toLowerCase()));
  const words: string[] = [];
  let repeats = 0;
  for (const raw of text.split(/\r?\n/)) {
    const w = raw.replace(/\s+/g, ' ').trim();
    if (w.length < 2 || /^#{1,6} /.test(w)) continue;
    const key = w.toLowerCase();
    if (seen.has(key)) { repeats++; continue; }
    seen.add(key);
    words.push(w);
  }
  return { words, repeats };
}

/** Rows for the Words list, kept small because the whole list is saved together. No cover search for them (picTried); the id gives the added date. */
export function wordRows(words: string[], taken: (number | string)[], now = Date.now()) {
  const used = new Set(taken.map(String));
  let id = now - words.length - 1;
  return words.map((word) => {
    while (used.has(String(id))) id--;
    used.add(String(id));
    return { id: id++, word, status: 'Not started', tags: [IMPORT_TAG], picTried: true };
  });
}

/** Imported words never edited since: what ↩ Remove takes away. */
export const untouchedImports = (r: any) => !r.edited && !r.html && !r.meaning && [].concat(r.tags || []).includes(IMPORT_TAG as never);
