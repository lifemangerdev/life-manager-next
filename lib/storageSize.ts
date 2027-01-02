/*
 * 💾 Storage analytics (Settings › Storage): measures what this browser uses (IndexedDB, localStorage, the origin's
 * storage.estimate()) and what's in the account (data sections, photos & attachments, backups and restore points).
 *
 * Kept light so opening the tab never freezes the browser or downloads gigabytes:
 * - IndexedDB is read with cursors, row by row (never getAll(), which would hold every photo in memory at once), and
 *   only databases that already exist are opened without a version (never creating an empty store-less database that
 *   would block offline.ts's own version-1 upgrade).
 * - Sections in memory are measured a few at a time, yielding to the browser between slices.
 * - Cloud photos and attachments are NEVER downloaded in full: one paged request per store fetches only a small sample
 *   of rows plus the exact total row count, and sizes are scaled from that sample (marked as estimated).
 * - Backups and restore points store their uncompressed size in their id, so only ids are read.
 */
import { sectionLabel } from './askdata';
import { backupInfo } from './store';
import { supabase } from './supabase';
import { captureAccount } from './accountSession';
import { fmtSize } from './backup';

/** Bytes of a string in UTF-8 (how JSON text is stored/transferred). */
export function utf8Bytes(s: string): number {
  if (!s) return 0;
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s).byteLength;
  return unescape(encodeURIComponent(s)).length;
}

/** Human-readable size: same units as fmtSize for B/KB/MB, and GB for big quotas and stores. */
export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0 B';
  if (n >= 1073741824) return `${(n / 1073741824).toFixed(n < 10737418240 ? 2 : 1)} GB`;
  return fmtSize(n);
}

/** Rough byte size of a value held in IndexedDB or localStorage. */
export function valueBytes(v: unknown): number {
  if (v == null) return 0;
  if (typeof v === 'string') return utf8Bytes(v);
  if (typeof Blob !== 'undefined' && v instanceof Blob) return v.size;
  if (v instanceof ArrayBuffer) return v.byteLength;
  if (ArrayBuffer.isView(v)) return v.byteLength;
  if (typeof v === 'number' || typeof v === 'boolean') return 8;
  try { return utf8Bytes(JSON.stringify(v) || ''); } catch { return 0; }
}

/* ---------- localStorage ---------- */

export type LocalStorageInfo = { available: boolean; total: number; count: number; top: { key: string; bytes: number }[] };

export function measureLocalStorage(): LocalStorageInfo {
  try {
    if (typeof localStorage === 'undefined') return { available: false, total: 0, count: 0, top: [] };
    const keys: { key: string; bytes: number }[] = [];
    let total = 0;
    const n = localStorage.length;
    for (let i = 0; i < n; i++) {
      const k = localStorage.key(i);
      if (k == null) continue;
      const v = localStorage.getItem(k) || '';
      const bytes = utf8Bytes(k) + utf8Bytes(v);
      total += bytes;
      keys.push({ key: k, bytes });
    }
    keys.sort((a, b) => b.bytes - a.bytes);
    return { available: true, total, count: keys.length, top: keys.slice(0, 10) };
  } catch {
    return { available: false, total: 0, count: 0, top: [] };
  }
}

/* ---------- IndexedDB (cursor-based, only existing databases) ---------- */

export type IdbStoreSize = { name: string; bytes: number; rows: number; partial?: boolean };
export type IdbDbSize = { name: string; bytes: number; rows: number; stores: IdbStoreSize[]; partial?: boolean; error?: string };
export type IndexedDbInfo = { supported: boolean; total: number; databases: IdbDbSize[] };

/** Known databases for browsers without indexedDB.databases(): exact versions and stores of their production openers. */
const KNOWN_IDBS: { name: string; version: number; stores: string[] }[] = [
  { name: 'lifemgr-offline', version: 1, stores: ['snap', 'outbox'] },
  { name: 'lifemgr-small-photos', version: 1, stores: ['p'] },
  { name: 'lifemgr-photo-list', version: 1, stores: ['l'] },
];

function openExistingDb(idb: IDBFactory, name: string, spec?: { version: number; stores: string[] }, timeoutMs = 10000): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    let done = false, timer: ReturnType<typeof setTimeout> | null = null;
    const finish = (d: IDBDatabase | null) => {
      if (done) { try { d?.close(); } catch {} return; }
      done = true;
      if (timer) clearTimeout(timer);
      resolve(d);
    };
    try {
      // With databases() listing it, the DB exists: open without a version so we never upgrade or create one.
      // Without databases(), only open a known DB at its real version with its real stores (same as the app's own opener).
      const req = spec ? idb.open(name, spec.version) : idb.open(name);
      timer = setTimeout(() => finish(null), timeoutMs);
      req.onupgradeneeded = () => {
        if (!spec) return;
        for (const s of spec.stores) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s);
      };
      req.onsuccess = () => finish(req.result);
      req.onerror = () => finish(null);
      req.onblocked = () => finish(null);
    } catch {
      finish(null);
    }
  });
}

/** Sums keys and values of one object store via a cursor (never materializing a whole store with getAll()). */
function measureStore(tx: IDBTransaction, storeName: string, budgetMs = 15000): Promise<IdbStoreSize> {
  return new Promise((resolve) => {
    const out: IdbStoreSize = { name: storeName, bytes: 0, rows: 0 };
    const started = Date.now();
    let finished = false;
    const done = (partial = false) => { if (!finished) { finished = true; out.partial = partial || undefined; resolve(out); } };
    try {
      const req = tx.objectStore(storeName).openCursor();
      req.onsuccess = () => {
        const cur = req.result;
        if (!cur) { done(false); return; }
        try {
          out.bytes += valueBytes(cur.value) + valueBytes(cur.key);
          out.rows++;
        } catch {}
        if (Date.now() - started > budgetMs) { done(true); return; }
        cur.continue();
      };
      req.onerror = () => done(true);
    } catch {
      done(true);
    }
  });
}

async function measureOneIdb(idb: IDBFactory, name: string, spec?: { version: number; stores: string[] }): Promise<IdbDbSize> {
  const db = await openExistingDb(idb, name, spec);
  if (!db) return { name, bytes: 0, rows: 0, stores: [], error: 'Could not open (in use by another version or unavailable)' };
  try {
    db.onversionchange = () => { try { db.close(); } catch {} };
    const names: string[] = [];
    for (let i = 0; i < db.objectStoreNames.length; i++) names.push(db.objectStoreNames[i]);
    if (!names.length) return { name, bytes: 0, rows: 0, stores: [] };
    const tx = db.transaction(names, 'readonly');
    const stores: IdbStoreSize[] = [];
    for (const s of names) {
      // already measured in this transaction; sequential keeps peak memory tiny
      stores.push(await measureStore(tx, s));
    }
    const bytes = stores.reduce((a, s) => a + s.bytes, 0), rows = stores.reduce((a, s) => a + s.rows, 0);
    return { name, bytes, rows, stores, partial: stores.some((s) => s.partial) || undefined };
  } catch (e: any) {
    return { name, bytes: 0, rows: 0, stores: [], error: String(e?.message || e || 'Could not read') };
  } finally {
    try { db.close(); } catch {}
  }
}

export async function measureIndexedDb(): Promise<IndexedDbInfo> {
  if (typeof indexedDB === 'undefined') return { supported: false, total: 0, databases: [] };
  const idb = indexedDB as IDBFactory & { databases?: () => Promise<{ name?: string; version?: number }[]> };
  let names: string[] | null = null;
  try {
    if (typeof idb.databases === 'function') {
      const list = await idb.databases();
      names = [...new Set((list || []).map((d) => String(d?.name || '')).filter(Boolean))].sort();
    }
  } catch { names = null; }
  const specs = new Map(KNOWN_IDBS.map((s) => [s.name, s]));
  const jobs: Promise<IdbDbSize>[] = names
    ? names.map((n) => measureOneIdb(idb, n)) // every name came from databases(): guaranteed to exist, opened without version
    : KNOWN_IDBS.map((spec) => measureOneIdb(idb, spec.name, spec)); // fallback: only known DBs, at their real version
  const settled = await Promise.allSettled(jobs);
  const databases: IdbDbSize[] = settled.map((r, i) =>
    r.status === 'fulfilled' ? r.value : { name: names?.[i] || KNOWN_IDBS[i]?.name || 'database', bytes: 0, rows: 0, stores: [], error: 'Could not read' }
  );
  databases.sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name));
  return { supported: true, total: databases.reduce((a, d) => a + d.bytes, 0), databases };
}

/* ---------- Browser origin estimate ---------- */

export type OriginEstimate = { supported: boolean; usage?: number; quota?: number; details?: Record<string, number>; persisted?: boolean };

export async function measureOriginEstimate(): Promise<OriginEstimate> {
  if (typeof navigator === 'undefined' || !navigator.storage) return { supported: false };
  const s = navigator.storage as StorageManager & { persisted?: () => Promise<boolean> };
  let usage: number | undefined, quota: number | undefined, details: Record<string, number> | undefined, persisted: boolean | undefined;
  try {
    if (typeof s.estimate === 'function') {
      const est = await s.estimate();
      if (typeof est?.usage === 'number') usage = est.usage;
      if (typeof est?.quota === 'number') quota = est.quota;
      const raw = (est as any)?.usageDetails;
      if (raw && typeof raw === 'object') {
        details = {};
        for (const [k, v] of Object.entries(raw)) if (typeof v === 'number' && Number.isFinite(v)) details[k] = v;
      }
    }
  } catch {}
  try { if (typeof s.persisted === 'function') persisted = await s.persisted(); } catch {}
  return { supported: usage != null || quota != null, usage, quota, details, persisted };
}

/* ---------- App sections in memory (S) ---------- */

export type SectionSize = { key: string; label: string; bytes: number; items: number; rows: number; kind: 'list' | 'map' | 'value' };

export const sectionContentsLabel = (s: SectionSize): string => {
  if (s.kind === 'list') return `${s.rows.toLocaleString('en-IN')} items`;
  if (s.kind === 'map') return s.items ? `${s.items.toLocaleString('en-IN')} ${s.items === 1 ? 'field' : 'fields'}` : 'empty';
  return s.bytes > 0 ? 'value' : 'empty';
};
export type SectionsSizeInfo = { sections: SectionSize[]; totalBytes: number; totalRows: number; nonEmpty: number };

/** Friendlier names for sections that aren't lists in askdata's LABELS. */
const SECTION_NAMES: Record<string, string> = {
  vault: 'Passwords & vault (encrypted)', bak: 'Backup settings', alexa: 'Alexa link', ttRun: 'Timer in progress', workShare: 'Work sharing', _trash: 'Deleted items (recoverable)',
};
const labelForSection = (k: string) => SECTION_NAMES[k] || sectionLabel(k);

/**
 * Sizes each section of S (as stored in user_data / exported as JSON), time-sliced so even a 61,000-word vocabulary
 * never blocks a frame for long. Pass `signal` to stop early when the tab unmounts or a newer run starts.
 */
export async function measureSections(S: Record<string, any>, signal?: { cancelled: boolean }): Promise<SectionsSizeInfo> {
  const sections: SectionSize[] = [];
  let totalBytes = 0, totalRows = 0, nonEmpty = 0, sliceStart = Date.now();
  for (const k of Object.keys(S || {})) {
    if (signal?.cancelled) return { sections, totalBytes, totalRows, nonEmpty };
    const v = S[k];
    if (v != null && v !== '') {
      let bytes = 0;
      try { bytes = utf8Bytes(JSON.stringify(v) ?? ''); } catch { bytes = 0; }
      const isArr = Array.isArray(v);
      const isObj = !isArr && typeof v === 'object';
      const items = isArr ? v.length : isObj ? Object.keys(v).length : 1;
      sections.push({ key: k, label: labelForSection(k), bytes, items, rows: isArr ? v.length : 0, kind: isArr ? 'list' : isObj ? 'map' : 'value' });
      totalBytes += bytes;
      if (isArr) totalRows += v.length;
      if (bytes > 0) nonEmpty++;
    }
    if (Date.now() - sliceStart > 12) {
      await new Promise((r) => setTimeout(r, 0));
      sliceStart = Date.now();
    }
  }
  sections.sort((a, b) => b.bytes - a.bytes || a.key.localeCompare(b.key));
  return { sections, totalBytes, totalRows, nonEmpty };
}

/* ---------- Cloud (Supabase account) ---------- */

export type CloudGroup = { count: number; sampleCount: number; bytes: number; estimated: boolean; error?: string };
export type CloudBackupGroup = { count: number; bytes: number; withPhotos: number; auto: number; error?: string };
export type CloudInfo = {
  online: boolean;
  photos: CloudGroup;
  attachments: CloudGroup;
  backups: CloudBackupGroup;
  snapshots: { count: number; bytes: number; error?: string };
};

const PHOTO_SAMPLE = 8, ATT_SAMPLE = 6;

function withTimeout<T>(p: PromiseLike<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Timed out')), ms);
    Promise.resolve(p).then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

async function measureCloudFiles(store: 'p' | 'att', sampleSize: number, uid: string): Promise<CloudGroup> {
  try {
    const { data, error, count } = await withTimeout(
      supabase.from('user_files').select('value', { count: 'exact' }).eq('user_id', uid).eq('store', store).order('id').range(0, sampleSize - 1),
      20000,
    );
    if (error) throw error;
    const rows = (data as any[]) || [];
    const sampleBytes = rows.reduce((s, r) => s + valueBytes(r?.value), 0);
    const totalCount = typeof count === 'number' ? count : rows.length;
    // When the sample holds every row, the size is exact; otherwise scale the average to all rows.
    const estimated = totalCount > rows.length && rows.length > 0;
    const bytes = estimated ? Math.round((sampleBytes / rows.length) * totalCount) : sampleBytes;
    return { count: totalCount, sampleCount: rows.length, bytes: rows.length ? bytes : 0, estimated };
  } catch (e: any) {
    return { count: 0, sampleCount: 0, bytes: 0, estimated: false, error: String(e?.message || e || 'Unavailable') };
  }
}

/** Reads only ids of `bak` rows: backups and restore points carry their uncompressed JSON size in the id. */
async function measureCloudBackups(uid: string): Promise<{ backups: CloudBackupGroup; snapshots: { count: number; bytes: number; error?: string } }> {
  const backups: CloudBackupGroup = { count: 0, bytes: 0, withPhotos: 0, auto: 0 };
  const snapshots = { count: 0, bytes: 0 };
  try {
    const { data, error } = await withTimeout(
      supabase.from('user_files').select('id').eq('user_id', uid).eq('store', 'bak'),
      20000,
    );
    if (error) throw error;
    for (const r of (data as any[]) || []) {
      const id = String(r?.id ?? '');
      if (id.startsWith('snap-')) {
        const parts = id.split('-');
        snapshots.bytes += Number(parts[2]) || 0;
        snapshots.count++;
      } else if (id.startsWith('bak-')) {
        const b = backupInfo(id);
        backups.bytes += b.size;
        backups.count++;
        if (b.photos) backups.withPhotos++;
        if (b.auto) backups.auto++;
      }
    }
    return { backups, snapshots };
  } catch (e: any) {
    const msg = String(e?.message || e || 'Unavailable');
    return { backups: { ...backups, error: msg }, snapshots: { ...snapshots, error: msg } };
  }
}

export async function measureCloud(): Promise<CloudInfo> {
  const online = typeof navigator === 'undefined' || navigator.onLine !== false;
  const account = captureAccount();
  if (!online || !account.id) {
    const err = !online ? 'Offline' : 'Not signed in';
    return {
      online,
      photos: { count: 0, sampleCount: 0, bytes: 0, estimated: false, error: err },
      attachments: { count: 0, sampleCount: 0, bytes: 0, estimated: false, error: err },
      backups: { count: 0, bytes: 0, withPhotos: 0, auto: 0, error: err },
      snapshots: { count: 0, bytes: 0, error: err },
    };
  }
  const [photos, attachments, bak] = await Promise.all([
    measureCloudFiles('p', PHOTO_SAMPLE, account.id),
    measureCloudFiles('att', ATT_SAMPLE, account.id),
    measureCloudBackups(account.id),
  ]);
  account.assert();
  return { online, photos, attachments, backups: bak.backups, snapshots: bak.snapshots };
}
