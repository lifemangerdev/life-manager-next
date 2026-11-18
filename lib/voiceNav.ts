/**
 * 🧭 Spoken page commands ("open expenses", "go to the habit tracker", "show me my notes page"): which sidebar page
 * they mean, from its name, its tab's name or both ("finance budget"). Anything else is a question for Ask.
 */
import { NAV } from './config';

export type PageHit = { tab: string; sub: string; label: string };

const norm = (s: string) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\b(the|my|page|tab|screen|section|please)\b/g, ' ').replace(/\s+/g, ' ').trim();

/** "open X" / "go to X" / "show (me) X" / "take me to X" / "navigate to X" → X; anything else → null. */
export function navTarget(text: string): string | null {
  const m = /^\s*(?:please\s+)?(?:open|go\s+to|goto|show(?:\s+me)?|take\s+me\s+to|navigate\s+to|switch\s+to)\s+(.+?)[\s.!?]*$/i.exec(String(text || ''));
  const t = m ? norm(m[1]) : '';
  return t || null;
}

/** The sidebar page best matching `want` (exact name, then name starting with it, then every word found), or null. */
export function findPage(want: string): PageHit | null {
  const q = norm(want);
  if (!q) return null;
  const cands: { tab: string; sub: string; label: string; names: string[] }[] = [];
  NAV.forEach((n) => {
    const first = n.subs[0]?.k || 'x';
    cands.push({ tab: n.k, sub: first, label: n.t, names: [norm(n.t)] });
    if (n.subs.length > 1) n.subs.forEach((s) => cands.push({ tab: n.k, sub: s.k, label: `${n.t} › ${s.t}`, names: [norm(s.t), norm(`${n.t} ${s.t}`)] }));
  });
  const words = q.split(' ');
  const score = (name: string) => (name === q ? 100 : name.startsWith(q) ? 80 : q.startsWith(name) && name.length > 2 ? 60 : words.every((w) => name.includes(w)) ? 40 : name.includes(q) ? 30 : 0);
  let best: (typeof cands)[0] | null = null, top = 0;
  for (const c of cands) {
    const s = Math.max(...c.names.map(score)) - (c.sub === 'overview' || c.sub === 'ov' ? 1 : 0);
    if (s > top) { top = s; best = c; }
  }
  return best && top > 0 ? { tab: best.tab, sub: best.sub, label: best.label } : null;
}
