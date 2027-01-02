/*
 * Backups: a copy of all your data (the same file Settings › Export data downloads), saved in your account on a
 * schedule (Settings › Backups) and kept for as many as you choose. Taken while the app is open: on start and every
 * hour it checks whether one is due — your data only changes while the app is open, so none are missed.
 */
import { attDB, backupDB, backupId, photoDB, sealForStorage } from './store';
import { supabase } from './supabase';
import { readUsage, writeUsage } from './usage';
import { isOffline } from './offline';
import { captureAccount } from './accountSession';
import { validateBackup } from './backupFormat';
import { today } from './util';

export const BAK_KEY = 'bak'; // settings: { freq, keep, photos, dl, last, err }
export type BakFreq = 'off' | 'daily' | 'weekly' | 'monthly';
export type BakSettings = { freq: BakFreq; keep: number; photos: boolean; dl: boolean; last?: string; err?: string };
export const BAK_FREQS: [BakFreq, string][] = [['off', 'Off'], ['daily', 'Every day'], ['weekly', 'Every week'], ['monthly', 'Every month']];
/** Backups older than this many days are deleted (the newest one always stays). */
export const KEEP_DAYS = 7;
const DAYS: Record<BakFreq, number> = { off: 0, daily: 1, weekly: 7, monthly: 30 };

/** Your backup settings, every day until you change them. */
export const bakSettings = (S: any): BakSettings => ({ freq: 'daily', keep: KEEP_DAYS, photos: false, dl: false, ...(S[BAK_KEY] || {}) });

/** Delete the backups older than KEEP_DAYS, always keeping the newest (so there's one even after a long break). */
export async function pruneBackups() {
  const account = captureAccount();
  const all = await backupDB.list(); // newest first
  const cut = Date.now() - KEEP_DAYS * 864e5;
  for (const x of all.slice(1)) { account.assert(); if (new Date(x.at).getTime() < cut) await backupDB.remove(x.id); }
}

/** Whether a scheduled backup is due now. */
export const backupDue = (b: BakSettings) => b.freq !== 'off' && (!b.last || Date.now() - new Date(b.last).getTime() >= DAYS[b.freq] * 864e5 - 60e3);

/** The export / backup file: all sections (not the backup settings), app usage, and photos + files if asked. */
export async function buildBackup(S: any, photos: boolean) {
  // encrypted fields stay encrypted in the file
  const account = captureAccount();
  const o: any = { ...(await sealForStorage(S)), __usage: readUsage(), __format: { app: 'life-manager', version: 1 } };
  account.assert();
  delete o[BAK_KEY];
  if (photos) {
    o.__photos = await photoDB.all();
    account.assert();
    o.__att = await attDB.all();
    account.assert();
  }
  return o;
}

export function downloadBackup(o: any, name = `life-manager-backup-${today()}.json`) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(o, null, 2)], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** A backup's contents, squeezed: a large one saves in far less time, and the database has a time limit. */
async function pack(text: string) {
  const bytes = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  let out = '';
  for (let i = 0; i < bytes.length; i += 32768) out += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(out);
}
/** A saved backup with its contents readable, whichever way it was saved. */
async function unpackBackup(x: any) {
  if (!x?.gz) return x;
  const bytes = Uint8Array.from(atob(x.gz), (c) => c.charCodeAt(0));
  const text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  const { gz: _, ...rest } = x;
  return { ...rest, data: JSON.parse(text) };
}
export async function readBackup(id: string) {
  const account = captureAccount();
  const x = await backupDB.get(id);
  account.assert();
  return unpackBackup(x);
}
async function saveBackup(data: any, photos: boolean, auto: boolean, at: string) {
  const account = captureAccount();
  const text = JSON.stringify(data);
  const id = backupId(new Date(at).getTime(), text.length, photos, auto);
  const gz = await pack(text);
  account.assert();
  await backupDB.put({ id, at, size: text.length, photos, auto, gz });
  account.assert();
}

/** Save a backup in your account, then delete those older than KEEP_DAYS. */
export async function takeBackup(S: any, b: BakSettings, auto: boolean) {
  const account = captureAccount();
  let data: any, photos = b.photos;
  const at = new Date().toISOString();
  try {
    data = await buildBackup(S, photos);
    account.assert();
    await saveBackup(data, photos, auto, at);
  } catch (err) {
    account.assert();
    if (!photos) throw err;
    // too big with every photo, or the photos couldn't all be read: your data is what matters most, so that's still saved
    // (photos stay in your account anyway)
    console.error('Backup with photos failed, saving it without them.', err);
    photos = false;
    data = await buildBackup(S, false);
    account.assert();
    await saveBackup(data, photos, auto, at);
  }
  // the backup is saved by now: tidying up old ones failing doesn't undo that, and it's tried again at the next check
  account.assert();
  await pruneBackups().catch((e) => console.error('Could not delete old backups.', e));
  if (b.dl) downloadBackup(data, `life-manager-backup-${at.slice(0, 16).replace('T', '-').replace(':', '')}.json`);
  return at;
}

/* ---------- 🕰️ 10-minute restore points (Settings › Backup, Notion-style restore) ----------
 * Data-only snapshots are kept beside the scheduled backups in `user_files` (`store = 'bak'`) with ids starting
 * `snap-`, so no new database table or policy is needed. AutoBackup takes one on launch and every 10 minutes while
 * the app is open; only the ones inside SNAP_KEEP_HOURS are kept. Photos and files stay in the account, so a
 * snapshot is small and restoring one never touches them.
 */
export const SNAP_MINS = 10;
export const SNAP_KEEP_HOURS = 24;
export type Snapshot = { id: string; at: string; size: number };
const SNAP_PREFIX = 'snap-';
const snapId = (ms: number, size: number) => `${SNAP_PREFIX}${ms}-${size}`;
const parseSnap = (id: string): Snapshot | null => {
  if (!id.startsWith(SNAP_PREFIX)) return null;
  const [, ms, size] = id.split('-');
  const t = +ms;
  return Number.isFinite(t) && t > 0 ? { id, at: new Date(t).toISOString(), size: +size || 0 } : null;
};

/** Newest first. Only ids are read (they say when and how big), never the snapshot contents. */
export async function snapshotList(): Promise<Snapshot[]> {
  const account = captureAccount();
  const { data, error } = await supabase.from('user_files').select('id').eq('user_id', account.id).eq('store', 'bak');
  account.assert();
  if (error) throw error;
  return (data as any[]).map((r) => parseSnap(String(r.id))).filter(Boolean).sort((a, b) => b.at.localeCompare(a.at));
}

/** Whether a new restore point is due (10 minutes since the latest one, or none yet). */
export const snapshotDue = (snaps: Snapshot[]) => !snaps.length || Date.now() - new Date(snaps[0].at).getTime() >= SNAP_MINS * 60e3 - 15e3;

/** Save a data-only restore point, then delete those older than SNAP_KEEP_HOURS (the newest always stays). */
export async function takeSnapshot(S: any) {
  const account = captureAccount();
  const data = await buildBackup(S, false);
  account.assert();
  const text = JSON.stringify(data);
  const at = new Date().toISOString();
  const id = snapId(Date.now(), text.length);
  const gz = await pack(text);
  account.assert();
  await backupDB.put({ id, at, size: text.length, gz });
  account.assert();
  await pruneSnapshots().catch((e) => console.error('Could not delete old restore points.', e));
  return at;
}

/** A restore point's contents, readable for `applyBackup`. */
export async function readSnapshot(id: string) {
  const account = captureAccount();
  const x = await backupDB.get(id);
  account.assert();
  return unpackBackup(x);
}

/** Delete restore points older than SNAP_KEEP_HOURS, always keeping the newest. */
export async function pruneSnapshots() {
  const snaps = await snapshotList();
  const cut = Date.now() - SNAP_KEEP_HOURS * 3600e3;
  for (const x of snaps.slice(1)) {
    if (new Date(x.at).getTime() < cut) await backupDB.remove(x.id);
  }
}

/**
 * Put a backup / export file's contents back: every section is replaced (your backup settings are kept), and its
 * photos and files too when it has them. Throws when it isn't a backup.
 */
export async function applyBackup(o: any, replaceAll: (data: any) => void, keep: any, current: any, progress?: (text: string) => void) {
  validateBackup(o);
  if (isOffline()) throw new Error('Connect to the internet before restoring a backup.');
  const account = captureAccount();
  if (!current) throw new Error('Current data is required to create a recovery backup.');
  progress?.('Saving recovery backup…');
  // This must succeed with files included; never fall back to a data-only recovery copy.
  const recovery = await buildBackup(current, true);
  account.assert();
  await saveBackup(recovery, true, false, new Date().toISOString());
  account.assert();
  const changes: { db: typeof attDB; id: any; before: any }[] = [];
  try {
    const jobs = [...(o.__photos || []).map((x: any) => ({ db: photoDB, x })), ...(o.__att || []).map((x: any) => ({ db: attDB, x }))];
    for (let i = 0; i < jobs.length; i++) {
      account.assert();
      progress?.(`Restoring files ${i + 1} of ${jobs.length}…`);
      const { db, x } = jobs[i], before = await db.get(x.id);
      account.assert();
      changes.push({ db, id: x.id, before });
      await db.put(x);
      account.assert();
    }
    const { __photos, __att, __usage, __format, ...data } = o;
    account.assert();
    if (__usage) writeUsage(__usage);
    replaceAll({ ...data, ...(keep ? { [BAK_KEY]: keep } : {}) });
    progress?.('Restored. A recovery backup is available in Settings.');
  } catch (error) {
    // Restore overwritten files while the original account is still active. A durable
    // recovery backup also survives a disconnect or account change during rollback.
    if (account.current()) for (const { db, id, before } of changes.reverse()) {
      try { account.assert(); if (before) await db.put(before); else await db.remove(id); } catch { /* recovery backup remains */ }
    }
    throw error;
  }
  // Existing files absent from the backup are retained for recovery; no bulk clear.
}

/** What an export / backup file holds: each list with how many rows (and how many of those aren't in `current` yet). */
export function backupSummary(o: any, current: any) {
  validateBackup(o);
  const lists = Object.entries(o).filter(([k, v]) => !k.startsWith('__') && k !== BAK_KEY && Array.isArray(v) && v.length) as [string, any[]][];
  return {
    lists: lists.map(([k, rows]) => {
      const have = new Set([].concat(current?.[k] || []).map((r: any) => String(r?.id)));
      return { k, rows: rows.length, fresh: rows.filter((r) => r && r.id != null && !have.has(String(r.id))).length };
    }).sort((a, b) => b.rows - a.rows),
    settings: Object.keys(o).filter((k) => !k.startsWith('__') && k !== BAK_KEY && !Array.isArray(o[k])).length,
    photos: Array.isArray(o.__photos) ? o.__photos.length : 0,
  };
}

/**
 * ➕ Adds a file's rows to what's here, without changing or removing anything: a row whose id isn't in a list yet is added;
 * settings and other single values are only filled in where there are none. Photos and files in it are kept too.
 * Returns how many rows were added.
 */
export async function mergeBackup(o: any, current: any, setKey: (k: string, v: any) => void) {
  validateBackup(o);
  const account = captureAccount();
  let added = 0;
  for (const [k, v] of Object.entries(o)) {
    account.assert();
    if (k.startsWith('__') || k === BAK_KEY || k === 'vault') continue;
    const here = current?.[k];
    if (Array.isArray(v)) {
      const have = new Set([].concat(here || []).map((r: any) => String(r?.id)));
      const fresh = v.filter((r: any) => r && r.id != null && !have.has(String(r.id)));
      if (fresh.length) { setKey(k, [...[].concat(here || []), ...fresh]); added += fresh.length; }
    } else if (here === undefined || here === null || here === '') setKey(k, v);
    else if (v && typeof v === 'object' && here && typeof here === 'object' && !Array.isArray(here)) {
      const missing = Object.fromEntries(Object.entries(v).filter(([f]) => here[f] === undefined || here[f] === ''));
      if (Object.keys(missing).length) setKey(k, { ...here, ...missing });
    }
  }
  const photos = Array.isArray(o.__photos) ? o.__photos.filter((x: any) => x && x.id && (String(x.data).startsWith('data:image/') || /^https?:\/\//.test(String(x.url)))) : [];
  const atts = Array.isArray(o.__att) ? o.__att.filter((x: any) => x && x.id && /^data:(image\/|application\/pdf|audio\/)/.test(String(x.data))) : [];
  for (const x of photos) { account.assert(); await photoDB.put(x); }
  for (const x of atts) { account.assert(); await attDB.put(x); }
  return added;
}

/** Why a backup failed, in a few words, for the warning in Settings › Backups. */
export const backupError = (e: any) => {
  const m = String(e?.message || e?.error_description || e?.details || e || '').trim();
  if (/unlock/i.test(m)) return 'your encrypted data is locked — unlock it in Settings, then it will back up';
  if (/statement timeout|canceling statement|timed? ?out|57014/i.test(m)) return 'the server took too long (the backup is very large)';
  if (/payload|too large|413/i.test(m)) return 'the backup is too large to save';
  if (/fetch|network|offline/i.test(m)) return 'no internet connection';
  return m.slice(0, 160) || 'unknown error';
};

export const fmtSize = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);
