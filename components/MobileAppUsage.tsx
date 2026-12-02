'use client';

import { Capacitor } from '@capacitor/core';
import { useEffect, useState } from 'react';
import { Card, Empty } from './ui';
import { Hint } from './Crud';

type Period = 'today' | 'yesterday';
type App = { id: string; label: string; ms: number };
type Result =
  | { period: Period; status: 'ready'; apps: App[] }
  | { period: Period; status: 'permission' | 'error' }
  | { status: 'settings-error' };
type Channel = {
  postMessage: (request: Period | 'settings') => void;
  onmessage: ((event: MessageEvent<string>) => void) | null;
};

function channel() {
  return (window as Window & { lifeManagerMobileUsage?: Channel }).lifeManagerMobileUsage;
}

export function MobileAppUsage({ formatTime }: { formatTime: (seconds: number) => string }) {
  const [android, setAndroid] = useState(false);
  const [supported, setSupported] = useState(false);
  const [period, setPeriod] = useState<Period>('today');
  const [result, setResult] = useState<Result>();
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const bridge = channel();
    setAndroid(Capacitor.getPlatform() === 'android');
    setSupported(Boolean(bridge));
    if (!bridge) return;

    let timeout: ReturnType<typeof setTimeout>;
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      clearTimeout(timeout);
      timeout = setTimeout(() => setResult({ period, status: 'error' }), 8000);
      bridge.postMessage(period);
    };
    bridge.onmessage = (event) => {
      const response: Result = JSON.parse(event.data);
      if (response.status !== 'settings-error' && response.period !== period) return;
      clearTimeout(timeout);
      setResult(response);
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    const interval = setInterval(refresh, 30_000);
    return () => {
      clearTimeout(timeout);
      clearInterval(interval);
      bridge.onmessage = null;
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [period, retry]);

  if (!android && !supported) return null;
  const current = result && (result.status === 'settings-error' || result.period === period) ? result : undefined;
  return (
    <Card title="Android app usage">
      {!supported ? (
        <Hint>Update the <a href="/download/LifeManager.apk" download>Life Manager Android app</a> to see phone usage by app.</Hint>
      ) : (
        <>
          <div className="sub" role="group" aria-label="Android app usage period">
            {(['today', 'yesterday'] as const).map((day) => (
              <button key={day} type="button" className={period === day ? 'on' : ''} aria-pressed={period === day} onClick={() => setPeriod(day)}>
                {day === 'today' ? 'Today' : 'Yesterday'}
              </button>
            ))}
          </div>
          {!current && <Hint>Loading app usage…</Hint>}
          {current?.status === 'permission' && (
            <>
              <Hint>Allow Usage access for Life Manager in Android Settings to see how long each app was on screen. Your usage stays on this phone.</Hint>
              <button type="button" onClick={() => channel()?.postMessage('settings')}>Open Usage access settings</button>
            </>
          )}
          {current?.status === 'settings-error' && <Hint>Open Android Settings and search for Usage access, then allow Life Manager.</Hint>}
          {current?.status === 'error' && (
            <>
              <Hint>Android app usage is temporarily unavailable.</Hint>
              <button type="button" onClick={() => { setResult(undefined); setRetry((value) => value + 1); }}>Retry</button>
            </>
          )}
          {current?.status === 'ready' && (current.apps.length ? (
            <div className="hb">
              {current.apps.map((app) => (
                <div className="hb-row" key={app.id}>
                  <span className="hb-l" title={app.label}>{app.label}</span>
                  <span className="hb-track" aria-hidden="true"><i style={{ width: `${100 * app.ms / current.apps[0].ms}%` }} /></span>
                  <span className="hb-v">{app.ms < 1000 ? '<1s' : formatTime(app.ms / 1000)}</span>
                </div>
              ))}
            </div>
          ) : <Empty>No Android app usage recorded for this day.</Empty>)}
        </>
      )}
    </Card>
  );
}
