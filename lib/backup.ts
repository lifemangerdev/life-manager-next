/*
 * Backups: a copy of all your data (the same file Settings › Export data downloads), saved in your account on a
 * schedule (Settings › Backups) and kept for as many as you choose. Taken while the app is open: on start and every
 * hour it checks whether one is due — your data only changes while the app is open, so none are missed.
 */
import { attDB, backupDB, photoDB, sealForStorage } from './store';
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

/** Save a backup in your account, then delete those older than KEEP_DAYS. */
export async function takeBackup(S: any, b: BakSettings, auto: boolean) {
  let data = await buildBackup(S, b.photos), photos = b.photos;
  const at = new Date().toISOString();
  try {
    await backupDB.put({ id: `bak-${Date.now()}`, at, size: JSON.stringify(data).length, photos, auto, data });
  } catch (err) {
    if (!photos) throw err;
    // too big with every photo: your data is what matters most, so that's still saved (photos stay in your account anyway)
    data = await buildBackup(S, false);
    photos = false;
    await backupDB.put({ id: `bak-${Date.now()}`, at, size: JSON.stringify(data).length, photos, auto, data });
  }
  await pruneBackups();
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

export const fmtSize = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);
