'use client';
import { useEffect, useRef } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { useStore } from '@/lib/store';
import { RUN_KEY } from '@/lib/timerCore';
import { liveTimerNote, liveTimerOn } from '@/lib/liveTimer';

const LiveTimer = registerPlugin<any>('LiveTimer');
const android = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

/** runs on every page (ShellRuntime): the running timer in the notification bar while it runs, gone when it stops */
export function LiveTimerNotice() {
  const { S } = useStore();
  const run = liveTimerOn(S.prof) ? S[RUN_KEY] : null;
  const shown = useRef('');
  useEffect(() => {
    if (!android()) return;
    const put = () => {
      const n = liveTimerNote(run);
      const sig = n ? JSON.stringify(n) : '';
      if (sig === shown.current) return;
      shown.current = sig;
      if (n) LiveTimer.show(n).catch(async (e: any) => {
        // Android 13+: allowed to show notifications? ask once
        if (String(e?.message || e).includes('no-permission')) {
          try { const { LocalNotifications } = await import('@capacitor/local-notifications'); if ((await LocalNotifications.requestPermissions()).display === 'granted') { shown.current = ''; put(); } } catch {}
        }
      });
      else LiveTimer.clear().catch(() => {});
    };
    put();
    // a planned end passing: from counting down to counting up
    const t = setInterval(put, 15000);
    return () => clearInterval(t);
  }, [run?.task, run?.start, run?.plan, run?.cat, !!run]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
