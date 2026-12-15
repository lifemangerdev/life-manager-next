'use client';
import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { useCoords } from '@/lib/distance';
import { nameAt } from '@/lib/geo';
import { sharedMap } from '@/lib/gmap';
import { dayStays, fmtStay, minutesBy, placeAt } from '@/lib/stays';
import { daysAgo, fmtTime, ld, today } from '@/lib/util';
import { Card, ChartModeToggle, Empty, Pie, Stat, Stats, useChartMode } from './ui';
import { AnalyticsOrderSurface } from './AnalyticsOrder';
import { locTrackOn } from './LocationTracker';

/*
 * 📍 Places › Analytics: where you spent a day, from Location history (the Android app, Settings › Location history):
 * each stay on a Google map and in order, time in each place, and the last 7 days. A stay within 150 m of one of your
 * Lists › Places is named after it; others get the name Google has for the spot, and can be saved as a place.
 */
const hm = (ms: number) => { const d = new Date(ms); return fmtTime(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`); };
const shift = (date: string, n: number) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + n); return ld(d); };

export function WhereMyDay() {
  const { S, list, add, patch } = useStore();
  const [date, setDate] = useState(today());
  const [mode, setMode] = useChartMode('where-day');
  const [err, setErr] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const live = locTrackOn(S.prof);
  const all = list('stay');
  const plcs = list('plc').filter((p: any) => String(p.loc || '').trim());
  const at = useCoords(plcs, (p) => String(p.loc || ''));
  const plcOf = (s: any) => { const id = placeAt(s, at); return id ? plcs.find((p: any) => String(p.id) === id) : null; };
  const nameOf = (s: any) => plcOf(s)?.title || s.name || `📌 ${(+s.lat).toFixed(4)}, ${(+s.lon).toFixed(4)}`;
  const stays = dayStays(all, date, Date.now(), live);
  const key = String(S.prof?.gmapsKey || process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || '').trim();

  // spots that aren't one of your places: the name Google has for them, found once and kept with the stay
  const unnamed = stays.filter((s) => !s.name && !s.named && !plcOf(s)).map((s) => s.id).slice(0, 8).join(',');
  useEffect(() => {
    if (!unnamed) return;
    let alive = true;
    (async () => {
      for (const id of unnamed.split(',')) {
        const s = all.find((x: any) => String(x.id) === id);
        if (!s) continue;
        const n = await nameAt(+s.lat, +s.lon);
        if (!alive) return;
        patch('stay', s.id, n?.name ? { name: n.name, addr: n.addr, named: true } : { named: true });
      }
    })();
    return () => { alive = false; };
  }, [unnamed]); // eslint-disable-line react-hooks/exhaustive-deps

  // 🗺️ the day's stays on the map, joined in order
  const sig = stays.map((s) => `${s.id}:${s.lat},${s.lon}:${nameOf(s)}`).join('|');
  useEffect(() => {
    if (!stays.length || !box.current) return;
    let alive = true;
    (async () => {
      try {
        const { g, el, map, marks, info } = await sharedMap(key, { lat: +stays[0].lat, lng: +stays[0].lon });
        if (!alive || !box.current) return;
        box.current.appendChild(el);
        marks.forEach((m) => m.setMap(null)); marks.length = 0;
        const bounds = new g.LatLngBounds();
        const path = stays.map((s) => ({ lat: +s.lat, lng: +s.lon }));
        marks.push(new g.Polyline({ map, path, strokeColor: '#1a73e8', strokeOpacity: 0.7, strokeWeight: 3 }));
        stays.forEach((s, i) => {
          const m = new g.Marker({ map, position: path[i], title: nameOf(s), label: { text: String(i + 1), color: '#fff', fontSize: '12px' } });
          m.addListener('click', () => { info.setContent(`<b>${nameOf(s).replace(/</g, '&lt;')}</b><br>${hm(s.from)} – ${hm(s.to)} · ${fmtStay(s.mins)}`); info.open({ map, anchor: m }); });
          marks.push(m); bounds.extend(path[i]);
        });
        if (stays.length > 1) map.fitBounds(bounds, 48); else { map.setCenter(path[0]); map.setZoom(15); }
        setErr('');
      } catch (e: any) { if (alive) setErr(String(e?.message || e)); }
    })();
    const holder = box.current;
    return () => { alive = false; const el = holder?.querySelector('.gmap-el'); if (el) el.remove(); };
  }, [sig, key]); // eslint-disable-line react-hooks/exhaustive-deps

  const savePlace = (s: any) => {
    const id = Date.now();
    add('plc', { id, created: new Date().toISOString(), title: s.name || 'New place', loc: `https://www.google.com/maps/search/?api=1&query=${(+s.lat).toFixed(6)},${(+s.lon).toFixed(6)}`, ...(s.addr ? { notes: s.addr } : {}), share: 'Personal' });
  };

  if (!all.length) return (
    <Card title="📍 Where I spent my day">
      <Empty>{live ? 'Nothing yet: places where you stay 5+ minutes show here (from the Android app).' : 'Turn on ⚙️ Settings › 📍 Location history in the Android app: it notes where you stay 5+ minutes, and each day shows here on a map.'}</Empty>
    </Card>
  );
  const total = stays.reduce((a, s) => a + s.mins, 0);
  const byPlace = minutesBy(stays, nameOf);
  const week = dayStaysRange(all, 7, live);
  const weekBy = minutesBy(week, nameOf);
  const longest = stays.reduce((a: any, s) => (!a || s.mins > a.mins ? s : a), null);
  return (
    <AnalyticsOrderSurface id="where-my-day">
    <>
      <Card title="📍 Where I spent my day">
        <div className="lbar" style={{ gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
          <button type="button" className="fclear" aria-label="Day before" onClick={() => setDate(shift(date, -1))}>‹</button>
          <input type="date" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Day" style={{ width: 'auto' }} />
          <button type="button" className="fclear" aria-label="Next day" disabled={date >= today()} onClick={() => setDate(shift(date, 1))}>›</button>
          {date !== today() ? <button type="button" className="fclear" onClick={() => setDate(today())}>Today</button> : null}
        </div>
        {!stays.length ? <Empty>No stays noted {date === today() ? 'today yet' : 'that day'}.</Empty> : (
          <>
            <Stats>
              <Stat l="⏱️ Time noted" v={fmtStay(total)} />
              <Stat l="📍 Places" v={Object.keys(byPlace).length} />
              <Stat l="🏆 Longest" v={longest ? fmtStay(longest.mins) : '—'} s={longest ? nameOf(longest) : ''} />
            </Stats>
            {err ? <p style={{ color: 'var(--rd)', margin: '8px 0' }}>🗺️ {err === 'No Google Maps key' ? 'Add a Google Maps API key in Settings › 🗺️ Google Maps to see the map.' : `${err}: check that the Maps JavaScript API is on for your Google Maps key.`}</p> : null}
            <div ref={box} className="gmap-box where-map" />
            <ol className="where-list">
              {stays.map((s, i) => {
                const gap = i ? Math.round((s.from - stays[i - 1].to) / 60e3) : 0;
                const mine = plcOf(s);
                return (
                  <li key={s.id}>
                    {gap >= 5 ? <div className="mu where-gap">🚗 On the move · {fmtStay(gap)}</div> : null}
                    <div className="where-row">
                      <span className="where-n">{i + 1}</span>
                      <span className="where-t">{hm(s.from)} – {s.open && live && date === today() && i === stays.length - 1 ? 'now' : hm(s.to)}</span>
                      <b className="where-name">{nameOf(s)}</b>
                      <span className="mu">{fmtStay(s.mins)}</span>
                      {!mine ? <button type="button" className="fclear" onClick={() => savePlace(s)} title="Add this spot to Lists › Places">＋ Save as a place</button> : null}
                    </div>
                    {!mine && s.addr ? <div className="mu where-addr">{s.addr}</div> : null}
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </Card>
      {stays.length || week.length ? <div className="lbar" style={{ justifyContent: 'flex-end', margin: '10px 0' }}><ChartModeToggle mode={mode} setMode={setMode} /></div> : null}
      <div className="an-grid">
        {stays.length ? <Pie title="⏱️ Time in each place (this day)" mode={mode} data={byPlace} fmt={fmtStay} /> : null}
        {week.length ? <Pie title="📅 Time in each place (last 7 days)" mode={mode} data={weekBy} fmt={fmtStay} /> : null}
      </div>
    </>
    </AnalyticsOrderSurface>
  );
}

/** the stays of the last `n` days (today included), each cut to its day */
export function dayStaysRange(rows: any[], n: number, live: boolean, now = Date.now()) {
  return Array.from({ length: n }, (_, i) => daysAgo(i)).flatMap((d) => dayStays(rows, d, now, live));
}
