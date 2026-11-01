import { beforeEach, expect, it, vi } from 'vitest';

const saved = new Map<string, any>();
let listFails = false;
vi.mock('@/lib/store', () => {
  const info = (id: string) => { const [, ms, size, kind = ''] = id.split('-'); return { id, at: new Date(+ms || 0).toISOString(), size: +size || 0, photos: kind.includes('p'), auto: kind.includes('a') }; };
  return {
    backupId: (ms: number, size: number, p: boolean, a: boolean) => `bak-${ms}-${size}-${p ? 'p' : ''}${a ? 'a' : ''}`,
    backupDB: {
      put: async (x: any) => { saved.set(x.id, x); },
      get: async (id: string) => saved.get(id),
      remove: async (id: string) => { saved.delete(id); },
      list: async () => { if (listFails) throw new Error('statement timeout'); return [...saved.keys()].map(info).sort((a, b) => b.at.localeCompare(a.at)); },
    },
    photoDB: { all: async () => [] }, attDB: { all: async () => [] }, sealForStorage: async (s: any) => s,
  };
});
vi.mock('@/lib/usage', () => ({ readUsage: () => ({}), writeUsage() {} }));

beforeEach(() => { saved.clear(); listFails = false; });
const words = Array.from({ length: 61000 }, (_, i) => ({ id: i, word: `word${i}`, status: 'Not started' }));

it('a very large backup is saved much smaller, and reads back exactly', async () => {
  const { takeBackup, readBackup } = await import('@/lib/backup');
  await takeBackup({ word: words }, { freq: 'daily', keep: 7, photos: false, dl: false }, true);
  const [id] = [...saved.keys()];
  const stored = saved.get(id);
  expect(stored.data).toBeUndefined();
  expect(stored.gz.length).toBeLessThan(stored.size / 3);
  expect((await readBackup(id)).data.word).toEqual(words);
  expect(id).toMatch(/^bak-\d+-\d+-a$/);
});

it('old backups still read back', async () => {
  const { readBackup } = await import('@/lib/backup');
  saved.set('bak-1', { id: 'bak-1', at: 'x', data: { word: [1] } });
  expect((await readBackup('bak-1')).data).toEqual({ word: [1] });
});

it('a failure tidying old backups does not count as the backup failing', async () => {
  const { takeBackup } = await import('@/lib/backup');
  listFails = true;
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  await expect(takeBackup({ word: [] }, { freq: 'daily', keep: 7, photos: false, dl: false }, true)).resolves.toBeTruthy();
  expect(saved.size).toBe(1);
  spy.mockRestore();
});
