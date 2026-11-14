import { expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { budgetPhoto } from '@/components/pages/health';

it("a food that's a budget item gives its photo (by name, any case; archived or photo-less items don't)", () => {
  const bud = [{ id: 1, name: 'Greek Yogurt', photo: { id: 'p1' } }, { id: 2, name: 'Oats' }, { id: 3, name: 'Old milk', photo: { id: 'p3' }, arch: true }];
  const list = (k: string) => (k === 'bud' ? bud : []);
  expect(budgetPhoto(list, ' greek yogurt ')).toEqual({ id: 'p1' });
  expect(budgetPhoto(list, 'Oats')).toBeUndefined();
  expect(budgetPhoto(list, 'Old milk')).toBeUndefined();
  expect(budgetPhoto(list, '')).toBeUndefined();
});

it('the Food logger copies it onto a meal without a photo, and onto a new dish', () => {
  const src = readFileSync('components/pages/health.tsx', 'utf8');
  expect(src).toContain("const pic = foodsOf(r).map((n) => budgetPhoto(list, n)).find(Boolean);");
  expect(src).toContain("if (pic) patch('meal', r.id, { photo: await copyAtt(pic, `meal-${r.id}-photo`) });");
  expect(src).toContain("...(pic ? { photo: await copyAtt(pic, `dish-${id}-photo`) } : {})");
});
