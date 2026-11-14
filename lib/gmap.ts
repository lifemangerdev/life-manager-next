'use client';
/*
 * 🗺️ One Google map for the whole visit: the Maps JavaScript API is loaded once, and the same map (and its page element)
 * is moved into whichever view shows it, so switching views or tabs doesn't load a new map (each load is a billed call).
 */
let loading: Promise<any> | null = null;
export function loadGoogleMaps(key: string): Promise<any> {
  const w = window as any;
  if (w.google?.maps?.Map) return Promise.resolve(w.google.maps);
  return (loading ||= new Promise((ok, no) => {
    if (!key) { loading = null; no(new Error('No Google Maps key')); return; }
    const cb = `__lmMaps${Date.now()}`;
    w[cb] = () => { ok(w.google.maps); delete w[cb]; };
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&callback=${cb}`;
    s.async = true;
    s.onerror = () => { loading = null; no(new Error('Couldn’t load Google Maps')); };
    document.head.appendChild(s);
  }));
}

let shared: { el: HTMLDivElement; map: any; marks: any[]; info: any } | null = null;
/** The one map: created the first time (in its own element), then reused. */
export async function sharedMap(key: string, center: { lat: number; lng: number }) {
  const g = await loadGoogleMaps(key);
  if (!shared) {
    const el = document.createElement('div');
    el.className = 'gmap-el';
    const map = new g.Map(el, { center, zoom: 12, mapTypeControl: false, streetViewControl: false, fullscreenControl: true, clickableIcons: false });
    shared = { el, map, marks: [], info: new g.InfoWindow() };
  }
  return { g, ...shared };
}
