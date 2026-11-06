import { describe, expect, it } from 'vitest';
import { muscleWordChanges } from '@/lib/musclewords';

describe('workout muscles are words', () => {
  const now = new Date('2026-11-06T10:00:00Z');
  it('adds each muscle (list, plan, day targets) that is not a word yet, tagged muscle', () => {
    const S = { muscle: [{ id: 1, name: 'Biceps' }, { id: 2, name: 'Chest' }], wp: [{ mus: 'Glutes' }, { mus: 'chest' }], wpDays: { Mon: ['Quads', 'Biceps'] }, word: [{ id: 9, word: 'chest' }] };
    const { adds } = muscleWordChanges(S, now);
    expect(adds.map((w) => w.word)).toEqual(['Biceps', 'Glutes', 'Quads']);
    expect(adds[0]).toMatchObject({ tags: ['muscle'], status: 'Not started', musId: 1 });
  });
  it('renames the word made from a renamed muscle', () => {
    const S = { muscle: [{ id: 1, name: 'Biceps brachii' }], word: [{ id: 9, word: 'Biceps', musId: 1 }] };
    const { adds, renames } = muscleWordChanges(S, now);
    expect(renames).toEqual([[9, 'Biceps brachii']]);
    expect(adds).toEqual([]);
  });
});
