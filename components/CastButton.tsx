'use client';
import { useState } from 'react';
import { Popup } from './ui';

/*
 * 📺 Cast the page to a TV (Google TV, Chromecast, Android TV…). Chrome can present a page on a nearby screen
 * (the Presentation API): it opens Chrome's own picker of TVs. Where that isn't possible (the Android app, Safari,
 * Firefox) or it doesn't start, the ways to mirror the screen instead are shown.
 */
export const canPresent = () => typeof window !== 'undefined' && 'PresentationRequest' in window && !(window as any).Capacitor?.isNativePlatform?.();

export function CastButton() {
  const [help, setHelp] = useState(false);
  const [why, setWhy] = useState('');
  const cast = async () => {
    if (!canPresent()) { setWhy(''); setHelp(true); return; }
    try {
      const req = new (window as any).PresentationRequest([window.location.href]);
      await req.start();
    } catch (e: any) {
      // closed the picker: nothing to say; no TV found or not allowed: the other ways
      if (e?.name === 'AbortError') return;
      setWhy(e?.name === 'NotFoundError' ? 'Chrome didn’t find a TV to cast to on this Wi-Fi.' : 'Casting didn’t start from here.');
      setHelp(true);
    }
  };
  return (
    <>
      <button type="button" className="fclear" title="Show this page on a TV (Google TV, Chromecast…)" onClick={cast}>📺 Cast</button>
      {help ? (
        <Popup title="📺 Show this on your TV" onClose={() => setHelp(false)}>
          {why ? <p style={{ color: 'var(--rd)', marginTop: 0 }}>{why}</p> : null}
          <p className="mu" style={{ marginTop: 0 }}>Your phone or computer and the TV need to be on the same Wi-Fi.</p>
          <ul className="cast-ways">
            <li><b>Chrome on a computer:</b> ⋮ menu › <b>Cast, save and share</b> › <b>Cast…</b>, then pick your Google TV / Chromecast. To show only this tab, choose <i>Sources › Cast tab</i>.</li>
            <li><b>Android phone (and this app):</b> swipe down twice for quick settings › <b>Screen cast</b> (or <b>Smart View</b> / <b>Cast</b>), then pick the TV.</li>
            <li><b>Google Home app:</b> tap your TV › <b>Cast my screen</b>.</li>
            <li><b>iPhone / Mac:</b> <b>Screen Mirroring</b> in Control Center works with Apple TV and AirPlay TVs.</li>
          </ul>
        </Popup>
      ) : null}
    </>
  );
}
