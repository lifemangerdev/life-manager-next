import { describe, expect, it } from 'vitest';
import { NAV } from '@/lib/config';
import { allRoutes, parseRoute, routePath, slugify } from '@/lib/slug';

describe('addresses', () => {
  it('make readable slugs', () => {
    expect(slugify("🏢 Owala's Kitchen")).toBe('owalas-kitchen');
    expect(slugify('🗓️ Meal planner')).toBe('meal-planner');
  });
  it('every page has its own, and comes back to the same page', () => {
    const seen = new Set<string>();
    for (const n of NAV) for (const s of n.subs) {
      const p = routePath(n.k, s.k);
      expect(p).toMatch(/^\/[a-z0-9\-\/]*$/);
      expect(seen.has(p), p).toBe(false);
      seen.add(p);
      expect(parseRoute(p)).toEqual({ tab: n.k, sub: s.k });
    }
  });
  it('uses the Time Logger address and keeps old Time Tracker bookmarks working', () => {
    expect(routePath('timer', 'x')).toBe('/time-logger');
    for (const prefix of [[], ['personal'], ['work']]) {
      const oldRoute = [...prefix, 'time-tracker'];
      expect(allRoutes()).toContainEqual(oldRoute);
      expect(parseRoute('/' + oldRoute.join('/'))).toEqual({ tab: 'timer', sub: 'x' });
    }
  });
  it('do not clash with the other pages, and unknown ones mean nothing', () => {
    const tops = allRoutes().map((r) => r[0]);
    for (const x of ['landing', 'shared', 'api', 'download']) expect(tops).not.toContain(x);
    expect(parseRoute('/nope')).toBeNull();
    expect(parseRoute('/')).toEqual({ tab: 'home', sub: 'x' });
  });
});
