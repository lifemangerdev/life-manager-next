import { expect, it } from 'vitest';
import { askPhotos } from '@/lib/askPhotos';

const data: Record<string, any[]> = {
  bud: [
    { id: 1, name: 'Denim Jacket', photo: { id: 'a1' } },
    { id: 2, name: 'Jacket', photo: { id: 'a2' } },
    { id: 3, name: 'Denim Jeans (Straight fit)', photo: { url: 'https://x/y.jpg' } },
    { id: 4, name: 'Formal Pant' }, // no photo
    { id: 5, name: 'Tank Top', photo: { id: 'a5' }, arch: true }, // archived
  ],
};
const list = (k: string) => data[k] || [];

it('🖼️ Ask answers show the photos of the saved things they name, in order, longest name winning', () => {
  const text = '👔 Casual:\n- Top: Denim Jacket\n- Bottom: Denim Jeans (Straight fit)\nFormal: Formal Pant\nWorkout: Tank Top';
  expect(askPhotos(text, list).map((p) => p.name)).toEqual(['Denim Jacket', 'Denim Jeans (Straight fit)']);
  expect(askPhotos('nothing here', list)).toEqual([]);
  expect(askPhotos('a JACKET for rain', list).map((p) => p.id)).toEqual(['2']);
});

it('🎨 an item’s colour variations show too; a colour the answer names picks that one', () => {
  const d: Record<string, any[]> = { bud: [
    { id: 1, name: 'Denim Jacket', color: ['Blue'], photo: { id: 'b' } },
    { id: 2, name: 'Denim Jacket', varOf: 1, color: ['Teal'], photo: { id: 't' } },
    { id: 3, varOf: 1, color: 'Black', photo: { id: 'k' } }, // no name of its own: the item's
  ] };
  const l = (k: string) => d[k] || [];
  expect(askPhotos('Top: Denim Jacket', l).map((p) => p.id)).toEqual(['1', '2', '3']);
  expect(askPhotos('Top: Denim Jacket (Teal)', l).map((p) => [p.id, p.color])).toEqual([['2', 'Teal']]);
});
