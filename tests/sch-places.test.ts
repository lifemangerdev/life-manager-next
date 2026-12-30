import { expect, it } from 'vitest';
import { C, placesOf, placeTitle } from '@/lib/config';

const data: Record<string, any[]> = { plc: [{ id: 1, title: 'Gym' }, { id: 2, title: 'Park' }], room: [{ id: 5, name: 'Bedroom', plc: 9 }], sect: [] };
const list = (k: string) => data[k] || [];

it('📍 a schedule activity can be at several places (one saved before stays one)', () => {
  for (const k of ['sch', 'schi', 'scho', 'scha', 'schs', 'schos', 'schsn', 'scht', 'hab']) expect(C[k].f.find((f) => f.n === 'plc')).toMatchObject({ t: 'ref', many: true, addNew: 'place' });
  expect(placesOf(['1', 2])).toEqual(['1', '2']);
  expect(placesOf('1')).toEqual(['1']);
  expect(placesOf('')).toEqual([]);
  expect(placeTitle(list, ['1', '2'])).toBe('Gym, Park');
  expect(placeTitle(list, '2')).toBe('Park');
  expect(placeTitle(list, ['room:5'])).toBe('🛏️ Bedroom');
});

it('📍 several places read comma-separated', () => {
  expect(placeTitle(list, ['1', '2', 'room:5'])).toBe('Gym, Park, 🛏️ Bedroom');
});
