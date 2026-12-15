'use client';
import { useEffect, useState } from 'react';
import { useStore } from '@/lib/store';
import { stepsByDay } from '@/lib/healthConnect';
import { fmtDate, ld, today } from '@/lib/util';
import { Card, Empty, Pie, Stat, Stats, useChartMode, ChartModeToggle } from './ui';
import { AnalyticsOrderSurface } from './AnalyticsOrder';
import { Crud, Hint } from './Crud';
import { hcAvailability, hcConnect, hcNative, hcOn, hcOpenSettings, hcSync, useHcStatus } from './HealthSync';

/*
 * ❤️ Physical › Health Connect: connect the Android app to Health Connect (where Google Fit, Samsung Health and watches
 * keep your data), see the latest day's readings and the last 7 days, and each day's 🩺 Daily health. Steps, weight,
 * height and sleep go to their own places in Physical.
 */
const n = (v: number) => Math.round(v).toLocaleString('en-IN');
/** ❤️ connect / sync / permissions: in Physical › Health Connect and in ⚙️ Settings */
export function HealthConnectCard() {
  const { S, list, add, patch, setKey } = useStore();
  const p = S.prof || {};
  const on = hcOn(p), native = hcNative();
  const { status, last } = useHcStatus();
  const [avail, setAvail] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (native) hcAvailability().then(setAvail); }, [native]);
  const sync = (full = false) => hcSync(list, add, patch, full);
  const connect = async () => {
    setBusy(true);
    try {
      if (await hcConnect()) { setKey('prof', { ...p, hc: 'on' }); await sync(true); }
    } catch (e: any) { alert(`Couldn’t connect to Health Connect: ${e?.message || e}`); } finally { setBusy(false); }
  };
  const msg = status === 'syncing' ? '🔄 Syncing…' : status === 'denied' ? '⚠️ No access yet: tap 🔐 Permissions and allow the data you want here.' : status.startsWith('error:') ? `⚠️ ${status.slice(6)}` : status.startsWith('ok:') ? `✓ Synced${last ? ` ${new Date(last).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}` : ''} · ${status.slice(3)} change${status.slice(3) === '1' ? '' : 's'}` : '';
  return (
      <Card title="❤️ Health Connect (Google Fit)">
        {!native ? (
          <p className="mu" style={{ margin: 0 }}>Connect in the <b>Android app</b> (this same tab there). What it reads shows here on every device.{on ? ' It’s connected on your phone.' : ''}</p>
        ) : avail && avail !== 'Available' ? (
          <p style={{ margin: 0 }}>Health Connect isn’t {avail === 'NotInstalled' ? 'installed (or needs an update)' : 'available'} on this phone. <a href="https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata" target="_blank" rel="noopener noreferrer">Get Health Connect</a>, then come back.</p>
        ) : !on ? (
          <>
            <p style={{ marginTop: 0 }}>Read your steps, distance, calories, heart rate, sleep, weight and more from Health Connect: Google Fit, Samsung Health and most watches save there.</p>
            <button type="button" className="btn" disabled={busy} onClick={connect}>{busy ? 'Connecting…' : '❤️ Connect Health Connect'}</button>
          </>
        ) : (
          <div className="lbar" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'flex-start' }}>
            <button type="button" className="btn" disabled={status === 'syncing'} onClick={() => sync()}>🔄 Sync now</button>
            <button type="button" className="fclear" onClick={() => sync(true)}>⏪ Re-read 30 days</button>
            <button type="button" className="fclear" onClick={hcOpenSettings}>🔐 Permissions</button>
            <button type="button" className="fclear" onClick={() => { if (confirm('Stop reading from Health Connect? What was read stays.')) setKey('prof', { ...p, hc: 'off' }); }}>⏏️ Disconnect</button>
          </div>
        )}
        {native && on && msg ? <p className="mu" style={{ margin: '8px 0 0', fontSize: 13 }} role="status">{msg}</p> : null}
        <Hint>Using Google Fit? Let Fit share into Health Connect: on Android 14 and newer, open the phone’s <b>Settings › Security &amp; privacy › Privacy › Health Connect › App permissions › Fit</b> and allow all (the Fit app has no “Sync” switch there any more); on Android 13 and older, in the Fit app: Profile › ⚙️ Settings › <b>Sync Fit with Health Connect</b> (or Manage connected apps › Health Connect). The app reads when it opens and every 30 minutes; 👟 steps, ⚖️ weight, 📏 height and 😴 sleep go to their own places in Physical, the rest in 🩺 Daily health.</Hint>
      </Card>
  );
}

export function HealthConnectTab() {
  const { S, list } = useStore();
  const on = hcOn(S.prof || {});
  const [mode, setMode] = useChartMode('hc-week');

  const days = list('hday').slice().sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)));
  const steps = stepsByDay(list('stp'));
  const t = today();
  const latest = days[0];
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - i); return ld(d); }).reverse();
  const label = (d: string) => (d === t ? 'Today' : new Date(d + 'T12:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }));
  const byDate = Object.fromEntries(days.map((r: any) => [r.date, r]));
  const series = (f: (d: string) => number) => Object.fromEntries(week.map((d) => [label(d), f(d)]).filter(([, v]) => +v > 0));
  const stepWeek = series((d) => steps[d] || 0), calWeek = series((d) => +byDate[d]?.acal || 0), exWeek = series((d) => +byDate[d]?.exMin || 0);

  return (
    <>
      <HealthConnectCard />
      {latest || Object.keys(stepWeek).length ? (
        <AnalyticsOrderSurface id="health-connect-week">
        <>
          <Stats>
            <Stat l="👟 Steps today" v={steps[t] ? n(steps[t]) : '—'} />
            {latest ? <>
              <Stat l="🛣️ Distance" v={latest.dist ? `${latest.dist} km` : '—'} s={fmtDate(latest.date)} />
              <Stat l="🔥 Active calories" v={latest.acal ? `${n(latest.acal)} kcal` : '—'} s={latest.tcal ? `${n(latest.tcal)} kcal in all` : ''} />
              <Stat l="🏃 Exercise" v={latest.exMin ? `${latest.exMin} min` : '—'} s={latest.exN ? `${latest.exN} workout${latest.exN === 1 ? '' : 's'}` : ''} />
              <Stat l="❤️ Heart rate" v={latest.hrAvg ? `${latest.hrAvg} bpm` : '—'} s={[latest.hrRest ? `resting ${latest.hrRest}` : '', latest.hrMin ? `${latest.hrMin}–${latest.hrMax}` : ''].filter(Boolean).join(' · ')} />
              {latest.spo2 ? <Stat l="🩸 Blood oxygen" v={`${latest.spo2}%`} /> : null}
              {latest.bp ? <Stat l="🩺 Blood pressure" v={latest.bp} /> : null}
              {latest.fat ? <Stat l="🧈 Body fat" v={`${latest.fat}%`} /> : null}
            </> : null}
          </Stats>
          <div className="lbar" style={{ justifyContent: 'flex-end', margin: '10px 0' }}><ChartModeToggle mode={mode} setMode={setMode} /></div>
          <div className="an-grid">
            {Object.keys(stepWeek).length ? <Pie title="👟 Steps (last 7 days)" mode={mode} data={stepWeek} fmt={n} /> : null}
            {Object.keys(calWeek).length ? <Pie title="🔥 Active calories (last 7 days)" mode={mode} data={calWeek} fmt={(v) => `${n(v)} kcal`} /> : null}
            {Object.keys(exWeek).length ? <Pie title="🏃 Exercise minutes (last 7 days)" mode={mode} data={exWeek} fmt={(v) => `${v} min`} /> : null}
          </div>
        </>
        </AnalyticsOrderSurface>
      ) : on ? <Empty>Nothing read yet: 🔄 Sync now.</Empty> : null}
      <h3>🩺 Daily health</h3>
      <Crud k="hday" editable confirmDelete="day" addLabel="Add a day" defaults={{ date: today() }} empty="No days yet: they fill in from Health Connect, or ＋ add one yourself." />
    </>
  );
}
