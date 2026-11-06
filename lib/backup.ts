/*
 * Backups: a copy of all your data (the same file Settings › Export data downloads), saved in your account on a
 * schedule (Settings › Backups) and kept for as many as you choose. Taken while the app is open: on start and every
 * hour it checks whether one is due — your data only changes while the app is open, so none are missed.
 */
import { attDB, backupDB, backupId, photoDB, sealForStorage } from './store';
import { readUsage, writeUsage } from './usage';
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
  const all = await backupDB.list(); // newest first
  const cut = Date.now() - KEEP_DAYS * 864e5;
  for (const x of all.slice(1)) if (new Date(x.at).getTime() < cut) await backupDB.remove(x.id);
}

/** Whether a scheduled backup is due now. */
export const backupDue = (b: BakSettings) => b.freq !== 'off' && (!b.last || Date.now() - new Date(b.last).getTime() >= DAYS[b.freq] * 864e5 - 60e3);

/** The export / backup file: all sections (not the backup settings), app usage, and photos + files if asked. */
export async function buildBackup(S: any, photos: boolean) {
  // encrypted fields stay encrypted in the file
  const o: any = { ...(await sealForStorage(S)), __usage: readUsage() };
  delete o[BAK_KEY];
  if (photos) {
    o.__photos = await photoDB.all();
    o.__att = await attDB.all();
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
export async function readBackup(id: string) {
  const x = await backupDB.get(id);
  if (!x?.gz) return x;
  const bytes = Uint8Array.from(atob(x.gz), (c) => c.charCodeAt(0));
  const text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  const { gz: _, ...rest } = x;
  return { ...rest, data: JSON.parse(text) };
}
async function saveBackup(data: any, photos: boolean, auto: boolean, at: string) {
  const text = JSON.stringify(data);
  const id = backupId(new Date(at).getTime(), text.length, photos, auto);
  await backupDB.put({ id, at, size: text.length, photos, auto, gz: await pack(text) });
}

/** Save a backup in your account, then delete those older than KEEP_DAYS. */
export async function takeBackup(S: any, b: BakSettings, auto: boolean) {
  let data: any, photos = b.photos;
  const at = new Date().toISOString();
  try {
    data = await buildBackup(S, photos);
    await saveBackup(data, photos, auto, at);
  } catch (err) {
    if (!photos) throw err;
    // too big with every photo, or the photos couldn't all be read: your data is what matters most, so that's still saved
    // (photos stay in your account anyway)
    console.error('Backup with photos failed, saving it without them.', err);
    photos = false;
    data = await buildBackup(S, false);
    await saveBackup(data, photos, auto, at);
  }
  // the backup is saved by now: tidying up old ones failing doesn't undo that, and it's tried again at the next check
  await pruneBackups().catch((e) => console.error('Could not delete old backups.', e));
  if (b.dl) downloadBackup(data, `life-manager-backup-${at.slice(0, 16).replace('T', '-').replace(':', '')}.json`);
  return at;
}

/**
 * Put a backup / export file's contents back: every section is replaced (your backup settings are kept), and its
 * photos and files too when it has them. Throws when it isn't a backup.
 */
export async function applyBackup(o: any, replaceAll: (data: any) => void, keep: any) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('not a backup');
  o = { ...o };
  const photos = Array.isArray(o.__photos) ? o.__photos.filter((x: any) => x && x.id && (String(x.data).startsWith('data:image/') || /^https?:\/\//.test(String(x.url)))) : null;
  const atts = Array.isArray(o.__att) ? o.__att.filter((x: any) => x && x.id && /^data:(image\/|application\/pdf|audio\/)/.test(String(x.data))) : null;
  const usage = o.__usage && typeof o.__usage === 'object' && !Array.isArray(o.__usage) ? o.__usage : null;
  delete o.__photos; delete o.__att; delete o.__usage;
  if (usage) writeUsage(usage);
  replaceAll({ ...o, ...(keep ? { [BAK_KEY]: keep } : {}) });
  if (photos) { await photoDB.clear(); for (const x of photos) await photoDB.put(x); }
  if (atts) { await attDB.clear(); for (const x of atts) await attDB.put(x); }
}

/** What an export / backup file holds: each list with how many rows (and how many of those aren't in `current` yet). */
export function backupSummary(o: any, current: any) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('not a backup');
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
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('not a backup');
  let added = 0;
  for (const [k, v] of Object.entries(o)) {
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
  for (const x of photos) await photoDB.put(x);
  for (const x of atts) await attDB.put(x);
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
