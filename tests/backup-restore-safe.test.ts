import { beforeEach, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ files: new Map<string, any>(), backups: [] as any[], fail: '' }));
vi.mock('@/lib/store', () => {
  const db = {
    all: async () => [...state.files.values()], get: async (id: string) => state.files.get(id),
    put: async (x: any) => { if (x.id === state.fail) throw new Error('Upload failed'); state.files.set(x.id, x); },
    remove: async (id: string) => { state.files.delete(id); },
  };
  return { sealForStorage: async (x: any) => x, backupId: () => 'recovery', photoDB: db, attDB: db,
    backupDB: { put: async (x: any) => { state.backups.push(x); } } };
});
vi.mock('@/lib/usage', () => ({ readUsage: () => ({}), writeUsage: vi.fn() }));
import { applyBackup } from '@/lib/backup';
import { validateBackup } from '@/lib/backupFormat';
beforeEach(() => { state.files.clear(); state.backups.length = 0; state.fail = ''; });
it('rejects unrelated JSON, malformed records, bad files and future versions', () => {
  for (const x of [{ hello: 'world' }, { todo: [null] }, { todo: [] , __att: [{ id: 1, data: 'bad' }] }, { todo: [], __format: { app: 'life-manager', version: 99 } }]) expect(() => validateBackup(x)).toThrow();
  expect(() => validateBackup({ todo: [] })).not.toThrow();
});
it('saves a recovery backup first and preserves current state when upload fails', async () => {
  state.files.set('one', { id: 'one', data: 'data:image/png;base64,old' });
  state.fail = 'two';
  const replace = vi.fn();
  await expect(applyBackup({ todo: [], __att: [{ id: 'one', data: 'data:image/png;base64,new' }, { id: 'two', data: 'data:image/png;base64,new' }] }, replace, {}, { todo: [{ id: 1, text: 'Keep me' }] })).rejects.toThrow('Upload failed');
  expect(state.backups).toHaveLength(1);
  expect(replace).not.toHaveBeenCalled();
  expect(state.files.get('one').data).toContain('old');
});
it('restores legacy data after saving recovery and uploading files, keeping other files', async () => {
  state.files.set('old', { id: 'old', data: 'data:image/png;base64,old' });
  const replace = vi.fn();
  await applyBackup({ todo: [{ id: 2, text: 'Restored' }], __att: [{ id: 'new', data: 'data:image/png;base64,new' }] }, replace, { freq: 'daily' }, { todo: [] });
  expect(replace).toHaveBeenCalledWith({ todo: [{ id: 2, text: 'Restored' }], bak: { freq: 'daily' } });
  expect(state.files.has('old')).toBe(true);
  expect(state.files.has('new')).toBe(true);
});
