'use client';

import { useEffect, useRef, useState } from 'react';
import { captureAccount } from '@/lib/accountSession';
import { MAC_USAGE_KEY, MAC_USAGE_REFRESH, macUsageForDay, readMacUsage, updateMacUsage } from '@/lib/macUsage';
import { useStore } from '@/lib/store';
import { daysAgo, today } from '@/lib/util';
import { Hint } from './Crud';
import { Card, Empty } from './ui';

const OPT_IN = 'lifemgr-mac-usage-account';

function macBridge() {
  return (window as Window & {
    webkit?: { messageHandlers?: { lifeManagerMacUsage?: { postMessage: (action: string) => Promise<unknown> } } };
  }).webkit?.messageHandlers?.lifeManagerMacUsage;
}

export function MacUsageSync() {
  const { authenticated, S, setKey, readOnly } = useStore();
  const owner = captureAccount().id;
  const loaded = Boolean(S);
  const rowsRef = useRef<unknown>(S?.[MAC_USAGE_KEY]);
  useEffect(() => { rowsRef.current = S?.[MAC_USAGE_KEY]; }, [S]);

  useEffect(() => {
    const bridge = macBridge();
    const account = captureAccount();
    if (!bridge || !authenticated || !loaded || !owner || readOnly) return;
    let active = true;
    let inFlight = false;
    const refresh = async () => {
      try {
        if (!active || inFlight || localStorage.getItem(OPT_IN) !== account.id) return;
        inFlight = true;
        try {
          const usage = readMacUsage(await bridge.postMessage('snapshot'));
          if (!active || !usage || !account.current() || localStorage.getItem(OPT_IN) !== account.id) return;
          const previous = rowsRef.current;
          const updated = updateMacUsage(previous, usage);
          if (updated === previous) return;
          rowsRef.current = updated;
          setKey(MAC_USAGE_KEY, (rows: unknown) => account.current() ? updateMacUsage(rows, usage) : rows);
        } finally {
          inFlight = false;
        }
      } catch {
        // The next companion update retries if the web view or storage was unavailable.
      }
    };
    void refresh();
    window.addEventListener(MAC_USAGE_REFRESH, refresh);
    window.addEventListener('online', refresh);
    return () => {
      active = false;
      window.removeEventListener(MAC_USAGE_REFRESH, refresh);
      window.removeEventListener('online', refresh);
    };
  }, [authenticated, loaded, owner, setKey, readOnly]);

  return null;
}

export function MacAppUsage({ formatTime }: { formatTime: (seconds: number) => string }) {
  const { S, readOnly } = useStore();
  const [native, setNative] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState(false);
  const [yesterday, setYesterday] = useState(false);
  const account = captureAccount();
  useEffect(() => {
    setNative(Boolean(macBridge()));
    try {
      setEnabled(Boolean(account.id) && localStorage.getItem(OPT_IN) === account.id);
    } catch {
      setEnabled(false);
    }
  }, [account.id]);

  const toggle = () => {
    if (!account.id || !account.current()) return;
    try {
      if (enabled) localStorage.removeItem(OPT_IN);
      else localStorage.setItem(OPT_IN, account.id);
      setEnabled(!enabled);
      setError(false);
      window.dispatchEvent(new Event(MAC_USAGE_REFRESH));
    } catch {
      setError(true);
    }
  };
  const dates = Array.isArray(S?.[MAC_USAGE_KEY]);
  const rows = macUsageForDay(S?.[MAC_USAGE_KEY], yesterday ? daysAgo(1) : today());
  if (readOnly || (!native && !dates)) return null;
  return (
    <Card title="Mac app usage">
      {native && (
        <>
          <Hint>Sync app names and daily totals from this Mac to your Life Manager account.</Hint>
          <button className="btn" type="button" onClick={toggle}>{enabled ? 'Stop syncing this Mac' : 'Sync this Mac'}</button>
          {error && <Hint>Could not update the sync setting. Try again.</Hint>}
        </>
      )}
      <div className="sub" role="group" aria-label="Mac app usage period">
        <button type="button" className={!yesterday ? 'on' : ''} aria-pressed={!yesterday} onClick={() => setYesterday(false)}>Today</button>
        <button type="button" className={yesterday ? 'on' : ''} aria-pressed={yesterday} onClick={() => setYesterday(true)}>Yesterday</button>
      </div>
      {rows.length ? <div className="hb">
        {rows.map((app) => (
          <div className="hb-row" key={app.id}>
            <span className="hb-l" title={app.name}>{app.name}</span>
            <span className="hb-track" aria-hidden="true"><i style={{ width: `${rows[0].seconds ? 100 * app.seconds / rows[0].seconds : 0}%` }} /></span>
            <span className="hb-v">{app.seconds < 1 ? '<1s' : formatTime(app.seconds)}</span>
          </div>
        ))}
      </div> : <Empty>No Mac app usage synced for this day.</Empty>}
    </Card>
  );
}
