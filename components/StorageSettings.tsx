'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Bar, Card, ChartModeToggle, Empty, Pie, Stat, Stats, useChartMode } from './ui';
import {
  formatBytes, measureCloud, measureIndexedDb, measureLocalStorage, measureOriginEstimate, measureSections, sectionContentsLabel,
  type CloudInfo, type IndexedDbInfo, type LocalStorageInfo, type OriginEstimate, type SectionsSizeInfo,
} from '@/lib/storageSize';
import { KEEP_DAYS, SNAP_KEEP_HOURS } from '@/lib/backup';

type DeviceInfo = { ls: LocalStorageInfo; idb: IndexedDbInfo; origin: OriginEstimate };

type SourceRow = { key: string; label: string; note: string; bytes: number; records: string };

/** Friendly grouping of IndexedDB stores and localStorage into sources the user can understand. */
function localSourceRows(dev: DeviceInfo | null): SourceRow[] {
  if (!dev) return [];
  const rows: SourceRow[] = [];
  for (const db of dev.idb.databases) {
    if (db.error && db.bytes === 0 && !db.stores.length) continue; // listed under details with its error
    if (db.name === 'lifemgr-offline') {
      for (const s of db.stores) {
        if (s.name === 'snap') rows.push({ key: `${db.name}/${s.name}`, label: '📴 Offline data copy', note: 'Your data kept on this device so the app works offline', bytes: s.bytes, records: s.rows ? `${s.rows}` : '0' });
        else if (s.name === 'outbox') rows.push({ key: `${db.name}/${s.name}`, label: '📤 Offline uploads waiting', note: 'Photos and files added offline; uploaded automatically when back online', bytes: s.bytes, records: s.rows ? `${s.rows} waiting` : '0' });
        else rows.push({ key: `${db.name}/${s.name}`, label: `Offline store: ${s.name}`, note: db.name, bytes: s.bytes, records: `${s.rows}` });
      }
    } else if (db.name === 'lifemgr-small-photos') {
      rows.push({ key: db.name, label: '🖼️ Small photo cache', note: 'Tiny copies shown instantly while full photos load', bytes: db.bytes, records: `${db.rows.toLocaleString('en-IN')} cached` });
    } else if (db.name === 'lifemgr-photo-list') {
      rows.push({ key: db.name, label: '🗂️ Photo list cache', note: 'Thumbnails saved from your last visit, so Photos opens fast', bytes: db.bytes, records: `${db.rows.toLocaleString('en-IN')}` });
    } else if (db.name === 'lifemgr-photos') {
      rows.push({ key: db.name, label: '🗄️ Old browser photos', note: 'Photos/files saved in this browser before account sync (lifemgr-photos)', bytes: db.bytes, records: `${db.rows.toLocaleString('en-IN')}` });
    } else {
      rows.push({ key: db.name, label: `🗄️ ${db.name}`, note: 'Browser database', bytes: db.bytes, records: `${db.rows.toLocaleString('en-IN')}` });
    }
  }
  if (dev.ls.available) {
    rows.push({ key: 'localStorage', label: '⚙️ Browser local storage', note: 'Small preferences, chart settings and sign-in session', bytes: dev.ls.total, records: `${dev.ls.count} keys` });
  }
  // If the browser reports more origin usage than the raw rows we summed, show what makes up the difference (caches, service worker).
  if (dev.origin.usage != null) {
    const measured = rows.reduce((a, r) => a + r.bytes, 0);
    if (dev.origin.usage - measured > 0) {
      rows.push({ key: 'browser-other', label: '🌐 Browser caches & site files', note: 'Service worker, Cache Storage and other files counted by the browser', bytes: dev.origin.usage - measured, records: '—' });
    }
  }
  return rows.filter((r) => r.bytes > 0).sort((a, b) => b.bytes - a.bytes);
}

/** Adds `data` into a Pie record without losing rows whose labels happen to match. */
function addSlice(acc: Record<string, number>, label: string, bytes: number) {
  if (bytes > 0) acc[label] = (acc[label] || 0) + bytes;
}

export function StorageSettings({ S }: { S: Record<string, any> }) {
  const [dev, setDev] = useState<DeviceInfo | null>(null);
  const [sec, setSec] = useState<SectionsSizeInfo | null>(null);
  const [cloud, setCloud] = useState<CloudInfo | null>(null);
  const [loadingLocal, setLoadingLocal] = useState(true);
  const [loadingCloud, setLoadingCloud] = useState(true);
  const [cloudFailed, setCloudFailed] = useState(false);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const [mode, setMode] = useChartMode('storage-charts');
  const sRef = useRef(S);
  sRef.current = S;
  const runRef = useRef<{ cancelled: boolean } | null>(null);

  const run = () => {
    if (runRef.current) runRef.current.cancelled = true;
    const token = { cancelled: false };
    runRef.current = token;
    const stale = () => token.cancelled;
    setLoadingLocal(true);
    setLoadingCloud(true);
    setCloudFailed(false);

    void (async () => {
      try {
        const ls = measureLocalStorage();
        const [idb, origin] = await Promise.all([measureIndexedDb(), measureOriginEstimate()]);
        if (!stale()) setDev({ ls, idb, origin });
      } catch { /* leave prior local measurements; localStorage may still be unavailable */ }
    })();

    void (async () => {
      try {
        const sections = await measureSections(sRef.current || {}, token);
        if (!stale()) setSec(sections);
      } catch { /* leave prior section sizes */ } finally {
        if (!stale()) setLoadingLocal(false);
      }
    })();

    void (async () => {
      try {
        const c = await measureCloud();
        if (stale()) return;
        setCloud(c);
      } catch {
        if (!stale()) setCloudFailed(true);
      } finally {
        if (!stale()) { setLoadingCloud(false); setCheckedAt(Date.now()); }
      }
    })();
  };

  useEffect(() => {
    run();
    return () => { if (runRef.current) runRef.current.cancelled = true; };
    // only on open (or Refresh click): live edits to S must not re-download cloud samples on every keystroke
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sources = useMemo(() => localSourceRows(dev), [dev]);
  const sourceTotal = useMemo(() => sources.reduce((a, r) => a + r.bytes, 0), [sources]);
  const localPie = useMemo(() => {
    const acc: Record<string, number> = {};
    for (const r of sources) addSlice(acc, r.label, r.bytes);
    return acc;
  }, [sources]);
  const sectionPie = useMemo(() => {
    const acc: Record<string, number> = {};
    for (const s of sec?.sections || []) addSlice(acc, s.label, s.bytes);
    return acc;
  }, [sec]);
  const cloudPie = useMemo(() => {
    const acc: Record<string, number> = {};
    if (cloud && cloud.online) {
      addSlice(acc, '🖼️ Photos', cloud.photos.bytes);
      addSlice(acc, '📎 Attachments', cloud.attachments.bytes);
      addSlice(acc, '🗄️ Backups', cloud.backups.bytes);
      addSlice(acc, '🕰️ Restore points', cloud.snapshots.bytes);
    }
    return acc;
  }, [cloud]);

  const origin = dev?.origin;
  const quota = origin?.quota && origin.quota > 0 ? origin.quota : undefined;
  const usage = origin?.usage;
  const quotaPct = quota && usage != null ? (usage / quota) * 100 : undefined;

  // Stat 3: cloud photos & files
  const cloudFiles = (() => {
    if (!cloud) return { v: '…', s: 'Checking account…' };
    if (!cloud.online) return { v: '—', s: 'Offline — reconnect to check' };
    const { photos, attachments } = cloud;
    if (photos.error && attachments.error) return { v: '—', s: 'Couldn’t reach your account' };
    const bytes = (photos.error ? 0 : photos.bytes) + (attachments.error ? 0 : attachments.bytes);
    const approx = photos.estimated || attachments.estimated;
    return {
      v: `${approx ? '≈ ' : ''}${formatBytes(bytes)}`,
      s: `${photos.error ? '—' : photos.count.toLocaleString('en-IN')} photos · ${attachments.error ? '—' : attachments.count.toLocaleString('en-IN')} files`,
    };
  })();

  // Stat 4: backups & restore points
  const cloudBaks = (() => {
    if (!cloud) return { v: '…', s: 'Checking account…' };
    if (cloud.backups.error && cloud.snapshots.error) return { v: '—', s: cloud.online ? 'Couldn’t reach your account' : 'Offline — reconnect to check' };
    const bytes = (cloud.backups.error ? 0 : cloud.backups.bytes) + (cloud.snapshots.error ? 0 : cloud.snapshots.bytes);
    return {
      v: formatBytes(bytes),
      s: `${cloud.backups.error ? '—' : cloud.backups.count} backups · ${cloud.snapshots.error ? '—' : cloud.snapshots.count} restore points`,
    };
  })();

  const busy = loadingLocal || loadingCloud;
  const showLocalRows = sources.length > 0;
  const sections = sec?.sections || [];

  return (
    <>
      <div className="lbar" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
        <small className="mu">{checkedAt ? `Checked at ${new Date(checkedAt).toLocaleTimeString()}` : 'Checking storage on this device and in your account…'}</small>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <ChartModeToggle mode={mode} setMode={setMode} />
          <button type="button" className="btn" onClick={run} disabled={busy}>{busy ? 'Checking…' : '🔄 Refresh'}</button>
        </div>
      </div>

      <Stats>
        <Stat
          l="💻 This device (browser)"
          v={usage != null ? formatBytes(usage) : dev ? formatBytes(sourceTotal) : '…'}
          s={quotaPct != null && quota ? `${quotaPct < 0.1 && quotaPct > 0 ? quotaPct.toFixed(2) : quotaPct.toFixed(1)}% of ${formatBytes(quota)} browser space` : loadingLocal ? 'Measuring…' : 'Measured in this browser'}
          c={quotaPct != null && quotaPct > 90 ? 'var(--rd)' : undefined}
        />
        <Stat l="📦 App data (lists & settings)" v={sec ? formatBytes(sec.totalBytes) : '…'} s={sec ? `${sec.nonEmpty.toLocaleString('en-IN')} sections · ${sec.totalRows.toLocaleString('en-IN')} list items` : 'Measuring…'} />
        <Stat l="🖼️ Cloud photos & files" v={cloudFiles.v} s={cloudFiles.s} />
        <Stat l="🗄️ Backups & restore points" v={cloudBaks.v} s={cloudBaks.s} />
      </Stats>

      <div className="an-grid">
        {showLocalRows ? <Pie title="💻 This device by source" data={localPie} mode={mode} fmt={formatBytes} /> : <Card title="💻 This device by source">{!dev ? <p className="mu" role="status">Measuring…</p> : <Empty>Nothing stored on this device yet (or not measurable in this browser).</Empty>}</Card>}
        <Pie title="📦 App data by section" data={sectionPie} mode={mode} fmt={formatBytes} />
        {cloud && !cloud.online
          ? <Card title="☁️ Cloud (your account)"><Empty>Offline — reconnect to check cloud storage.</Empty></Card>
          : cloudFailed && !cloud
            ? <Card title="☁️ Cloud (your account)"><Empty>Couldn’t check cloud storage — tap Refresh to try again.</Empty></Card>
            : loadingCloud && !Object.keys(cloudPie).length
              ? <Card title="☁️ Cloud (your account)"><p className="mu" role="status">Checking account storage…</p></Card>
              : <Pie title="☁️ Cloud (your account)" data={cloudPie} mode={mode} fmt={formatBytes} />}
      </div>

      <Card title="💻 Storage on this device — where it goes">
        <p className="mu" style={{ marginTop: 0 }}>
          What this browser keeps locally (offline copy of your data, photo caches and settings). Another phone or computer signed into your account keeps its own copy — and all of it is separate from your cloud account above.
        </p>
        {quota ? (
          <div style={{ margin: '0 0 12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 5, gap: 8, flexWrap: 'wrap' }}>
              <span>Space available to this browser</span>
              <b>{quotaPct != null ? `${quotaPct < 0.1 && quotaPct > 0 ? quotaPct.toFixed(2) : quotaPct.toFixed(1)}% used` : ''}</b>
            </div>
            <Bar pct={quotaPct ?? 0} cls={quotaPct != null && quotaPct > 90 ? 'o' : quotaPct != null && quotaPct > 75 ? 'w' : ''} />
            <p className="mu" style={{ fontSize: 12, margin: '6px 0 0' }}>
              {usage != null ? <><b>{formatBytes(usage)}</b> used of {formatBytes(quota)} · {formatBytes(Math.max(0, quota - usage))} free. </> : <>Up to {formatBytes(quota)}. </>}
              (Quota is what the browser allows this site, not the whole device.)
            </p>
          </div>
        ) : (
          <p className="mu" style={{ fontSize: 13 }}>This browser didn’t report a storage quota (common in private browsing or older browsers). Direct measurements of the app’s browser storage are below.</p>
        )}
        {origin?.persisted != null ? (
          <p className="mu" style={{ fontSize: 12, marginTop: 0 }}>
            {origin.persisted
              ? '✅ Persistent storage is on: the browser won’t automatically clear your offline data when disk space gets tight.'
              : 'ℹ️ Standard storage: the browser may clear cached data on its own if the device runs very low on space (your cloud account is never affected).'}
          </p>
        ) : null}
        {showLocalRows ? (
          <div className="tw">
            <table>
              <thead><tr><th>Source</th><th>Records</th><th style={{ textAlign: 'right' }}>Size</th><th style={{ minWidth: 130 }}>Share</th></tr></thead>
              <tbody>
                {sources.map((r) => {
                  const share = sourceTotal ? (r.bytes / sourceTotal) * 100 : 0;
                  return (
                    <tr key={r.key}>
                      <td><b>{r.label}</b><br /><small className="mu">{r.note}</small></td>
                      <td>{r.records}</td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{formatBytes(r.bytes)}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ flex: 1 }}><Bar pct={share} /></div>
                          <small className="mu" style={{ minWidth: 36, textAlign: 'right' }}>{Math.round(share)}%</small>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                <tr>
                  <td><b>Total on this device</b></td>
                  <td></td>
                  <td style={{ textAlign: 'right' }}><b>{formatBytes(sourceTotal)}</b></td>
                  <td><small className="mu">100%</small></td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mu" style={{ marginBottom: 0 }}>{!dev ? 'Measuring local storage…' : 'No app data is currently stored in this browser’s IndexedDB or localStorage (it may all be in memory for this session).'}</p>
        )}

        <details style={{ marginTop: 12 }}>
          <summary className="mu" style={{ cursor: 'pointer', fontSize: 13 }}>Technical details: IndexedDB databases & localStorage keys</summary>
          {dev?.idb.supported ? (
            <div className="tw" style={{ marginTop: 8 }}>
              <table>
                <thead><tr><th>IndexedDB database</th><th>Object stores</th><th style={{ textAlign: 'right' }}>Records</th><th style={{ textAlign: 'right' }}>Size</th></tr></thead>
                <tbody>
                  {dev.idb.databases.length ? dev.idb.databases.map((d) => (
                    <tr key={d.name}>
                      <td>{d.name}{d.error ? <><br /><small className="mu">{d.error}</small></> : null}{d.partial ? <><br /><small className="mu">Partly measured (very large store)</small></> : null}</td>
                      <td><small className="mu">{d.stores.length ? d.stores.map((s) => `${s.name} (${formatBytes(s.bytes)})`).join(', ') : '—'}</small></td>
                      <td style={{ textAlign: 'right' }}>{d.rows.toLocaleString('en-IN')}</td>
                      <td style={{ textAlign: 'right' }}>{formatBytes(d.bytes)}</td>
                    </tr>
                  )) : <tr><td colSpan={4} className="mu">No IndexedDB databases found in this browser.</td></tr>}
                </tbody>
              </table>
            </div>
          ) : <p className="mu" style={{ fontSize: 12 }}>IndexedDB is not available in this browser.</p>}
          {dev?.ls.available ? (
            dev.ls.top.length ? (
              <div className="tw" style={{ marginTop: 8 }}>
                <table>
                  <thead><tr><th>Largest localStorage keys</th><th style={{ textAlign: 'right' }}>Size</th></tr></thead>
                  <tbody>{dev.ls.top.map((k) => <tr key={k.key}><td><small style={{ wordBreak: 'break-all' }}>{k.key}</small></td><td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{formatBytes(k.bytes)}</td></tr>)}</tbody>
                </table>
              </div>
            ) : <p className="mu" style={{ fontSize: 12, marginBottom: 0 }}>localStorage is empty.</p>
          ) : <p className="mu" style={{ fontSize: 12, marginBottom: 0 }}>localStorage isn’t accessible in this browser mode.</p>}
        </details>
      </Card>

      <Card title="📦 App data by section">
        <p className="mu" style={{ marginTop: 0 }}>
          Size of each list and settings section as JSON (the data saved to your account’s data table, before compression). Photos and files are stored separately and counted in Cloud below.
        </p>
        {!sec ? (
          <p className="mu" role="status">Measuring sections…</p>
        ) : sections.length ? (
          <>
            <div className="tw">
              <table>
                <thead><tr><th>Section</th><th>Contents</th><th style={{ textAlign: 'right' }}>Size</th><th style={{ minWidth: 130 }}>Share</th></tr></thead>
                <tbody>
                  {sections.slice(0, 15).map((s) => {
                    const share = sec.totalBytes ? (s.bytes / sec.totalBytes) * 100 : 0;
                    return (
                      <tr key={s.key}>
                        <td>{s.label}{s.label !== s.key ? <small className="mu"> ({s.key})</small> : null}</td>
                        <td>{sectionContentsLabel(s)}</td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{formatBytes(s.bytes)}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div style={{ flex: 1 }}><Bar pct={share} /></div>
                            <small className="mu" style={{ minWidth: 40, textAlign: 'right' }}>{share < 1 && share > 0 ? `${share.toFixed(1)}%` : `${Math.round(share)}%`}</small>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {sections.length > 15 ? (
              <details style={{ marginTop: 10 }}>
                <summary className="mu" style={{ cursor: 'pointer', fontSize: 13 }}>Show the other {sections.length - 15} sections (all {sections.length} sections, {formatBytes(sec.totalBytes)})</summary>
                <div className="tw" style={{ marginTop: 8 }}>
                  <table>
                    <thead><tr><th>Section</th><th>Contents</th><th style={{ textAlign: 'right' }}>Size</th></tr></thead>
                    <tbody>
                      {sections.slice(15).map((s) => (
                        <tr key={s.key}>
                          <td>{s.label}{s.label !== s.key ? <small className="mu"> ({s.key})</small> : null}</td>
                          <td>{sectionContentsLabel(s)}</td>
                          <td style={{ textAlign: 'right' }}>{formatBytes(s.bytes)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            ) : null}
          </>
        ) : (
          <Empty>No app data in memory yet.</Empty>
        )}
      </Card>

      <Card title="☁️ In your account (cloud storage)">
        <p className="mu" style={{ marginTop: 0 }}>Saved in Supabase and shared across every device you sign in on. This is what counts against your cloud database and file storage.</p>
        {cloudFailed && !cloud ? (
          <p className="mu" role="status" style={{ marginBottom: 0 }}>Couldn’t check cloud storage right now. Tap Refresh to try again.</p>
        ) : !cloud ? (
          <p className="mu" role="status">Checking account storage…</p>
        ) : !cloud.online ? (
          <p className="mu" style={{ marginBottom: 0 }}>📴 You’re offline right now. Connect to the internet and tap Refresh to check your cloud storage.</p>
        ) : (
          <>
            <div className="tw">
              <table>
                <thead><tr><th>Where</th><th>Items</th><th style={{ textAlign: 'right' }}>Size</th><th>How it’s measured</th></tr></thead>
                <tbody>
                  <tr>
                    <td><b>🖼️ Photos</b></td>
                    <td>{cloud.photos.error ? '—' : cloud.photos.count.toLocaleString('en-IN')}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{cloud.photos.error ? '—' : `${cloud.photos.estimated ? '≈ ' : ''}${formatBytes(cloud.photos.bytes)}`}</td>
                    <td><small className="mu">{cloud.photos.error ? 'Couldn’t check right now' : cloud.photos.estimated ? `Estimated from ${cloud.photos.sampleCount} of ${cloud.photos.count.toLocaleString('en-IN')} photos` : 'Measured directly'}</small></td>
                  </tr>
                  <tr>
                    <td><b>📎 Attachments</b></td>
                    <td>{cloud.attachments.error ? '—' : cloud.attachments.count.toLocaleString('en-IN')}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{cloud.attachments.error ? '—' : `${cloud.attachments.estimated ? '≈ ' : ''}${formatBytes(cloud.attachments.bytes)}`}</td>
                    <td><small className="mu">{cloud.attachments.error ? 'Couldn’t check right now' : cloud.attachments.estimated ? `Estimated from ${cloud.attachments.sampleCount} of ${cloud.attachments.count.toLocaleString('en-IN')} files` : 'Measured directly'}</small></td>
                  </tr>
                  <tr>
                    <td><b>🗄️ Scheduled backups</b></td>
                    <td>{cloud.backups.error ? '—' : cloud.backups.count.toLocaleString('en-IN')}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{cloud.backups.error ? '—' : formatBytes(cloud.backups.bytes)}</td>
                    <td><small className="mu">{cloud.backups.error ? 'Couldn’t check right now' : `Uncompressed JSON size (same as Backup tab); ${cloud.backups.withPhotos} with photos, stored gzipped`}</small></td>
                  </tr>
                  <tr>
                    <td><b>🕰️ Restore points</b></td>
                    <td>{cloud.snapshots.error ? '—' : cloud.snapshots.count.toLocaleString('en-IN')}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{cloud.snapshots.error ? '—' : formatBytes(cloud.snapshots.bytes)}</td>
                    <td><small className="mu">{cloud.snapshots.error ? 'Couldn’t check right now' : `Every 10 min, kept ${SNAP_KEEP_HOURS}h · uncompressed size, stored gzipped`}</small></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mu" style={{ fontSize: 12, marginBottom: 0 }}>
              Only a small sample of photos and files is opened to estimate their size, so this page never downloads your whole library. Backups and restore points are compressed (gzip) in the database, so they use less server space than their uncompressed size above. For exact disk usage against your plan’s limits, check your Supabase project’s Settings › Usage.
            </p>
          </>
        )}
      </Card>

      <Card title="🧹 Freeing up space">
        <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13 }}>
          <li><b>Backups clean themselves up:</b> scheduled backups older than {KEEP_DAYS} days and restore points older than {SNAP_KEEP_HOURS} hours are removed automatically (the newest always stays). You can manage or download them in Settings › 🗄️ Backup.</li>
          <li><b>Caches on this device are safe:</b> small photo copies and the photo list cache only make pages open faster — the browser can clear them at any time and they rebuild from your account.</li>
          <li><b>Photos and attachments:</b> full photos and PDFs take up the most space in your account. Deleting ones you no longer need frees space; rows you deleted still sit in Deleted items (Settings › 🗑️ Deleted items) until you choose “Delete forever”.</li>
        </ul>
      </Card>
    </>
  );
}
