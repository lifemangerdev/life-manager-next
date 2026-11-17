import { expect, it } from 'vitest';
import { relatedChanges, restoreRelated } from '@/lib/recovery';
it('restores deletion accounting without losing later payments or field edits', () => {
  const before = { bank: [{ id: 1, bal: 900, name: 'Main' }], bud: [{ id: 2, conId: '3', notes: 'old' }] };
  const after = { bank: [{ id: 1, bal: 1000, name: 'Main' }], bud: [{ id: 2, conId: '', notes: 'old' }] };
  const changes = relatedChanges(before, after, 'exp');
  const current = { bank: [{ id: 1, bal: 1200, name: 'Renamed' }], bud: [{ id: 2, conId: '', notes: 'new' }] };
  expect(restoreRelated(current, changes)).toEqual({ bank: [{ id: 1, bal: 1100, name: 'Renamed' }], bud: [{ id: 2, conId: '3', notes: 'new' }] });
});
it('does not overwrite a relationship deliberately changed after deletion', () => {
  const changes = relatedChanges({ bud: [{ id: 1, conId: 'old' }] }, { bud: [{ id: 1, conId: '' }] }, 'con');
  expect(restoreRelated({ bud: [{ id: 1, conId: 'new' }] }, changes).bud[0].conId).toBe('new');
});
it('restores reparented children while leaving the deleted parent to the main restore action', () => {
  const before = { todo: [{ id: 1, text: 'Parent' }, { id: 2, parent: 1, text: 'Child' }] };
  const after = { todo: [{ id: 2, parent: '', text: 'Child' }] };
  const changes = relatedChanges(before, after, 'todo', 1);
  expect(changes).toHaveLength(1);
  expect(restoreRelated(after, changes).todo).toEqual([{ id: 2, parent: 1, text: 'Child' }]);
});
