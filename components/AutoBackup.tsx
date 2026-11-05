'use client';
import { useEffect, useRef } from 'react';
import { useStore } from '@/lib/store';
import { BAK_KEY, backupDue, backupError, bakSettings, pruneBackups, takeBackup } from '@/lib/backup';

/** Takes the scheduled backup (Settings › Backups) when one is due, and deletes those over a week old: checked when the app opens and every hour. */
let running = false;
export function AutoBackup() {
  const { S, setKey } = useStore();
  const latest = useRef(S);
  latest.current = S;
  useEffect(() => {
    const check = async () => {
      const S = latest.current, b = bakSettings(S);
      if (running) return;
      pruneBackups().catch(() => {});
      if (!backupDue(b)) return;
      running = true;
      try {
        const at = await takeBackup(S, b, true);
        setKey(BAK_KEY, { ...b, last: at, err: '' });
      } catch (e: any) {
        console.error('Automatic backup failed.', e);
        // tried again at the next check; Settings › Backups shows what went wrong
        setKey(BAK_KEY, { ...b, err: `The last automatic backup failed (${new Date().toLocaleString('en-IN')}): ${backupError(e)}. It’s tried again every hour.` });
      } finally {
        running = false;
      }
    };
    const first = setTimeout(check, 15000); // after the app has settled
    const hourly = setInterval(check, 3600e3);
    return () => { clearTimeout(first); clearInterval(hourly); };
  }, [setKey]);
  return null;
}
