import { NAV, Scope } from './config';
export const DEFAULT_FAVORITES = ['home:x', 'goals:x', 'habits:x', 'fin:exp', 'notes:x'];
export function navigationFavorites(saved: unknown, scope: Scope) {
  const keys = Array.isArray(saved) ? saved.filter((x): x is string => typeof x === 'string') : DEFAULT_FAVORITES;
  return [...new Set(keys)].slice(0, 7).flatMap((key) => {
    const [tab, sub] = key.split(':');
    const section = NAV.find((n) => n.k === tab);
    const page = section?.subs.find((s) => s.k === sub);
    if (!section || !page || (section.scope && scope !== 'all' && section.scope !== scope) || (page.scope && scope !== 'all' && page.scope !== scope)) return [];
    return [{ key, tab, sub, icon: section.i, label: section.subs.length > 1 ? page.t : section.t }];
  });
}
