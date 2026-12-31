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
  if (!d) { if (mode === 'readwrite') throw new Error('Device storage is unavailable. Keep the app open and try again.'); return undefined; }
  return new Promise((res, reject) => {
    try {
      const t = d.transaction(store, mode), req = fn(t.objectStore(store));
      t.oncomplete = () => res(req ? req.result : undefined);
      t.onerror = t.onabort = () => mode === 'readwrite' ? reject(t.error || new Error('Could not save to device storage.')) : res(undefined);
    } catch (error) { if (mode === 'readwrite') reject(error); else res(undefined); }
  });
}

/**
 * ⛔ Supabase has paused the project (e.g. the free plan's monthly bandwidth is used up: "Service for this project is
 * restricted … exceed_egress_quota", HTTP 402). Until it's back the app works like offline: from this device's copy.
 */
let restricted = false;
export const isRestrictedError = (err?: any) => /restricted|exceed_\w*quota|spend cap/i.test(String(err?.message || err || '')) || err?.status === 402 || err?.code === '402';
export const isRestricted = () => restricted;
export const setRestricted = (v: boolean) => { restricted = v; };
/** Asks Supabase whether the project is paused (one small request); remembers the answer. */
export async function checkRestricted(url: string, key: string) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 6000) : null;
  try {
    const r = await fetch(`${url}/auth/v1/health`, { headers: { apikey: key }, cache: 'no-store', ...(ctrl ? { signal: ctrl.signal } : {}) });
    restricted = r.status === 402 || (r.status >= 400 && isRestrictedError(await r.text().catch(() => '')));
    // a paused project answers with a 5xx/timeout from its gateway: treat that as restricted too
    if (!restricted && r.status >= 500) restricted = true;
  } catch {
    // network failure while the browser thinks it's online: the project is most likely paused/down
    if (typeof navigator === 'undefined' || navigator.onLine) restricted = true;
  } finally { if (timer) clearTimeout(timer); }
  return restricted;
}
/** The user last signed in on this device (kept by the app itself, so a paused project's refused login can't lose it). */
const LAST_KEY = 'lifemgr-last-user';
export const rememberUser = (id: string) => { try { localStorage.setItem(LAST_KEY, id); } catch {} };
export const lastUser = () => { try { return localStorage.getItem(LAST_KEY) || ''; } catch { return ''; } };

/** What a failed request means: no connection (try again later) rather than something wrong with the request. */
export const isOffline = (err?: any) => {
  if (err && isRestrictedError(err)) restricted = true;
  return restricted || (typeof navigator !== 'undefined' && navigator.onLine === false) || /fetch|network|load failed|timed? ?out/i.test(String(err?.message || err || ''));
};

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

export type Pending = { uid: string; store: string; id: string; op: 'put' | 'remove'; x?: any; revision?: string };
export const pendingKey = (p: Pick<Pending, 'uid' | 'store' | 'id'>) => JSON.stringify([p.uid, p.store, String(p.id)]);
const legacyKey = (store: string, id: any) => `${store}:${id}`;
export const queueFile = (p: Pending) => tx(OUTBOX, 'readwrite', (s) => {
  if (!p.uid) throw new Error('Sign in before saving files.');
  s.put({ ...p, revision: crypto.randomUUID() }, pendingKey(p));
});
export async function pendingFile(store: string, id: any, uid: string) {
  const current = await tx<Pending>(OUTBOX, 'readonly', (s) => s.get(pendingKey({ uid, store, id })));
  if (current) return current;
  const legacy = await tx<Pending>(OUTBOX, 'readonly', (s) => s.get(legacyKey(store, id)));
  return legacy?.uid === uid ? legacy : undefined;
}
export const pendingFiles = async () => (await tx<Pending[]>(OUTBOX, 'readonly', (s) => s.getAll())) || [];
/** Acknowledge exactly the queued version that was uploaded, never a newer edit. */
export const doneFile = (p: Pending) => tx(OUTBOX, 'readwrite', (s) => {
  const key = p.revision ? pendingKey(p) : legacyKey(p.store, p.id);
  const read = s.get(key);
  read.onsuccess = () => {
    const current: Pending | undefined = read.result;
    if (current?.uid === p.uid && current.revision === p.revision) s.delete(key);
  };
});
