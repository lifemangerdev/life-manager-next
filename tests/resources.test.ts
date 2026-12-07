import { describe, expect, it } from 'vitest';
import { finishedOn, withFinishDate } from '@/lib/resources';

const D = '2026-10-31';
describe('finishing a resource', () => {
  it('stamps the day it finished, and clears it if reopened', () => {
    expect(withFinishDate('mv', { status: 'Watching' }, { status: 'Watched' }, D).doneOn).toBe(D);
    expect(withFinishDate('mv', { status: 'Watched', doneOn: D }, { status: 'Watching', doneOn: D }, '2026-11-01').doneOn).toBe('');
    expect(withFinishDate('crs', undefined, { status: 'Completed' }, D).doneOn).toBe(D);
  });
  it('keeps a date already set, and leaves the rest alone', () => {
    expect(withFinishDate('bk', { status: 'Reading' }, { status: 'Finished', doneOn: '2026-10-01' }, D).doneOn).toBe('2026-10-01');
    expect(withFinishDate('video', { status: 'To watch' }, { status: 'In progress' }, D).doneOn).toBeUndefined();
    expect(withFinishDate('todo', {}, { status: 'Completed' }, D).doneOn).toBeUndefined();
  });
  it('lists a day by kind', () => {
    const rows: Record<string, any[]> = { bk: [{ title: 'Atomic Habits', doneOn: D }, { title: 'Old', doneOn: '2026-01-01' }], mus: [{ title: 'Song', created: `${D}T10:00:00Z` }] };
    expect(finishedOn(D, (k) => rows[k] || [])).toEqual([{ k: 'bk', label: '📖 Books', names: ['Atomic Habits'] }, { k: 'mus', label: '🎵 Music', names: ['Song'] }]);
  });
});

it('tracks when a word becomes mastered and clears the date when it is reopened', () => {
  const mastered = withFinishDate('word', { status: 'Learning' }, { status: 'Mastered' }, '2026-12-04');
  expect(mastered.doneOn).toBe('2026-12-04');
  expect(withFinishDate('word', mastered, { ...mastered, meaning: 'A definition' }, '2026-12-05').doneOn).toBe('2026-12-04');
  expect(withFinishDate('word', mastered, { ...mastered, status: 'Learning' }, '2026-12-05').doneOn).toBe('');
});
