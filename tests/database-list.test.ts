import { expect, it } from 'vitest';
import { buildDatabaseRows, databaseRoute, filterDatabaseRows } from '@/lib/databaseList';
import { NAV } from '@/lib/config';

const records: Record<string, any[]> = {
  word: [{ id: 1, word: 'Cardinal', activityKey: 'word-linked' }],
  bk: [{ id: 2, title: 'Field Notes' }],
  video: [{ id: 3, title: 'Learning TypeScript' }],
  mv: [{ id: 4, title: 'The Grand Budapest Hotel', director: 'Wes Anderson' }],
  wser: [{ id: 16, title: 'The Bear', creator: 'Christopher Storer' }],
  dcm: [{ id: 5, title: 'The Deep Sea' }, { id: 6, title: 'Archived documentary', arch: true }],
  bud: [{ id: 7, name: 'Camera', activityKey: 'budget-linked', activitySync: false }],
  con: [{ id: 8, name: 'Ada Lovelace' }],
  crs: [{ id: 9, title: 'Linear Algebra' }],
  sw: [{ id: 10, name: 'Notebook app' }],
  role: [{ id: 11, name: 'Researcher' }],
  pod: [{ id: 12, title: 'Science Weekly' }],
  blog: [{ id: 13, title: 'Design journal' }],
  plc: [{ id: 14, title: 'City library' }],
  bldg: [{ id: 15, name: 'Innovation tower' }],
};
const rows = buildDatabaseRows(
  (k) => records[k] || [],
  [
    { key: 'word-linked', name: 'Word activity' },
    { key: 'budget-linked', name: 'Budget activity' },
    { key: 'removed', name: 'Removed activity' },
    { key: 'standalone', name: 'Stretching', cat: 'Health' },
  ],
  ['removed'],
);

it('builds a live directory with requested types and excludes archived or linked activities', () => {
  expect(rows.map((row) => row.type)).toEqual([
    'Words', 'Books', 'Videos', 'Movies', 'Web series', 'Documentaries', 'Budget items', 'Contacts',
    'Courses', 'Software', 'Roles (designations)', 'Podcasts', 'Blogs', 'Activities', 'Places', 'Places',
  ]);
  expect(rows.filter((row) => row.type === 'Movies')).toHaveLength(1);
  expect(rows.find((row) => row.type === 'Web series')).toMatchObject({ title: 'The Bear', k: 'wser' });
  expect(rows.find((row) => row.type === 'Activities')).toMatchObject({ title: 'Stretching', k: 'act' });
  expect(rows.some((row) => row.title === 'Word activity' || row.title === 'Budget activity' || row.title === 'Removed activity')).toBe(false);
  expect(rows.some((row) => row.title === 'Archived documentary')).toBe(false);
});

it('filters by type and searches record details', () => {
  expect(filterDatabaseRows(rows, 'wes anderson', 'Movies').map((row) => row.title))
    .toEqual(['The Grand Budapest Hotel']);
  expect(filterDatabaseRows(rows, 'wes anderson', 'Books')).toEqual([]);
});

it('routes every database type through its existing page and exposes Lists navigation', () => {
  rows.forEach((row) => expect(databaseRoute(row.k)).not.toBeNull());
  expect(databaseRoute('act')).toEqual(['lists', 'act']);
  expect(databaseRoute('wser')).toEqual(['study', 'wser']);
  expect(databaseRoute('bldg')).toEqual(['places', 'x']);
  expect(NAV.find((item) => item.k === 'lists')?.subs?.some((item) => item.k === 'database')).toBe(true);
});
