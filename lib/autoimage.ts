/**
 * A picture for a row saved without one, found by its name: Wikipedia's image for the best-matching article, else an
 * openly licensed photo from Openverse (the `hint`, e.g. a budget's category, keeps "Comb" from finding honeycomb).
 * Only the name (and hint) is sent; nothing else from the row. Returns an image URL, or null when nothing fits.
 */
const withTimeout = async (url: string, ms = 6000) => {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal }); return r.ok ? await r.json() : null; } catch { return null; } finally { clearTimeout(t); }
};

async function fromWikipedia(q: string, exactOnly = false): Promise<string | null> {
  const api = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=pageimages&piprop=thumbnail&pithumbsize=640&redirects=1';
  // the article with exactly this title first, then (unless exactOnly) the best search match
  const exact = await withTimeout(`${api}&titles=${encodeURIComponent(q)}`);
  const page = (d: any) => Object.values(d?.query?.pages || {}).find((p: any) => p?.thumbnail?.source) as any;
  const hit = page(exact) || (exactOnly ? null : page(await withTimeout(`${api}&generator=search&gsrlimit=1&gsrsearch=${encodeURIComponent(q)}`)));
  return hit?.thumbnail?.source || null;
}

async function fromOpenverse(q: string): Promise<string | null> {
  const d = await withTimeout(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=5&mature=false`);
  const r = (d?.results || []).find((x: any) => x?.url && /^https:/.test(x.thumbnail || x.url));
  return r ? r.thumbnail || r.url : null;
}

/**
 * `concept` (a word, e.g. "Serendipity" meaning "finding good things by chance"): a photo matching the word and its meaning
 * comes first, then only an article titled exactly the word (a loose search finds people and places, not the idea).
 */
export async function findImage(name: string, hint = '', concept = false): Promise<string | null> {
  const q = String(name || '').trim();
  if (q.length < 2) return null;
  if (concept) return (await fromOpenverse(hint ? `${q} ${hint}` : q)) || (await fromWikipedia(q, true)) || (hint ? await fromOpenverse(q) : null);
  return (await fromWikipedia(q)) || (await fromOpenverse(hint ? `${q} ${hint}` : q));
}
