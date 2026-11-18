/**
 * 🖼️ The photos to show under an ✨ Ask answer: every saved row (a Budget item, book, contact, place…) whose name the
 * answer mentions, with its photo or cover. Names are matched as whole words, ignoring case and punctuation; a name
 * inside a longer one that also matched ("Jacket" in "Denim Jacket") is left out.
 * 🎨 A Budget item's variations (the same jacket in teal…) share its name: each shows too, with its colour; when the
 * answer names a colour, only the variations in that colour are shown.
 */
import { C } from './config';

export type AskPhoto = { key: string; id: string; name: string; att: any; color?: string };

const norm = (s: string) => ` ${String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
const attOf = (v: any) => (Array.isArray(v) ? v[0] : v);
const colorsOf = (v: any): string[] => (Array.isArray(v) ? v : String(v || '').split(',')).map((x: any) => String(x).trim()).filter(Boolean);

export function askPhotos(text: string, list: (k: string) => any[], max = 24): AskPhoto[] {
  const t = norm(text);
  if (t.trim().length < 3) return [];
  type Hit = AskPhoto & { at: number; n: string };
  const hits: Hit[] = [];
  const seen = new Set<string>();
  for (const [k, c] of Object.entries(C)) {
    const pf = c.f.find((f: any) => f.t === 'file' && f.img);
    if (!pf) continue;
    const nf = c.name || c.f.find((f: any) => !f.t || f.t === 'text' || f.t === 'combo')?.n || 'name';
    const rows = list(k) || [];
    const byId = new Map(rows.map((r: any) => [String(r.id), r]));
    for (const r of rows) {
      const att = attOf(r?.[pf.n]);
      if (!att || !(att.url || att.id) || r.arch) continue;
      // a variation takes its item's name when it has none of its own
      const name = String(r[nf] || (r.varOf ? byId.get(String(r.varOf))?.[nf] : '') || '');
      const n = norm(name);
      const one = `${k}:${r.id}`;
      if (n.trim().length < 4 || seen.has(one)) continue;
      const at = t.indexOf(n);
      if (at < 0) continue;
      seen.add(one);
      const color = colorsOf(r.color).join(', ');
      hits.push({ key: k, id: String(r.id), name, att, at, n, ...(color ? { color } : {}) });
    }
  }
  // the same name more than once (an item and its variations): the ones in a colour the answer names, else all
  const named = (h: Hit) => !!h.color && colorsOf(h.color).some((x) => t.includes(norm(x)));
  const keep = hits.filter((h) => {
    if (hits.some((o) => o !== h && o.n.length > h.n.length && o.n.includes(h.n))) return false;
    const same = hits.filter((o) => o.key === h.key && o.n === h.n);
    return same.length < 2 || !same.some(named) || named(h);
  });
  return keep
    .sort((a, b) => a.at - b.at)
    .slice(0, max)
    .map(({ key, id, name, att, color }) => ({ key, id, name, att, ...(color ? { color } : {}) }));
}
