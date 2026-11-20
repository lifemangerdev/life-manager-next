/* ---------- City / state / country from a place: a typed address or a Google Maps link, via Google's Places API (the app's Google Maps key) ---------- */

export type Region = { city: string; state: string; country: string; pin?: string };

const isUrl = (v: string) => /^https?:\/\/\S+$/i.test(v.trim());
export const isMapsLink = (v: string) => isUrl(v) && /(google\.[a-z.]+\/maps|maps\.google\.|maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(v);

/**
 * What a Google Maps link points at: the place's coordinates (!3d…!4d…, or the map centre @lat,lng, or q=lat,lng)
 * and/or its name (/place/Hawa+Mahal/… or q=Hawa Mahal).
 */
export function parseMapsLink(url: string): { lat?: number; lon?: number; name?: string } {
  let u = url;
  try { u = decodeURIComponent(url); } catch {}
  const pin = u.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || u.match(/[?&](?:q|query|ll|center)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) || u.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  const place = u.match(/\/place\/([^/@?]+)/)?.[1] || (!pin ? u.match(/[?&](?:q|query)=([^&]+)/)?.[1] : undefined);
  return { ...(pin ? { lat: +pin[1], lon: +pin[2] } : {}), ...(place ? { name: place.replace(/\+/g, ' ').trim() } : {}) };
}

/** Short links (maps.app.goo.gl/…) only say where they go after a redirect, read through the link preview service. */
export async function expandMapsLink(url: string) {
  if (!/goo\.gl\//i.test(url)) return url;
  try {
    const j = await (await fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}`)).json();
    return String(j?.data?.url || url);
  } catch { return url; }
}

/** The Google Maps key in use: the one typed in Settings (set by the app), else the app's built-in one. */
let mapsKey = String(process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || '').trim();
export const setMapsKey = (k?: string) => { mapsKey = String(k || process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || '').trim(); };
export const getMapsKey = () => mapsKey;

const PLACES = 'https://places.googleapis.com/v1/places';
const regionOf = (cs: any[] | undefined): Region | null => {
  if (!Array.isArray(cs) || !cs.length) return null;
  const of = (...types: string[]) => { for (const t of types) { const c = cs.find((x: any) => (x.types || []).includes(t)); if (c) return String(c.longText || ''); } return ''; };
  const pin = of('postal_code');
  return { city: of('locality', 'postal_town', 'administrative_area_level_3', 'sublocality', 'administrative_area_level_2'), state: of('administrative_area_level_1'), country: of('country'), ...(pin ? { pin } : {}) };
};
async function places(path: string, body: any, mask: string) {
  if (!mapsKey) return null;
  const r = await fetch(`${PLACES}:${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': mapsKey, 'X-Goog-FieldMask': mask }, body: JSON.stringify(body) });
  return r.ok ? (await r.json())?.places?.[0] ?? null : null;
}
const search = async (q: string) => regionOf((await places('searchText', { textQuery: q, maxResultCount: 1, languageCode: 'en' }, 'places.addressComponents'))?.addressComponents);
const reverse = async (lat: number, lon: number) => regionOf((await places('searchNearby', { maxResultCount: 1, languageCode: 'en', locationRestriction: { circle: { center: { latitude: lat, longitude: lon }, radius: 200 } } }, 'places.addressComponents'))?.addressComponents);

/** 📍 What's at these coordinates (the nearest place Google knows, within 100 m): its name and address, or null. */
export async function nameAt(lat: number, lon: number): Promise<{ name: string; addr: string } | null> {
  try {
    const p = await places('searchNearby', { maxResultCount: 1, rankPreference: 'DISTANCE', languageCode: 'en', locationRestriction: { circle: { center: { latitude: lat, longitude: lon }, radius: 100 } } }, 'places.displayName,places.formattedAddress');
    return p ? { name: String(p.displayName?.text || ''), addr: String(p.formattedAddress || '') } : null;
  } catch { return null; }
}
/** 📌 A typed address's coordinates, from Google's Places search. */
export async function googleCoords(q: string): Promise<{ lat: number; lon: number } | null> {
  try { const l = (await places('searchText', { textQuery: q, maxResultCount: 1 }, 'places.location'))?.location; return l && typeof l.latitude === 'number' ? { lat: l.latitude, lon: l.longitude } : null; } catch { return null; }
}
/** 🔎 Places matching a search (e.g. a city for the weather): name, area, coordinates. */
export async function googleSearch(q: string, n = 6): Promise<{ id: string; name: string; sub: string; lat: number; lon: number }[]> {
  if (!mapsKey) throw new Error('Add a Google Maps API key in Settings');
  const r = await fetch(`${PLACES}:searchText`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': mapsKey, 'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location' }, body: JSON.stringify({ textQuery: q, maxResultCount: n, languageCode: 'en' }) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.error?.message || `Google Places error ${r.status}`);
  return (j?.places || []).filter((p: any) => p.location).map((p: any) => ({ id: p.id, name: p.displayName?.text || p.formattedAddress, sub: p.formattedAddress || '', lat: p.location.latitude, lon: p.location.longitude }));
}

/** City, state and country of a place, or null when it can't be found (offline, unknown place, no Google Maps key). */
export async function regionOfPlace(loc: string): Promise<Region | null> {
  const v = loc.trim();
  if (!v) return null;
  try {
    if (isMapsLink(v)) {
      const p = parseMapsLink(await expandMapsLink(v));
      if (p.lat !== undefined && p.lon !== undefined) return await reverse(p.lat, p.lon);
      return p.name ? await search(p.name) : null;
    }
    return await search(v);
  } catch {
    return null;
  }
}

/** 🏘️ The area (sector / sublocality / neighbourhood) and city an address is in, from Google; null when it can't tell. */
export async function addressParts(loc: string): Promise<{ area: string; city: string } | null> {
  const v = loc.trim();
  if (!v || !mapsKey) return null;
  try {
    let cs: any[] | undefined;
    if (isMapsLink(v)) {
      const p = parseMapsLink(await expandMapsLink(v));
      cs = p.lat !== undefined && p.lon !== undefined
        ? (await places('searchNearby', { maxResultCount: 1, languageCode: 'en', locationRestriction: { circle: { center: { latitude: p.lat, longitude: p.lon }, radius: 200 } } }, 'places.addressComponents'))?.addressComponents
        : p.name ? (await places('searchText', { textQuery: p.name, maxResultCount: 1, languageCode: 'en' }, 'places.addressComponents'))?.addressComponents : undefined;
    } else cs = (await places('searchText', { textQuery: v, maxResultCount: 1, languageCode: 'en' }, 'places.addressComponents'))?.addressComponents;
    if (!Array.isArray(cs)) return null;
    const of = (...types: string[]) => { for (const t of types) { const c = cs!.find((x: any) => (x.types || []).includes(t)); if (c) return String(c.longText || ''); } return ''; };
    const area = of('sublocality_level_1', 'sublocality', 'neighborhood', 'sublocality_level_2'), city = of('locality', 'postal_town', 'administrative_area_level_3');
    return area ? { area, city } : null;
  } catch { return null; }
}

/** 📍 A place found with Google from its name (e.g. "Sector 24, Gurugram"): a Google Maps link to it (with its coordinates), or null. */
export async function googleMapsLinkFor(q: string): Promise<string | null> {
  try {
    const p = await places('searchText', { textQuery: q, maxResultCount: 1, languageCode: 'en' }, 'places.id,places.location');
    const l = p?.location;
    if (!l || typeof l.latitude !== 'number') return null;
    return `https://www.google.com/maps/search/?api=1&query=${l.latitude},${l.longitude}${p.id ? `&query_place_id=${encodeURIComponent(p.id)}` : ''}`;
  } catch { return null; }
}
