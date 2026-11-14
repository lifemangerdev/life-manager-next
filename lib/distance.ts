'use client';
/*
 * 📏 How far a place is from where you are now: by road from Google's Routes API (with the app's Google Maps key),
 * else a straight line ("~") to the place's coordinates (its Google Maps link, or its address found with Google). Kept for an hour.
 */
import { useEffect, useMemo, useState } from 'react';
import { expandMapsLink, googleCoords, isMapsLink, parseMapsLink } from './geo';

export type Here = { lat: number; lon: number };
export type Dist = { m: number; s?: number; approx?: boolean; to?: Here };

/** Straight-line distance in metres. */
export function lineMetres(a: Here, b: Here) {
  const R = 6371e3, r = (d: number) => (d * Math.PI) / 180;
  const x = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** "12.4 km · 25 min", "850 m", "~3.1 km" (straight line). */
export function fmtDist(d: Dist) {
  const dist = d.m < 1000 ? `${Math.round(d.m / 10) * 10} m` : `${(d.m / 1000).toFixed(d.m < 10000 ? 1 : 0)} km`;
  const t = d.s ? (d.s < 3600 ? `${Math.max(1, Math.round(d.s / 60))} min` : `${Math.floor(d.s / 3600)} h ${Math.round((d.s % 3600) / 60)} min`) : '';
  return `${d.approx ? '~' : ''}${dist}${t ? ` · ${t}` : ''}`;
}

/** Where a place is, for the distance: its Google Maps link's coordinates, else its address / name as text. */
export async function destOf(loc: string): Promise<{ at?: Here; text?: string } | null> {
  const v = String(loc || '').trim();
  if (!v) return null;
  if (isMapsLink(v)) {
    const p = parseMapsLink(await expandMapsLink(v));
    if (p.lat !== undefined && p.lon !== undefined) return { at: { lat: p.lat, lon: p.lon } };
    return p.name ? { text: p.name } : null;
  }
  return { text: v };
}

/** Driving distance and time from `from` to each place, from Google's Routes API (25 at a time). */
export async function roadDistances(from: Here, dests: { at?: Here; text?: string }[], key: string): Promise<(Dist | null)[]> {
  const out: (Dist | null)[] = dests.map(() => null);
  for (let i = 0; i < dests.length; i += 25) {
    const part = dests.slice(i, i + 25);
    const r = await fetch('https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'originIndex,destinationIndex,distanceMeters,duration,condition' },
      body: JSON.stringify({
        origins: [{ waypoint: { location: { latLng: { latitude: from.lat, longitude: from.lon } } } }],
        destinations: part.map((d) => ({ waypoint: d.at ? { location: { latLng: { latitude: d.at.lat, longitude: d.at.lon } } } : { address: d.text } })),
        travelMode: 'DRIVE',
      }),
    });
    const j = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(j)) throw new Error(j?.error?.message || `Google Routes error ${r.status}`);
    j.forEach((e: any) => { if (e.condition === 'ROUTE_EXISTS' && e.distanceMeters !== undefined) out[i + e.destinationIndex] = { m: +e.distanceMeters, s: parseInt(String(e.duration || '0'), 10) || undefined }; });
  }
  return out;
}

/** 📌 Where a typed address is, from Google's Places search; kept in this browser for good (an address doesn't move). */
const GEO = 'lifemgr-geo';
export async function coordsOf(text: string): Promise<Here | null> {
  let cache: Record<string, Here> = {};
  try { cache = JSON.parse(localStorage.getItem(GEO) || '{}') || {}; } catch {}
  const k = text.trim().toLowerCase();
  if (cache[k]) return cache[k];
  const at = await googleCoords(text);
  if (at) { cache[k] = at; try { localStorage.setItem(GEO, JSON.stringify(cache)); } catch {} }
  return at;
}

const ON = 'lifemgr-dist-on', CACHE = 'lifemgr-dist', HOUR = 3600e3;
const readCache = (): Record<string, Dist & { at: number }> => { try { return JSON.parse(localStorage.getItem(CACHE) || '{}') || {}; } catch { return {}; } };
const writeCache = (c: Record<string, any>) => {
  const now = Date.now();
  try { localStorage.setItem(CACHE, JSON.stringify(Object.fromEntries(Object.entries(c).filter(([, v]: any) => now - v.at < HOUR)))); } catch {}
};

/**
 * 📍 Distances for rows with a location (`loc`, else `addr`): turned on once (it asks for your location), remembered after.
 * `get(row)` gives the distance, or null while working it out / when there's no location.
 */
const MINE = 'lifemgr-here'; // a location you set yourself: { lat, lon, label }
const isApp = () => typeof navigator !== 'undefined' && /; wv\)|Android.*Version\/\d/.test(navigator.userAgent || '');
/** Why the browser didn't give your location, and what to do about it. */
export function geoError(code: number) {
  if (code === 1) return isApp()
    ? 'Location is blocked for the app: allow it in your phone’s Settings › Apps › Life Manager › Permissions, or set your location below.'
    : 'Location is blocked for this site: click the 🔒 / ⓘ by the address bar › Site settings › Location › Allow, then ↻ Try again. Or set your location below.';
  if (code === 2) return 'Your device couldn’t find where you are (on a Mac: System Settings › Privacy & Security › Location Services, on for your browser). Or set your location below.';
  return 'Finding your location took too long: ↻ Try again, or set your location below.';
}
/** 📍 Roughly where you are from your network, with Google (the Geolocation API on the Maps key). */
async function googleHere(key: string): Promise<Here | null> {
  if (!key) return null;
  try {
    const r = await fetch(`https://www.googleapis.com/geolocation/v1/geolocate?key=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ considerIp: true }) });
    const j = await r.json().catch(() => null);
    return r.ok && j?.location ? { lat: j.location.lat, lon: j.location.lng } : null;
  } catch { return null; }
}

/**
 * `fallback`: a place to use when the device won't say where you are (e.g. the Weather location). Order: the device
 * (asked twice, the second time precisely), a location you set yourself, the fallback, then Google's guess from your network.
 */
export function usePlaceDistances(rows: any[], key: string, fallback?: { name?: string; lat?: number; lon?: number }, preferred?: { label?: string; lat?: number; lon?: number }) {
  const [on, setOn] = useState(false);
  const [here, setHere] = useState<Here | null>(null);
  const [err, setErr] = useState('');
  const [found, setFound] = useState<Record<string, Dist | null>>({});
  const [busy, setBusy] = useState(false);
  // why road distances (Google Routes) aren't there, when they aren't: shown above the list
  const [roadErr, setRoadErr] = useState('');
  // where "here" came from: '' the device, else e.g. "Set by you: Cyber City" / "Weather location: Gurugram" / "Approximate"
  const [source, setSource] = useState('');
  const mine = (): (Here & { label?: string }) | null => { try { const m = JSON.parse(localStorage.getItem(MINE) || 'null'); return m && typeof m.lat === 'number' ? m : null; } catch { return null; } };
  const useFallbacks = async (why: string) => {
    const m = mine();
    if (m) { setHere({ lat: m.lat, lon: m.lon }); setSource(`Set by you${m.label ? `: ${m.label}` : ''}`); setErr(''); return; }
    // 📍 Settings › Default location
    if (preferred && typeof preferred.lat === 'number' && typeof preferred.lon === 'number') { setHere({ lat: preferred.lat, lon: preferred.lon }); setSource(`Default location${preferred.label ? `: ${preferred.label}` : ''}`); setErr(''); return; }
    if (fallback && typeof fallback.lat === 'number' && typeof fallback.lon === 'number') { setHere({ lat: fallback.lat, lon: fallback.lon! }); setSource(`Weather location${fallback.name ? `: ${fallback.name}` : ''}`); setErr(''); return; }
    const g = await googleHere(key);
    if (g) { setHere(g); setSource('Approximate, from your network'); setErr(''); return; }
    setErr(why);
  };
  const ask = (opts: PositionOptions) => new Promise<GeolocationPosition>((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, opts));
  const locate = async () => {
    setBusy(true);
    try {
      if (typeof navigator === 'undefined' || !navigator.geolocation) { await useFallbacks('This browser can’t tell your location: set your location below.'); return; }
      try {
        const p = await ask({ enableHighAccuracy: false, timeout: 12000, maximumAge: 10 * 60e3 }).catch((e) => (e?.code === 1 ? Promise.reject(e) : ask({ enableHighAccuracy: true, timeout: 20000, maximumAge: 0 })));
        setHere({ lat: p.coords.latitude, lon: p.coords.longitude }); setSource(''); setErr('');
      } catch (e: any) { await useFallbacks(geoError(e?.code || 3)); }
    } finally { setBusy(false); }
  };
  /** 📍 use this place as where you are (until cleared): from a typed address, found with Google */
  const setMine = async (text: string) => {
    const at = await coordsOf(text);
    if (!at) return 'Couldn’t find that place. Try a fuller address, or check the Google Maps key in Settings.';
    try { localStorage.setItem(MINE, JSON.stringify({ ...at, label: text.trim() })); } catch {}
    setHere(at); setSource(`Set by you: ${text.trim()}`); setErr(''); setOn(true); try { localStorage.setItem(ON, '1'); } catch {}
    return '';
  };
  const clearMine = () => { try { localStorage.removeItem(MINE); } catch {} void locate(); };
  useEffect(() => { try { if (localStorage.getItem(ON) === '1') { setOn(true); const m = mine(); if (m) { setHere({ lat: m.lat, lon: m.lon }); setSource(`Set by you${m.label ? `: ${m.label}` : ''}`); } else void locate(); } } catch {} }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const enable = () => { try { localStorage.setItem(ON, '1'); } catch {} setOn(true); void locate(); };
  // the Address first (what's edited now), else an older Google Maps location
  const where = (r: any) => String(r.addr || r.loc || '').trim();
  const sig = useMemo(() => rows.map(where).filter(Boolean).sort().join('\n'), [rows]);
  useEffect(() => {
    if (!here) return;
    let live = true;
    const okey = `${here.lat.toFixed(2)},${here.lon.toFixed(2)}`;
    (async () => {
      const cache = readCache(), now = Date.now(), res: Record<string, Dist | null> = {};
      const todo = [...new Set(sig.split('\n').filter(Boolean))].filter((w) => { const c = cache[`${okey}|${w}`]; if (c && now - c.at < HOUR && c.to) { res[w] = c; return false; } return true; });
      if (live) setFound((f) => ({ ...f, ...res }));
      if (!todo.length) return;
      const dests = await Promise.all(todo.map((w) => destOf(w).catch(() => null)));
      let road: (Dist | null)[] = todo.map(() => null);
      const usable = dests.map((d, i) => (d ? i : -1)).filter((i) => i >= 0);
      if (key && usable.length) {
        try { const got = await roadDistances(here, usable.map((i) => dests[i]!), key); usable.forEach((i, j) => { road[i] = got[j]; }); if (live) setRoadErr(''); }
        catch (e: any) { road = todo.map(() => null); if (live) setRoadErr(String(e?.message || 'Google Routes didn’t answer')); }
      } else if (!key && live) setRoadErr('No Google Maps key');
      // a typed address's coordinates (for a straight line, and its direction from you)
      for (let i = 0; i < todo.length; i++) {
        if (dests[i]?.at || !dests[i]?.text) continue;
        const at = await coordsOf(dests[i]!.text!);
        if (at) dests[i] = { at };
      }
      const fresh: Record<string, Dist | null> = {};
      todo.forEach((w, i) => {
        const to = dests[i]?.at;
        const d = road[i] ? { ...road[i]!, ...(to ? { to } : {}) } : to ? { m: lineMetres(here, to), approx: true, to } : null;
        fresh[w] = d;
        if (d) cache[`${okey}|${w}`] = { ...d, at: now };
      });
      writeCache(cache);
      if (live) setFound((f) => ({ ...f, ...fresh }));
    })();
    return () => { live = false; };
  }, [here, sig, key]);
  return {
    on, here, err, busy, roadErr, source, enable, refresh: () => { try { localStorage.removeItem(MINE); } catch {} void locate(); }, setMine, clearMine, hasMine: () => !!mine(),
    has: (r: any) => !!where(r),
    get: (r: any): Dist | null | undefined => { const w = where(r); return !w ? null : found[w]; },
  };
}

/**
 * 🧭 Where each row is (its Google Maps location / address, else its name and city), found with Google and kept:
 * for working out which sectors / localities border each other.
 */
export function useCoords(rows: any[], textOf: (r: any) => string) {
  const [at, setAt] = useState<Record<string, Here | null>>({});
  const sig = rows.map((r) => `${r.id}=${textOf(r)}`).join('\n');
  useEffect(() => {
    let live = true;
    (async () => {
      for (const r of rows) {
        const t = textOf(r).trim();
        if (!t) continue;
        const d = await destOf(t).catch(() => null);
        const here = d?.at || (d?.text ? await coordsOf(d.text) : null);
        if (!live) return;
        setAt((m) => ({ ...m, [String(r.id)]: here }));
      }
    })();
    return () => { live = false; };
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  return at;
}

/** The nearest others to `id` (up to `n`, within `maxM` metres), nearest first, with how far. */
export function nearestOf(id: string, at: Record<string, Here | null>, n = 4, maxM = 6000) {
  const me = at[id];
  if (!me) return [];
  return Object.entries(at).filter(([k, v]) => k !== id && v).map(([k, v]) => ({ id: k, m: lineMetres(me, v!) })).filter((x) => x.m <= maxM).sort((a, b) => a.m - b.m).slice(0, n);
}

/** Degrees clockwise from North, from `from` to `to`. */
export function bearing(from: Here, to: Here) {
  const r = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(r(to.lon - from.lon)) * Math.cos(r(to.lat));
  const x = Math.cos(r(from.lat)) * Math.sin(r(to.lat)) - Math.sin(r(from.lat)) * Math.cos(r(to.lat)) * Math.cos(r(to.lon - from.lon));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
/** 🧭 Which way a place is from you: North, North East, East, South East, South, South West, West or North West. */
export function compass(from: Here, to: Here) {
  const r = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(r(to.lon - from.lon)) * Math.cos(r(to.lat));
  const x = Math.cos(r(from.lat)) * Math.sin(r(to.lat)) - Math.sin(r(from.lat)) * Math.cos(r(to.lat)) * Math.cos(r(to.lon - from.lon));
  const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return ['North', 'North East', 'East', 'South East', 'South', 'South West', 'West', 'North West'][Math.round(deg / 45) % 8];
}
export const COMPASS_IC: Record<string, string> = { North: '⬆️', 'North East': '↗️', East: '➡️', 'South East': '↘️', South: '⬇️', 'South West': '↙️', West: '⬅️', 'North West': '↖️' };
