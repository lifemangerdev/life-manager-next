import { NAV, type Scope } from './config';

/** "🏢 Owala's Kitchen" → "owalas-kitchen". */
export const slugify = (s: string) => s.toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');

/** A page's address: / for Overview, /diet for a page on its own, /finance/budget for one of several. */
export function routePath(tab: string, sub: string, scope?: 'all' | 'life' | 'work') {
  const n = NAV.find((x) => x.k === tab);
  const prefix = scope && scope !== 'all' ? `/${scope === 'life' ? 'personal' : 'work'}` : '';
  if (!n || n.k === 'home') return prefix || '/';
  if (n.subs.length < 2) return `${prefix}/${slugify(n.t)}`;
  const s = n.subs.find((x) => x.k === sub) || n.subs[0];
  const path = `/${slugify(n.t)}/${slugify(s.t)}`;
  return `${prefix}${path}`;
}

// addresses from before a page was renamed still open it
const OLD_NAMES: Record<string, string> = { habits: 'habit-tracker', goals: 'vision-and-goals', 'goals-and-todo': 'vision-and-goals', todo: 'vision-and-goals', 'time-tracker': 'time-logger' };
// and tabs: Relationships › Contacts is now My Contacts, Not Met is Figures
const OLD_LOGGER_PATH = 'lists/activity-and-achievements-logger';
const OLD_SUBS: Record<string, string> = { [OLD_LOGGER_PATH]: 'activity-failures-achievements-logger', 'relationships/contacts': 'my-contacts', 'relationships/not-met': 'figures', 'lists/clothing': 'grooming', 'study/educational-institutes': 'formal-educational-institutes' };
const subSlug = (page: string, sub: string) => OLD_SUBS[`${page}/${sub}`] || sub;
// and pages moved to another section: Lists › Quotes is Study › Quotes now
// 🗓️ Schedule is one page now: the old Current / Ideal schedule addresses open it
const MOVED: Record<string, { tab: string; sub: string }> = { 'lists/quotes': { tab: 'study', sub: 'qt' }, 'schedule/current-schedule': { tab: 'sched', sub: 'ideal' }, 'schedule/ideal-schedule': { tab: 'sched', sub: 'ideal' } };

/** The page an address means; null when it isn't one. */
export function parseRoute(path: string, search = ''): { tab: string; sub: string } | null {
  const parts = path.split('/').filter(Boolean);
  const scoped = parts[0] === 'personal' || parts[0] === 'all' || (parts[0] === 'work' && parts.length > 1);
  if (scoped) parts.shift();
  const [named, b, ...rest] = parts;
  let parsed: { tab: string; sub: string } | null = null;
  if (!named) return { tab: 'home', sub: 'x' };
  const a = OLD_NAMES[named] || named;
  if (b && MOVED[`${a}/${b}`] && !rest.length) return MOVED[`${a}/${b}`];
  const n = NAV.find((x) => slugify(x.t) === a);
  if (n && !rest.length) {
    if (!b) {
      const legacyPlaceLogger = n.k === 'places' && new URLSearchParams(search).get('tab') === 'place-logger';
      parsed = { tab: n.k, sub: legacyPlaceLogger ? 'plog' : n.subs[0].k };
    } else {
      const s = n.subs.find((x) => slugify(x.t) === subSlug(a, b));
      if (s) parsed = { tab: n.k, sub: s.k };
    }
  }
  if (parsed?.tab === 'rel' && parsed.sub === 'contacts' && new URLSearchParams(search).get('tab') === 'people-logger') {
    return { tab: 'rel', sub: 'peopleLog' };
  }
  if (parsed || !scoped) return parsed;

  // "Work" is also a legacy top-level page, so fall back to interpreting /work/job literally.
  const legacy = path.split('/').filter(Boolean);
  const [legacyNamed, legacySub, ...legacyRest] = legacy;
  const legacyNav = NAV.find((x) => slugify(x.t) === (OLD_NAMES[legacyNamed] || legacyNamed));
  if (!legacyNav || legacyRest.length) return null;
  if (!legacySub) return { tab: legacyNav.k, sub: legacyNav.subs[0].k };
  const legacyItem = legacyNav.subs.find((x) => slugify(x.t) === subSlug(slugify(legacyNav.t), legacySub));
  return legacyItem ? { tab: legacyNav.k, sub: legacyItem.k } : null;
}

/** A saved startup tab must still exist and be available in the current mode. */
export function startupTabRoute(value: unknown, scope: Scope = 'all') {
  if (typeof value !== 'string') return null;
  const [tab, sub, extra] = value.split(':');
  if (!sub || extra !== undefined) return null;
  const section = NAV.find((item) => item.k === tab);
  const page = section?.subs.find((item) => item.k === sub);
  if (!section || !page || page.hideIn === scope) return null;
  if (scope !== 'all' && ((section.scope && section.scope !== scope) || (page.scope && page.scope !== scope))) return null;
  return { tab, sub };
}

export function openingRoute(pathname: string, search: string, recent: { tab?: unknown; sub?: unknown } | null, startupTab: unknown, scope: Scope) {
  const named = pathname === '/' ? null : parseRoute(pathname, search);
  if (named) return named;
  const remembered = NAV.find((item) => item.k === recent?.tab);
  if (remembered) {
    return { tab: remembered.k, sub: remembered.subs.find((page) => page.k === recent?.sub)?.k ?? remembered.subs[0].k };
  }
  return startupTabRoute(startupTab, scope) ?? { tab: 'home', sub: 'x' };
}

export function parseRouteScope(path: string): 'all' | 'life' | 'work' | null {
  const parts = path.split('/').filter(Boolean);
  const scope = parts[0];
  if (scope === 'personal') return 'life';
  if (scope === 'work' && parts.length > 1) return 'work';
  if (scope === 'all') return 'all';
  return null;
}

/** Every page's address parts, for building them ahead of time. */
export const allRoutes = () => [...NAV.filter((n) => n.k !== 'home').flatMap((n) => {
  const top = [slugify(n.t)];
  return n.subs.length < 2 ? [top] : [top, ...n.subs.map((s) => [slugify(n.t), slugify(s.t)])];
}), ...['', 'personal', 'work'].map((scope) => [scope, ...OLD_LOGGER_PATH.split('/')].filter(Boolean)), ...Object.keys(OLD_NAMES).map((x) => [x]), ['personal', 'places'], ['work', 'places'], ['personal', 'time-tracker'], ['work', 'time-tracker'], ...['personal', 'work'].flatMap((scope) =>
  NAV.filter((n) => n.k !== 'home').flatMap((n) =>
    n.subs.length < 2
      ? [[scope, slugify(n.t)]]
      : n.subs.map((s) => [scope, slugify(n.t), slugify(s.t)])
  )
)];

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
