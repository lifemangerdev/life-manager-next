import { describe, expect, it } from 'vitest';
import { knownSubSteps } from '@/components/Crud';

describe('knownSubSteps', () => {
  const morning = [{ t: 'Brush teeth' }, { t: 'Toothpaste', s: 1, d: true }, { t: 'Floss', s: 1, x: 1 }, { t: 'Shower' }];
  it('copies the sub-steps a sub-activity has in another activity, without ticks', () => {
    expect(knownSubSteps('  brush   TEETH ', [{ t: 'brush teeth' }], [morning], 0)).toEqual([{ t: 'Toothpaste', s: 1 }, { t: 'Floss', s: 1 }]);
  });
  it('skips the item itself and items with no sub-steps', () => {
    expect(knownSubSteps('Shower', [{ t: 'Shower' }], [morning], 0)).toEqual([]);
    expect(knownSubSteps('Brush teeth', morning, [], 0)).toEqual([]);
  });
  it('finds it earlier in the same checklist', () => {
    const here = [...morning, { t: 'Brush teeth' }];
    expect(knownSubSteps('Brush teeth', here, [], 4)).toHaveLength(2);
  });
});

import { activitySteps } from '@/components/Crud';
describe('activitySteps', () => {
  const rows = [{ id: 1, title: 'Morning routine', sub: [{ t: 'Brush teeth', d: true }, { t: 'Paste', s: 1 }, { t: 'Shower' }] }, { id: 2, title: 'Gym', sub: [{ t: 'Warm up' }, { t: 'Stretch', s: 1 }] }];
  it("brings a schedule activity's sub-activities as sub-steps", () => {
    expect(activitySteps('morning ROUTINE', rows)).toEqual([{ t: 'Brush teeth', s: 1 }, { t: 'Shower', s: 1 }]);
  });
  it('falls back to the sub-steps a sub-activity has elsewhere', () => {
    expect(activitySteps('Warm up', rows)).toEqual([{ t: 'Stretch', s: 1 }]);
    expect(activitySteps('Nothing', rows)).toEqual([]);
  });
});
