import { describe, expect, it } from 'vitest';
import { createVault, hasPlain, isSealed, openRows, openValue, rewrapVault, sealRows, unlockVault } from '@/lib/vault';

const ITER = 1000; // fast for tests; the app uses far more

describe('encryption', () => {
  it('scrambles values and opens them with the same key', async () => {
    const { key } = await createVault('correct horse', ITER);
    const rows = [{ id: 1, pw: 'hunter2', site: 'x' }, { id: 2, pw: '', site: 'y' }];
    const sealed = await sealRows(key, 'pw', rows);
    expect(isSealed(sealed[0].pw)).toBe(true);
    expect(JSON.stringify(sealed)).not.toContain('hunter2');
    expect(sealed[0].site).toBe('x');
    expect(sealed[1].pw).toBe('');
    expect(await openRows(key, 'pw', sealed)).toEqual(rows);
  });

  it('never seals twice, so a sealed row can be saved again', async () => {
    const { key } = await createVault('p', ITER);
    const once = await sealRows(key, 'adh', [{ id: 1, no: '123412341234' }]);
    const again = await sealRows(key, 'adh', once);
    expect(again).toEqual(once);
    expect((await openRows(key, 'adh', again))[0].no).toBe('123412341234');
  });

  it('opens with the passphrase or recovery code, not with anything else', async () => {
    const { meta, key, recovery } = await createVault('correct horse', ITER);
    const v = await sealRows(key, 'pan', [{ no: 'ABCDE1234F' }]);
    expect(await unlockVault(meta, 'wrong')).toBeNull();
    for (const secret of ['correct horse', recovery, recovery.toLowerCase().replace(/-/g, ' ')]) {
      const k = await unlockVault(meta, secret);
      expect((await openRows(k!, 'pan', v))[0].no).toBe('ABCDE1234F');
    }
  });

  it('changing the passphrase keeps the data and the recovery code', async () => {
    const { meta, key, recovery } = await createVault('old passphrase', ITER);
    const v = await sealRows(key, 'pw', [{ pw: 's3cret' }]);
    const next = await rewrapVault(meta, key, 'new passphrase');
    expect(await unlockVault(next, 'old passphrase')).toBeNull();
    for (const secret of ['new passphrase', recovery]) expect((await openRows((await unlockVault(next, secret))!, 'pw', v))[0].pw).toBe('s3cret');
  });

  it('leaves a value from another key sealed instead of failing', async () => {
    const a = await createVault('a', ITER), b = await createVault('b', ITER);
    const [row] = await sealRows(a.key, 'pw', [{ pw: 'x' }]);
    expect(await openValue(b.key, row.pw)).toBe(row.pw);
  });

  it('spots plain values, and leaves other lists and fields alone', async () => {
    const { key } = await createVault('p', ITER);
    expect(hasPlain('pw', [{ pw: 'x' }])).toBe(true);
    expect(hasPlain('pw', await sealRows(key, 'pw', [{ pw: 'x' }]))).toBe(false);
    expect(hasPlain('pw', [{ pw: '' }])).toBe(false);
    expect(hasPlain('bank', [{ acc: '1', cvv: '123' }])).toBe(false);
    expect(await sealRows(key, 'bank', [{ cvv: '123' }])).toEqual([{ cvv: '123' }]);
  });
});

it('keeps deleted passwords and related recovery rows encrypted in backups and offline storage', async () => {
  const { mapSections } = await import('@/lib/vault');
  const { key } = await createVault('secret', ITER);
  const source = { _trash: [{ id: 'deleted', section: 'pw', row: { id: 1, pw: 'private-password' }, changes: [{ key: 'pan', id: 2, before: { id: 2, no: 'ABCDE1234F' }, after: { id: 2, no: '' } }] }] };
  expect(hasPlain('_trash', source._trash)).toBe(true);
  const sealed = await mapSections(source, (k, rows) => sealRows(key, k, rows));
  expect(JSON.stringify(sealed)).not.toContain('private-password');
  expect(JSON.stringify(sealed)).not.toContain('ABCDE1234F');
  expect(hasPlain('_trash', sealed._trash)).toBe(false);
  expect(await mapSections(sealed, (k, rows) => openRows(key, k, rows))).toEqual(source);
});
