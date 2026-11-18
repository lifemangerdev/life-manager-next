/**
 * 🖼️ The photos to show under an ✨ Ask answer: every saved row (a Budget item, book, contact, place…) whose name the
 * answer mentions, with its photo or cover. Names are matched as whole words, ignoring case and punctuation; a name
 * inside a longer one that also matched ("Jacket" in "Denim Jacket") is left out.
 */
import { C } from './config';

export type AskPhoto = { key: string; id: string; name: string; att: any };

const norm = (s: string) => ` ${String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
const attOf = (v: any) => (Array.isArray(v) ? v[0] : v);

export function askPhotos(text: string, list: (k: string) => any[], max = 24): AskPhoto[] {
  const t = norm(text);
  if (t.trim().length < 3) return [];
  const hits: (AskPhoto & { at: number; n: string })[] = [];
  const seen = new Set<string>();
  for (const [k, c] of Object.entries(C)) {
    const pf = c.f.find((f: any) => f.t === 'file' && f.img);
    if (!pf) continue;
    const nf = c.name || c.f.find((f: any) => !f.t || f.t === 'text' || f.t === 'combo')?.n || 'name';
    for (const r of list(k) || []) {
      const att = attOf(r?.[pf.n]);
      if (!att || !(att.url || att.id) || r.arch) continue;
      const n = norm(r[nf]);
      if (n.trim().length < 4 || seen.has(n)) continue;
      const at = t.indexOf(n);
      if (at < 0) continue;
      seen.add(n);
      hits.push({ key: k, id: String(r.id), name: String(r[nf]), att, at, n });
    }
  }
  return hits
    .filter((h) => !hits.some((o) => o !== h && o.n.length > h.n.length && o.n.includes(h.n)))
    .sort((a, b) => a.at - b.at)
    .slice(0, max)
    .map(({ key, id, name, att }) => ({ key, id, name, att }));
}
