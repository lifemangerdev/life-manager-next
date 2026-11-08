import { expect, it } from 'vitest';
import { C } from '@/lib/config';
import { budFamily, familySpent } from '@/components/pages/finance';

const buds = [
  { id: 1, name: 'Car' },
  { id: 2, name: 'Car washing', relOf: '1' },
  { id: 3, name: 'Dashcam', relOf: '1' },
  { id: 4, name: 'Dashcam (white)', varOf: '3' },
  { id: 5, name: 'Car (red)', varOf: '1' },
  { id: 6, name: 'Dashcam SD card', relOf: '3' },
  { id: 7, name: 'Groceries' },
];
const exps = [
  { id: 1, bud: 1, amt: 500000, date: '2025-01-01' },
  { id: 2, bud: 2, amt: 300, date: '2026-11-01' }, { id: 3, bud: 2, amt: 300, date: '2026-10-01' },
  { id: 4, bud: 4, amt: 4000, date: '2026-06-01' },
  { id: 5, bud: 5, amt: 1000, date: '2026-02-01' },
  { id: 6, bud: 6, amt: 800, date: '2026-06-02' },
  { id: 7, bud: 7, amt: 2000, date: '2026-11-02' },
];

it('a budget item can be a child of another, its parent (Car washing, Dashcam → Car)', () => {
  const f = C.bud.f.find((x) => x.n === 'relOf')!;
  expect(f).toMatchObject({ t: 'ref', ref: 'bud', l: 'Parent item' });
  expect(C.bud.sections![0][1]).toContain('relOf');
});

it('the car\'s family: itself, its variations, its child items, and theirs', () => {
  expect(budFamily(buds[0], buds).sort()).toEqual(['1', '2', '3', '4', '5', '6']);
});

it('all spent on the car with its child items, and on each of them', () => {
  const s = familySpent(buds[0], exps, buds);
  expect(s.total).toBe(500000 + 600 + 4000 + 1000 + 800);
  expect(s.own).toBe(501000); // the car and its red variation
  expect(s.related.map((x) => [x.b.name, x.s])).toEqual([['Car washing', 600], ['Dashcam', 4800]]);
});
