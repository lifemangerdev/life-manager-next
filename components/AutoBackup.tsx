'use client';
import { useEffect, useRef } from 'react';
import { useStore } from '@/lib/store';
import { backupDue, backupError, bakSettings, pruneBackups, pruneSnapshots, snapshotDue, snapshotList, takeBackup, takeSnapshot } from '@/lib/backup';

/** Takes the scheduled backup (Settings › Backups) when due, prunes old ones, and saves a 10-minute restore point (Settings › Backup). */
let running = false, snapping = false;
export function AutoBackup() {
  const { S, authenticated, recordBackupStatus } = useStore();
  const latest = useRef(S);
  latest.current = S;
  const signedIn = useRef(authenticated);
  signedIn.current = authenticated;
  useEffect(() => {
    const check = async () => {
      const S = latest.current, b = bakSettings(S);
      if (running) return;
      pruneBackups().catch(() => {});
      if (!backupDue(b)) return;
      running = true;
      try {
        const at = await takeBackup(S, b, true);
        recordBackupStatus({ last: at, err: '' });
      } catch (e: any) {
        console.error('Automatic backup failed.', e);
        // tried again at the next check; Settings › Backups shows what went wrong
        recordBackupStatus({ err: `The last automatic backup failed (${new Date().toLocaleString('en-IN')}): ${backupError(e)}. It’s tried again every hour.` });
      } finally {
        running = false;
      }
    };
    // 🕰️ restore points: checked every minute, taken every 10 minutes while the app is open (and on launch)
    const snapCheck = async () => {
      if (snapping || !signedIn.current) return;
      snapping = true;
      try {
        const snaps = await snapshotList();
        if (snapshotDue(snaps)) await takeSnapshot(latest.current);
        else await pruneSnapshots();
      } catch (e) { console.error('Could not save a restore point.', e); }
      finally { snapping = false; }
    };
    const first = setTimeout(() => { check(); snapCheck(); }, 15000); // after the app has settled
    const hourly = setInterval(check, 3600e3);
    const everyMin = setInterval(snapCheck, 60e3);
    return () => { clearTimeout(first); clearInterval(hourly); clearInterval(everyMin); };
  }, [recordBackupStatus]);
  return null;
}
