import { expect, it } from 'vitest';
import { C, NAV } from '@/lib/config';
import { placeOf, visitPatch, visitStats } from '@/lib/placeLog';
import { allRoutes, parseRoute, routePath } from '@/lib/slug';

it('📒 Place logger: a visit asks date, time, place (from any Places tab), why and with whom; not side, time or money', () => {
  const ns = C.plog.f.map((x) => x.n);
  expect(ns).toEqual(expect.arrayContaining(['date', 'time', 'place', 'why', 'with', 'photo', 'notes']));
  for (const n of ['dur', 'spent', 'share', 'biz']) expect(ns).not.toContain(n);
  const place = C.plog.f.find((x) => x.n === 'place')!;
  expect(place.from!.map(([k]) => k)).toEqual(expect.arrayContaining(['plc', 'bldg', 'mall', 'cowork']));
});

it('opens Places list and Place logger as separate pages and honors old logger links', () => {
  expect(NAV.find((section) => section.k === 'places')?.subs).toEqual([
    { k: 'x', t: 'Places list' },
    { k: 'plog', t: 'Place logger' },
  ]);
  expect(parseRoute('/places')).toEqual({ tab: 'places', sub: 'x' });
  for (const [scope, prefix] of [['life', '/personal'], ['work', '/work'], ['all', '']] as const) {
    const path = routePath('places', 'plog', scope);
    expect(path).toBe(`${prefix}/places/place-logger`);
    expect(parseRoute(path)).toEqual({ tab: 'places', sub: 'plog' });
    expect(parseRoute(`${prefix}/places`, '?tab=place-logger')).toEqual({ tab: 'places', sub: 'plog' });
    expect(allRoutes()).toContainEqual(`${prefix}/places`.split('/').filter(Boolean));
  }
});

it('📍 a visit finds its place in any tab and marks it Visited, moving first / last visit', () => {
  const data: Record<string, any[]> = { plc: [{ id: 1, title: 'Cyber Hub', first: '2026-05-01', lastv: '2026-10-01' }], mall: [{ id: 2, name: 'Ambience Mall', status: 'Visited' }] };
  const list = (k: string) => data[k] || [];
  expect(placeOf(list, ' cyber hub ')).toMatchObject({ k: 'plc', r: { id: 1 } });
  expect(placeOf(list, 'Ambience Mall')).toMatchObject({ k: 'mall' });
  expect(placeOf(list, 'Nowhere')).toBeNull();
  expect(visitPatch('plc', data.plc[0], '2026-11-24')).toEqual({ status: 'Visited', lastv: '2026-11-24' });
  expect(visitPatch('plc', data.plc[0], '2026-04-01')).toEqual({ status: 'Visited', first: '2026-04-01' });
  expect(visitPatch('mall', data.mall[0], '2026-11-24')).toEqual({});
});

it('🏪 a visit can be to an organization / vendor: its Office visited? is ticked, Visited on the latest visit', () => {
  expect(C.plog.f.find((x) => x.n === 'place')!.from!.map(([k]) => k)).toContain('ven');
  const data: Record<string, any[]> = { ven: [{ id: 3, name: 'Acme Pvt Ltd' }] };
  const list = (k: string) => data[k] || [];
  expect(placeOf(list, 'acme pvt ltd')).toMatchObject({ k: 'ven', r: { id: 3 } });
  expect(visitPatch('ven', data.ven[0], '2026-11-24')).toEqual({ offVis: 'on', offVisOn: '2026-11-24' });
  expect(visitPatch('ven', { offVis: 'on', offVisOn: '2026-11-30' }, '2026-11-24')).toEqual({});
});

it('📊 analytics count visits, days, places, new places, time and money in the period', () => {
  const visits = [
    { date: '2026-10-01', place: 'Cyber Hub' },
    { date: '2026-11-20', place: 'Cyber Hub', why: 'Meeting', dur: 60, spent: 500, share: 'Work' },
    { date: '2026-11-20', place: 'Ambience Mall', why: 'Shopping', dur: 30 },
    { date: '2026-11-22', place: 'Ambience Mall' },
  ];
  const s = visitStats(visits, '2026-11-01', '2026-11-24');
  expect(s.rows).toHaveLength(3);
  expect(s).toMatchObject({ days: 2, places: 2, newPlaces: 1, mins: 90, spent: 500 });
  expect(s.byPlace).toEqual({ 'Cyber Hub': 1, 'Ambience Mall': 2 });
  expect(s.byWhy).toEqual({ Meeting: 1, Shopping: 1, 'Not said': 1 });
  expect(s.bySide).toEqual({ Work: 1, Personal: 2 });
});
