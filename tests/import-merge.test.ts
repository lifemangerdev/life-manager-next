import { describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), photoDB: { put: vi.fn() }, attDB: { put: vi.fn() } }));
import { backupSummary, mergeBackup } from '@/lib/backup';

const mine = { exp: [{ id: 1, desc: 'Rent', amt: 9000 }], prof: { cur: 'INR' }, todo: [] };
const file = { exp: [{ id: 1, desc: 'Rent (old)', amt: 1 }, { id: 2, desc: 'Milk', amt: 60 }], todo: [{ id: 5, text: 'Call' }], prof: { cur: 'USD', theme: 'green' }, bak: { freq: 'daily' } };

describe('importing a file', () => {
  it('says what is in it, and what is new', () => {
    const s = backupSummary(file, mine);
    expect(s.lists).toEqual([{ k: 'exp', rows: 2, fresh: 1 }, { k: 'todo', rows: 1, fresh: 1 }]);
  });
  it('➕ adds only what you don’t have, changing nothing of yours', async () => {
    const set: Record<string, any> = {};
    const n = await mergeBackup(file, mine, (k, v) => { set[k] = v; });
    expect(n).toBe(2);
    expect(set.exp).toEqual([{ id: 1, desc: 'Rent', amt: 9000 }, { id: 2, desc: 'Milk', amt: 60 }]);
    expect(set.todo).toEqual([{ id: 5, text: 'Call' }]);
    // your settings stay; only ones you didn't have are filled in
    expect(set.prof).toEqual({ cur: 'INR', theme: 'green' });
    expect(set.bak).toBeUndefined();
  });
  it('turns away a file that isn’t a backup', () => expect(() => backupSummary([1, 2], mine)).toThrow());
});
