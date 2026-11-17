import { expect, it, vi } from 'vitest';
const entries = new Map<string, any>();
// Minimal async IndexedDB fixture: requests complete before their transaction.
vi.stubGlobal('indexedDB', { open: () => {
  const request: any = {};
  const database = { transaction: () => {
    const transaction: any = {};
    const operation = (job: () => any) => { const req: any = {}; queueMicrotask(() => { req.result = structuredClone(job()); req.onsuccess?.(); }); return req; };
    transaction.objectStore = () => ({
      get: (key: string) => operation(() => entries.get(key)),
      getAll: () => operation(() => [...entries.values()]),
      put: (value: any, key: string) => operation(() => { entries.set(key, structuredClone(value)); }),
      delete: (key: string) => operation(() => { entries.delete(key); }),
    });
    setTimeout(() => transaction.oncomplete?.(), 5);
    return transaction;
  } };
  queueMicrotask(() => { request.result = database; request.onsuccess?.(); });
  return request;
} });
import { doneFile, pendingFile, pendingFiles, queueFile } from '@/lib/offline';
it('keeps identical attachment IDs separate by account and acknowledges only an uploaded revision', async () => {
  await queueFile({ uid: 'one', store: 'att', id: 'same', op: 'put', x: { value: 'first' } });
  const uploaded = (await pendingFile('att', 'same', 'one'))!;
  await queueFile({ uid: 'two', store: 'att', id: 'same', op: 'put', x: { value: 'second' } });
  await queueFile({ uid: 'one', store: 'att', id: 'same', op: 'put', x: { value: 'edited' } });
  await doneFile(uploaded);
  expect((await pendingFile('att', 'same', 'one'))?.x.value).toBe('edited');
  expect((await pendingFile('att', 'same', 'two'))?.x.value).toBe('second');
  expect(await pendingFiles()).toHaveLength(2);
});
it('can replay legacy entries without exposing them to another account', async () => {
  const legacy = { uid: 'old', store: 'att', id: 'legacy', op: 'remove' as const };
  entries.set('att:legacy', legacy);
  expect(await pendingFile('att', 'legacy', 'other')).toBeUndefined();
  expect(await pendingFile('att', 'legacy', 'old')).toEqual(legacy);
  await doneFile(legacy);
  expect(entries.has('att:legacy')).toBe(false);
});
