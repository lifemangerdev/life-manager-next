'use client';
import { useState } from 'react';
import { Popup } from './ui';

/*
 * 📺 Show the app on a TV (Google TV, Chromecast, Android TV…) by mirroring this tab or screen. The TV can't open the app
 * by itself: it isn't signed in, and the site doesn't let other pages frame it (that guards against click-jacking), so
 * casting the link shows "refused to connect". Mirroring sends a picture of your own signed-in screen, so it just works.
 * A page can't start mirroring itself, so this shows how, for the device you're on.
 */
const isAndroid = () => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
const isApple = () => typeof navigator !== 'undefined' && /iPhone|iPad|Macintosh/i.test(navigator.userAgent) && !/Chrome|CriOS/i.test(navigator.userAgent);

export function CastButton() {
  const [help, setHelp] = useState(false);
  const app = typeof window !== 'undefined' && !!(window as any).Capacitor?.isNativePlatform?.();
  const ways = [
    { k: 'chrome', show: !app && !isAndroid() && !isApple(), el: <><b>Chrome on this computer:</b> ⋮ menu › <b>Cast, save and share</b> › <b>Cast…</b> › open <b>Sources</b> › <b>Cast tab</b>, then pick your Google TV / Chromecast. (Choose <i>Cast screen</i> to show everything.)</> },
    { k: 'android', show: app || isAndroid(), el: <><b>This Android phone:</b> swipe down twice for quick settings › <b>Screen cast</b> (or <b>Smart View</b> / <b>Cast</b>), then pick the TV. In Chrome you can also use ⋮ › <b>Cast…</b></> },
    { k: 'home', show: app || isAndroid(), el: <><b>Google Home app:</b> tap your TV › <b>Cast my screen</b>.</> },
    { k: 'apple', show: isApple(), el: <><b>iPhone / Mac:</b> <b>Screen Mirroring</b> in Control Center, for Apple TV and AirPlay TVs (a Google TV needs Chrome on a computer, or an Android phone).</> },
  ];
  const mine = ways.filter((w) => w.show), rest = ways.filter((w) => !w.show);
  return (
    <>
      <button type="button" className="fclear" title="Show this on a TV (Google TV, Chromecast…)" onClick={() => setHelp(true)}>📺 Cast</button>
      {help ? (
        <Popup title="📺 Show this on your TV" onClose={() => setHelp(false)}>
          <p className="mu" style={{ marginTop: 0 }}>Mirror this screen to the TV — it shows exactly what you see here, signed in. Your device and the TV need to be on the same Wi-Fi.</p>
          <ul className="cast-ways">{mine.map((w) => <li key={w.k}>{w.el}</li>)}</ul>
          {rest.length ? (
            <details style={{ marginTop: 10 }}>
              <summary className="mu">On another device</summary>
              <ul className="cast-ways" style={{ marginTop: 8 }}>{rest.map((w) => <li key={w.k}>{w.el}</li>)}</ul>
            </details>
          ) : null}
          <p className="mu" style={{ marginBottom: 0, fontSize: 12 }}>Casting the link itself shows “refused to connect” on the TV: the TV isn’t signed in, and the app doesn’t let other pages show it inside them, to keep your data safe.</p>
        </Popup>
      ) : null}
    </>
  );
}
