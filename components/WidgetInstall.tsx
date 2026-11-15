'use client';
import { useEffect, useState } from 'react';
import { useInstall } from './InstallApp';
import { WIDGETS, type Widget } from '@/lib/widgets';

const standalone = () => typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true);
const isIos = () => typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));

/**
 * 📲 /w/<page>: opened from its home-screen icon, it goes straight to that page of the app; opened in the browser, it
 * shows how to put that page's icon on the home screen (the browser's own install button where there is one).
 */
export function WidgetInstall({ w }: { w: Widget }) {
  const { show, install } = useInstall();
  const [opening, setOpening] = useState(true);
  const [help, setHelp] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(location.search).get('open') === '1' || standalone()) location.replace(w.path);
    else setOpening(false);
  }, [w.path]);
  if (opening) return <main className="widget-pg"><p className="mu">Opening {w.ic} {w.name}…</p></main>;
  const ios = isIos();
  return (
    <main className="widget-pg">
      <div className="widget-card">
        <img src={`/w/${w.slug}/icon`} alt="" width={96} height={96} className="widget-ic" />
        <h1>{w.ic} {w.name}</h1>
        <p className="mu">Put {w.name} on your home screen as its own icon: tapping it opens Life Manager straight on {w.name}.</p>
        {show && !ios ? <button type="button" className="btn" onClick={async () => { if (!(await install())) setHelp(true); }}>📲 Add {w.name} to home screen</button> : null}
        {help || ios || !show ? (
          <ol className="widget-steps">
            {ios ? (
              <><li>Tap Share ⬆️ in Safari’s toolbar.</li><li>Tap “Add to Home Screen” ➕, then “Add”.</li></>
            ) : (
              <><li>Open the browser menu (⋮ at the top right).</li><li>Tap “Add to Home screen” (or “Install app”), then “Add” / “Install”.</li></>
            )}
          </ol>
        ) : null}
        <p><a href={w.path}>Open {w.name} now →</a></p>
      </div>
      <div className="widget-more" role="navigation" aria-label="Other pages">
        <h2>Other pages to add</h2>
        <div>{WIDGETS.filter((x) => x.slug !== w.slug).map((x) => <a key={x.slug} href={`/w/${x.slug}`} className="tag">{x.ic} {x.name}</a>)}</div>
      </div>
    </main>
  );
}

/** ⚙️ Settings: each main page's home-screen shortcut, opened in the browser to add it. */
export function WidgetLinks() {
  const native = typeof window !== 'undefined' && !!(window as any).Capacitor?.isNativePlatform?.();
  const origin = typeof location !== 'undefined' && /^https?:/.test(location.origin) && !/localhost/.test(location.origin) ? location.origin : 'https://life-manager-next.vercel.app';
  return (
    <div>
      <p className="mu" style={{ fontSize: 13, margin: '0 0 8px' }}>Open one in {native ? 'Chrome (not this app)' : 'your phone’s browser'} and add it to your home screen: its icon opens Life Manager straight on that page, e.g. 🗓️ Schedule or 🥗 Diet.</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {WIDGETS.map((w) => <a key={w.slug} href={`${origin}/w/${w.slug}`} target="_blank" rel="noreferrer" className="tag">{w.ic} {w.name}</a>)}
      </div>
    </div>
  );
}
