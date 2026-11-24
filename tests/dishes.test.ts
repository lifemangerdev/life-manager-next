import { describe, expect, it } from 'vitest';
import { foodsOf, newDishes, planDishes, planLines, planSlotMacros, renameInPlan, seedDishes } from '@/lib/dishes';
import { upgrade } from '@/lib/upgrade';

describe('dishes', () => {
  it('reads a plan box line by line', () => {
    expect(planLines(' Poha \n\nTea')).toEqual(['Poha', 'Tea']);
    expect(planDishes({ Mon: { lunch: 'Dal\nRice' }, Tue: { dinner: 'Roti' } })).toEqual(['Dal', 'Rice', 'Roti']);
  });
  it('only adds what is new, ignoring case', () => {
    expect(newDishes(['poha', 'Dal', 'dal ', ''], [{ name: 'Poha' }])).toEqual(['Dal']);
  });
  it('renames complete dish names and preserves explicit plan joins', () => {
    expect(renameInPlan({ Mon: { lunch: 'Dal\nDal fry' } }, 'dal', 'Dal tadka')).toEqual({ Mon: { lunch: 'Dal tadka\nAND\nDal fry' } });
  });
  it('starts from what was logged and planned, once', () => {
    const raw = { meal: [{ food: 'Poha', cal: 300 }], mealPlan: { Mon: { lunch: 'Dal' } } };
    expect(seedDishes(raw, 1).map((d) => [d.name, (d as any).cal])).toEqual([['Poha', 300], ['Dal', undefined]]);
    const one = upgrade({ ...raw });
    expect(one.dish.map((d: any) => d.name)).toEqual(['Poha', 'Dal']);
    expect(upgrade({ ...one, dish: [] }).dish).toEqual([]);
  });
});

describe('fasting', () => {
  it('stays in the plan but is not a dish', () => {
    expect(newDishes(['Fasting', 'fast', 'Skip', 'Fasting chaat', 'Poha'], [])).toEqual(['Fasting chaat', 'Poha']);
    expect(seedDishes({ mealPlan: { Mon: { lunch: 'Fasting\nFruit' } } }, 1).map((d) => d.name)).toEqual(['Fruit']);
  });
  it('leaves the Dishes list if it got in', () => {
    expect(upgrade({ dish: [{ id: 1, name: 'Fasting' }, { id: 2, name: 'Poha' }] }).dish.map((d: any) => d.name)).toEqual(['Poha']);
  });
});

describe('a logged meal', () => {
  it('reads old single names and new lists alike', () => {
    expect(foodsOf({ food: 'Poha' })).toEqual(['Poha']);
    expect(foodsOf({ food: ['Dal', ' Rice '] })).toEqual(['Dal', 'Rice']);
    expect(foodsOf({})).toEqual([]);
    expect(seedDishes({ meal: [{ food: ['Dal', 'Rice'], cal: 500 }] }, 1).map((d: any) => [d.name, d.cal])).toEqual([['Dal', undefined], ['Rice', undefined]]);
  });
});

describe('Snack', () => {
  it('becomes the planner heading', () => {
    const out = upgrade({ meal: [{ id: 1, meal: 'Snack' }, { id: 2, meal: 'Lunch' }], dish: [{ id: 3, name: 'Chai', mtype: ['Snack', 'Breakfast'] }] });
    expect(out.meal.map((m: any) => m.meal)).toEqual(['Afternoon ~ Evening mid', 'Lunch']);
    expect(out.dish[0].mtype).toEqual(['Afternoon ~ Evening mid', 'Breakfast']);
  });
});

it('totals planned dish macros and shows ranges for OR alternatives', () => {
  const profile = planSlotMacros(
    [{ pro: 12 }, { pro: 18 }, { ingr: ['bud:1@50'], fat: 0 }],
    ['OR', 'AND'],
    [{ id: 1, nPer: 100, nPro: 20 }],
  );
  expect(profile.find(({ key }) => key === 'pro')).toMatchObject({ min: 22, max: 28 });
  expect(profile.find(({ key }) => key === 'fat')).toMatchObject({ min: null, max: null });
  expect(planSlotMacros([{ fat: 0 }], [], []).find(({ key }) => key === 'fat')).toMatchObject({ min: 0, max: 0 });
});
