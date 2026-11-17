import { accountOwner } from './accountSession';
const cacheKey = (id: string) => JSON.stringify([accountOwner(), id]);
/*
 * Photos without the wait: each shows a small saved copy straight away (kept on this device), then its full image.
 * Only photos on screen are fetched, a few at a time, and each only once.
 */
const FULL_KEEP = 80, AT_ONCE = 4, SMALL_SIDE = 200;
const full = new Map<string, string>();
const inFlight = new Map<string, Promise<string | null>>();
let running = 0;
const waiting: (() => void)[] = [];

/** Runs `job` once fewer than `limit` others are running. */
export async function inTurn<T>(job: () => Promise<T>, limit = AT_ONCE): Promise<T> {
  if (running >= limit) await new Promise<void>((go) => waiting.push(go));
  running++;
  try { return await job(); } finally { running--; waiting.shift()?.(); }
}

export const fullInMemory = (id: string) => full.get(cacheKey(id)) || '';
const remember = (id: string, src: string) => {
  full.delete(id); full.set(id, src);
  if (full.size > FULL_KEEP) full.delete(full.keys().next().value as string);
};
/** The full image, fetched once however many places show it. */
export function loadFull(id: string, fetch: (id: string) => Promise<string | null | undefined>): Promise<string | null> {
  const key = cacheKey(id);
  const had = full.get(key);
  if (had) return Promise.resolve(had);
  let p = inFlight.get(key);
  if (!p) {
    p = inTurn(async () => { const src = (await fetch(id)) || null; if (src) remember(key, src); return src; }).finally(() => inFlight.delete(key));
    inFlight.set(key, p);
  }
  return p;
}

// small copies live on this device
const open = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('lifemgr-small-photos', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('p');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
export async function smallCopy(id: string): Promise<string> {
  const key = cacheKey(id);
  try {
    const db = await open();
    try { return await new Promise<string>((ok) => { const q = db.transaction('p').objectStore('p').get(key); q.onsuccess = () => ok(q.result || ''); q.onerror = () => ok(''); }); } finally { db.close(); }
  } catch { return ''; }
}
/** Saves a small copy of a full image for next time; a failure only means waiting for the full one again. */
export async function keepSmallCopy(id: string, src: string) {
  const key = cacheKey(id);
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const scale = Math.min(1, SMALL_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * scale)); c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    const small = c.toDataURL('image/jpeg', 0.6), db = await open();
    const transaction = db.transaction('p', 'readwrite');
    transaction.objectStore('p').put(small, key);
    transaction.oncomplete = transaction.onerror = transaction.onabort = () => db.close();
  } catch { /* next time */ }
}

/*
 * The photo list (thumbnails only) from the last visit, per account: Photos opens with it straight away and is then
 * brought up to date. Kept in memory too, so going back to Photos in the same visit is instant.
 */
const lists = new Map<string, any[]>();
const openList = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('lifemgr-photo-list', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('l');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
export async function savedPhotoList(uid: string): Promise<any[] | null> {
  if (!uid) return null;
  const had = lists.get(uid);
  if (had) return had;
  try {
    const db = await openList();
    const got: any = await new Promise((ok) => { const q = db.transaction('l').objectStore('l').get(uid); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); });
    if (Array.isArray(got)) lists.set(uid, got);
    return Array.isArray(got) ? got : null;
  } catch { return null; }
}
export async function savePhotoList(uid: string, rows: any[]) {
  if (!uid) return;
  lists.set(uid, rows);
  try { (await openList()).transaction('l', 'readwrite').objectStore('l').put(rows, uid); } catch { /* next visit fetches it again */ }
}
