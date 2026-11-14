'use client';
import { FormEvent, useEffect, useState } from 'react';
import { useStore } from '@/lib/store';
import { clockOf, daylight, sunTimes } from '@/lib/sun';
import { today } from '@/lib/util';

/* ---------- Overview weather card: Open-Meteo (free, no key) for a city you search or your device's location ---------- */

const LOC_KEY = 'weatherLoc'; // { name, lat, lon }
type Loc = { name: string; lat: number; lon: number };

// WMO weather codes → [day icon, night icon, words]
const CODES: Record<number, [string, string, string]> = {
  0: ['☀️', '🌙', 'Clear'], 1: ['🌤️', '🌙', 'Mostly clear'], 2: ['⛅', '☁️', 'Partly cloudy'], 3: ['☁️', '☁️', 'Cloudy'],
  45: ['🌫️', '🌫️', 'Fog'], 48: ['🌫️', '🌫️', 'Freezing fog'],
  51: ['🌦️', '🌧️', 'Light drizzle'], 53: ['🌦️', '🌧️', 'Drizzle'], 55: ['🌧️', '🌧️', 'Heavy drizzle'], 56: ['🌧️', '🌧️', 'Freezing drizzle'], 57: ['🌧️', '🌧️', 'Freezing drizzle'],
  61: ['🌦️', '🌧️', 'Light rain'], 63: ['🌧️', '🌧️', 'Rain'], 65: ['🌧️', '🌧️', 'Heavy rain'], 66: ['🌧️', '🌧️', 'Freezing rain'], 67: ['🌧️', '🌧️', 'Freezing rain'],
  71: ['🌨️', '🌨️', 'Light snow'], 73: ['🌨️', '🌨️', 'Snow'], 75: ['❄️', '❄️', 'Heavy snow'], 77: ['🌨️', '🌨️', 'Snow grains'],
  80: ['🌦️', '🌧️', 'Showers'], 81: ['🌧️', '🌧️', 'Showers'], 82: ['⛈️', '⛈️', 'Violent showers'], 85: ['🌨️', '🌨️', 'Snow showers'], 86: ['🌨️', '🌨️', 'Snow showers'],
  95: ['⛈️', '⛈️', 'Thunderstorm'], 96: ['⛈️', '⛈️', 'Thunderstorm, hail'], 99: ['⛈️', '⛈️', 'Thunderstorm, hail'],
};
const code = (c: number, day = true) => { const x = CODES[c] || ['🌡️', '🌡️', 'Weather']; return { icon: day ? x[0] : x[1], text: x[2] }; };
const deg = (v: number) => `${Math.round(v)}°`;

async function forecast(l: Loc) {
  const q = new URLSearchParams({
    latitude: String(l.lat), longitude: String(l.lon), timezone: 'auto', forecast_days: '2', // just today and tomorrow
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
  });
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`);
  if (!r.ok) throw new Error('weather');
  return r.json();
}

/** Settings › Weather: pick the place by device location or a city search; saved for the Overview card. */
export function WeatherLocation() {
  const { S, setKey } = useStore();
  const loc: Loc | undefined = S[LOC_KEY];
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<any[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pick = (l: Loc) => { setKey(LOC_KEY, l); setHits(null); setQ(''); setErr(''); };
  const search = async (e: FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setBusy(true);
    try {
      // 🔎 cities from Google's Places search (the Google Maps key in Settings)
      const { googleSearch } = await import('@/lib/geo');
      setHits((await googleSearch(q.trim())).map((h) => ({ id: h.id, name: h.name, latitude: h.lat, longitude: h.lon, sub: h.sub })));
    } catch (e: any) { setHits([]); setErr(/key/i.test(String(e?.message)) ? 'Add a Google Maps API key in Settings › 🗺️ Google Maps to search, or use your location.' : 'Couldn’t search — check the internet connection.'); }
    setBusy(false);
  };
  const here = () => {
    if (!navigator.geolocation) return setErr('This device can’t share its location — search for your city instead.');
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setBusy(false); pick({ name: 'My location', lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3) }); },
      () => { setBusy(false); setErr('Location wasn’t shared — search for your city instead.'); },
      { timeout: 10000 },
    );
  };
  return (
    <div className="wx-set">
      <p style={{ margin: '0 0 10px' }}>{loc ? <>📍 Showing weather for <b>{loc.name}</b> <button type="button" className="lk" onClick={() => setKey(LOC_KEY, undefined)}>Remove</button></> : 'No place set yet — the Overview weather card stays empty until you pick one.'}</p>
      <button type="button" className="fclear" onClick={here} disabled={busy}>📍 Use my location</button>
      <form className="wx-q" onSubmit={search}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="…or search a city, e.g. Jaipur" aria-label="City" />
        <button className="btn" disabled={busy}>Search</button>
      </form>
      {hits ? (
        hits.length ? (
          <div className="wx-hits">
            {hits.map((h) => (
              <button key={h.id} type="button" className="fclear" onClick={() => pick({ name: h.name, lat: h.latitude, lon: h.longitude })}>
                {h.name}<span className="mu">{h.sub}</span>
              </button>
            ))}
          </div>
        ) : <p className="mu" style={{ fontSize: 13 }}>No places found.</p>
      ) : null}
      {err ? <p style={{ color: 'var(--rd)', fontSize: 13, margin: '6px 0 0' }}>{err}</p> : null}
    </div>
  );
}

/** Overview card: now, today and tomorrow for the place set in Settings › Weather. */
export function Weather({ onSettings }: { onSettings: () => void }) {
  const { S } = useStore();
  const loc: Loc | undefined = S[LOC_KEY];
  const [w, setW] = useState<any>(null);
  const [err, setErr] = useState('');

  // load now and every 30 minutes while the page is open
  useEffect(() => {
    if (!loc) return;
    let on = true;
    setW(null);
    const get = () => forecast(loc).then((d) => { if (on) { setW(d); setErr(''); } }).catch(() => on && setErr('Couldn’t load the weather — check the internet connection.'));
    get();
    const i = setInterval(get, 30 * 60 * 1000);
    return () => { on = false; clearInterval(i); };
  }, [loc?.lat, loc?.lon]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!loc) {
    return (
      <div className="hc static wx">
        <h3>🌦️ Weather</h3>
        <p className="mu" style={{ margin: '0 0 10px', fontSize: 13 }}>Set your city or location in Settings to see the weather here.</p>
        <button type="button" className="fclear" onClick={onSettings}>⚙️ Set location in Settings</button>
      </div>
    );
  }

  const c = w?.current, d = w?.daily;
  const now = c ? code(c.weather_code, !!c.is_day) : null;
  return (
    <div className="hc static wx">
      <h3>🌦️ Weather · {loc.name} <button type="button" className="lk wx-chg" onClick={onSettings}>Change</button></h3>
      {err && !c ? <p style={{ color: 'var(--rd)', fontSize: 13 }}>{err}</p> : !c ? <p className="mu">Loading…</p> : (
        <>
          <div className="wx-now">
            <span className="wx-ic" aria-hidden="true">{now!.icon}</span>
            <div>
              <b className="wx-t">{deg(c.temperature_2m)}</b>
              <div>{now!.text}</div>
              <small className="mu">Feels {deg(c.apparent_temperature)} · 💧 {c.relative_humidity_2m}% · 💨 {Math.round(c.wind_speed_10m)} km/h</small>
            </div>
          </div>
          <div className="wx-days">
            {d.time.map((t: string, i: number) => {
              const x = code(d.weather_code[i]);
              return (
                <div key={t} title={x.text}>
                  <small>{i ? 'Tomorrow' : 'Today'}</small>
                  <span aria-hidden="true">{x.icon}</span>
                  <small><b>{deg(d.temperature_2m_max[i])}</b> {deg(d.temperature_2m_min[i])}</small>
                  {d.precipitation_probability_max[i] >= 20 ? <small className="mu">☔ {d.precipitation_probability_max[i]}%</small> : null}
                </div>
              );
            })}
          </div>
          <SunLine loc={loc} />
        </>
      )}
    </div>
  );
}

/** 🌅 Sunrise · 🌇 Sunset for a day at the weather place (Settings › Weather); `onSettings` when it isn't set. */
export function SunLine({ loc, day, onSettings }: { loc?: Loc; day?: string; onSettings?: () => void }) {
  const { S } = useStore();
  const l: Loc | undefined = loc || S[LOC_KEY];
  if (!l) return onSettings ? <p className="mu sunline">🌅 Set your city in <button type="button" className="lk" onClick={onSettings}>Settings › Weather</button> to see sunrise and sunset here.</p> : null;
  const t = sunTimes(day || today(), l.lat, l.lon);
  if (!t) return null;
  return <p className="sunline"><span>🌅 Sunrise <b>{clockOf(t.rise)}</b></span><span>🌇 Sunset <b>{clockOf(t.set)}</b></span><span className="mu">{daylight(t)} of daylight</span></p>;
}

/** 🌅 / 🌇 as lines between a schedule's activities (like Now), for a day at the weather place; undefined when it isn't set. */
export function useSunMarks(day: string, field = 'from') {
  const { S } = useStore();
  const l: Loc | undefined = S[LOC_KEY];
  const t = l ? sunTimes(day || today(), l.lat, l.lon) : null;
  if (!t) return undefined;
  const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return { field, marks: [
    { key: 'sunrise', at: hhmm(t.rise), label: `🌅 Sunrise · ${clockOf(t.rise)}`, cls: 'sunrow' },
    { key: 'sunset', at: hhmm(t.set), label: `🌇 Sunset · ${clockOf(t.set)}`, cls: 'sunrow' },
  ] };
}
