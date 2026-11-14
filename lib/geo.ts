/* ---------- City / state / country from a place: a typed address or a Google Maps link, via OpenStreetMap (free, no key) ---------- */

export type Region = { city: string; state: string; country: string };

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

const OSM = 'https://nominatim.openstreetmap.org';
const regionOf = (a: any): Region | null =>
  a ? { city: a.city || a.town || a.village || a.municipality || a.city_district || a.county || '', state: a.state || a.region || a.state_district || '', country: a.country || '' } : null;

async function search(q: string) {
  const r = await fetch(`${OSM}/search?format=json&addressdetails=1&limit=1&accept-language=en&q=${encodeURIComponent(q)}`);
  return regionOf((await r.json())?.[0]?.address);
}
async function reverse(lat: number, lon: number) {
  const r = await fetch(`${OSM}/reverse?format=json&addressdetails=1&zoom=14&accept-language=en&lat=${lat}&lon=${lon}`);
  return regionOf((await r.json())?.address);
}

/** City, state and country of a place, or null when it can't be found (offline, unknown place). */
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
