import { NAV } from './config';

/** "🏢 Owala's Kitchen" → "owalas-kitchen". */
export const slugify = (s: string) => s.toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');

/** A page's address: / for Overview, /diet for a page on its own, /finance/budget for one of several. */
export function routePath(tab: string, sub: string) {
  const n = NAV.find((x) => x.k === tab);
  if (!n || n.k === 'home') return '/';
  if (n.subs.length < 2) return `/${slugify(n.t)}`;
  const s = n.subs.find((x) => x.k === sub) || n.subs[0];
  return `/${slugify(n.t)}/${slugify(s.t)}`;
}

// addresses from before a page was renamed still open it
const OLD_NAMES: Record<string, string> = { habits: 'habit-tracker' };

/** The page an address means; null when it isn't one. */
export function parseRoute(path: string): { tab: string; sub: string } | null {
  const [named, b, ...rest] = path.split('/').filter(Boolean);
  if (!named) return { tab: 'home', sub: 'x' };
  const a = OLD_NAMES[named] || named;
  const n = NAV.find((x) => slugify(x.t) === a);
  if (!n || rest.length) return null;
  if (!b) return { tab: n.k, sub: n.subs[0].k };
  const s = n.subs.find((x) => slugify(x.t) === b);
  return s ? { tab: n.k, sub: s.k } : null;
}

/** Every page's address parts, for building them ahead of time. */
export const allRoutes = () => [...NAV.filter((n) => n.k !== 'home').flatMap((n) => {
  const top = [slugify(n.t)];
  return n.subs.length < 2 ? [top] : [top, ...n.subs.map((s) => [slugify(n.t), slugify(s.t)])];
}), ...Object.keys(OLD_NAMES).map((x) => [x])];

/** The tab in the address (`tab`, or `tab2` for tabs inside tabs). */
export const tabInUrl = (param: string) => (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get(param) || '');
/** Puts a tab in the address, so it can be linked to and Back returns to the one before. */
export function setTabInUrl(param: string, slug: string) {
  const q = new URLSearchParams(location.search);
  if (q.get(param) === slug) return;
  q.set(param, slug);
  if (param === 'tab') q.delete('tab2');
  history.pushState(null, '', `${location.pathname}?${q}`);
}
