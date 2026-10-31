/* What's already saved that looks like what's being typed: the same words, one inside the other, or a slip of the keyboard. */
const norm = (s: string) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const SMALL = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'call', 'buy', 'get', 'make', 'add', 'pay']);
const tokens = (s: string) => norm(s).split(' ').filter((t) => t.length > 2 && !SMALL.has(t));

/** How many single-letter changes between two strings, giving up (Infinity) past `max`. */
function edits(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return Infinity;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let least = i;
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (row[j] < least) least = row[j];
    }
    if (least > max) return Infinity;
    prev = row;
  }
  return prev[b.length];
}

/** The rows most like `text`, closest first: the same text, then one inside the other, then a likely typo, then shared words. */
export function similarTo<T>(text: string, rows: T[], nameOf: (r: T) => string, max = 5): T[] {
  const q = norm(text);
  if (q.length < 3) return [];
  const qt = tokens(text), slack = q.length >= 9 ? 3 : q.length >= 5 ? 2 : 0;
  const hits: { r: T; score: number }[] = [];
  for (const r of rows) {
    const n = norm(nameOf(r));
    if (!n) continue;
    let score = 0;
    if (n === q) score = 4;
    else if (n.includes(q) || (n.length >= 4 && q.includes(n))) score = 3;
    else if (slack && edits(q, n, slack) <= slack) score = 2;
    else if (qt.length) {
      const nt = new Set(tokens(n)), same = qt.filter((t) => nt.has(t)).length;
      if (same && same / qt.length >= 0.5) score = same / qt.length;
    }
    if (score) hits.push({ r, score });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, max).map((h) => h.r);
}
