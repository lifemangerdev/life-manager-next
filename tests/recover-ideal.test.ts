// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { missingFromBackups } from '@/components/pages/planner';

it('finds ideal activities that are in a backup but gone now, newest copy first, with the habit links to restore', () => {
  const backups = [
    { at: '2026-11-14T03:00:00Z', data: { schi: [{ id: 1, title: 'Wake up', from: '04:00' }, { id: 2, title: 'Gym', from: '06:00', to: '07:00' }, { id: 3, title: 'Read', from: '21:00' }], hab: [{ id: 50, name: 'Gym', ideal: 2 }] } },
    { at: '2026-11-13T03:00:00Z', data: { schi: [{ id: 2, title: 'Gym (old)', from: '05:00' }, { id: 4, title: 'Swim', from: '08:00' }] } },
  ];
  const current = { schi: [{ id: 1, title: 'Wake up', from: '04:00' }], hab: [{ id: 50, name: 'Gym', ideal: '' }], sch: [] };
  const found = missingFromBackups(backups, current);
  expect(found.map((x) => x.row.title)).toEqual(['Gym', 'Swim', 'Read']);
  expect(found[0].at).toBe('2026-11-14T03:00:00Z');
  expect(found[0].links.map(([k, x]) => [k, x.id])).toEqual([['hab', 50]]);
  // nothing missing: nothing to recover
  expect(missingFromBackups(backups, { schi: [1, 2, 3, 4].map((id) => ({ id })), hab: [], sch: [] })).toEqual([]);
});
