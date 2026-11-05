/*
 * 📴 Working offline. A copy of your data stays on this device (IndexedDB), with what each section was when last
 * saved and which sections have changes not yet saved, so the app opens and keeps working with no connection. Back
 * online, those changes are saved (merged with anything saved elsewhere meanwhile, as any save is: lib/sync).
 * Photos and attachments added offline wait in an outbox here and are uploaded then too.
 * Passwords and ID numbers are stored here only encrypted, when encryption is on (sealed by the store before writing).
 */

const DB = 'lifemgr-offline';
const SNAP = 'snap', OUTBOX = 'outbox';

let opening: Promise<IDBDatabase | null> | null = null;
function db(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  opening ||= new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore(SNAP); r.result.createObjectStore(OUTBOX); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
    } catch { res(null); }
  });
  return opening;
}
async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const d = await db();
  if (!d) return undefined;
  return new Promise((res) => {
    try {
      const t = d.transaction(store, mode), req = fn(t.objectStore(store));
      t.oncomplete = () => res(req ? req.result : undefined);
      t.onerror = t.onabort = () => res(undefined);
    } catch { res(undefined); }
  });
}

/** What a failed request means: no connection (try again later) rather than something wrong with the request. */
export const isOffline = (err?: any) =>
  (typeof navigator !== 'undefined' && navigator.onLine === false) || /fetch|network|load failed|timed? ?out/i.test(String(err?.message || err || ''));

/* ---------- the data: one snapshot per signed-in user ---------- */

export type Snapshot = { S: any; bases: [string, { value: any; at: string | null }][]; dirty: string[]; at: string };
export const readSnapshot = (uid: string) => tx<Snapshot>(SNAP, 'readonly', (s) => s.get(uid));
export const writeSnapshot = (uid: string, snap: Snapshot) => tx(SNAP, 'readwrite', (s) => { s.put(snap, uid); });
export const dropSnapshot = (uid: string) => tx(SNAP, 'readwrite', (s) => { s.delete(uid); });

/** The user id of the session Supabase keeps on this device, for opening the app offline when it can't refresh it. */
export function storedUserId(storageKey?: string): string {
  try {
    const keys = storageKey ? [storageKey] : Object.keys(localStorage).filter((k) => /^sb-.*-auth-token$/.test(k));
    for (const k of keys) {
      const v = JSON.parse(localStorage.getItem(k) || 'null');
      const id = v?.user?.id || v?.currentSession?.user?.id;
      if (id) return String(id);
    }
  } catch {}
  return '';
}

/* ---------- photos and attachments added or removed offline ---------- */

export type Pending = { uid: string; store: string; id: string; op: 'put' | 'remove'; x?: any };
const pkey = (store: string, id: any) => `${store}:${id}`;
export const queueFile = (p: Pending) => tx(OUTBOX, 'readwrite', (s) => { s.put(p, pkey(p.store, p.id)); });
export const pendingFile = (store: string, id: any) => tx<Pending>(OUTBOX, 'readonly', (s) => s.get(pkey(store, id)));
export const pendingFiles = async () => (await tx<Pending[]>(OUTBOX, 'readonly', (s) => s.getAll())) || [];
export const doneFile = (p: Pending) => tx(OUTBOX, 'readwrite', (s) => { s.delete(pkey(p.store, p.id)); });
