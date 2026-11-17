'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { is12h } from '@/lib/util';

/** Today's photo: a scenic one from Lorem Picsum (free, no account), the same all day, a new one tomorrow. */
export const lockPhoto = (d = new Date(), w = 1920, h = 1080) => `https://picsum.photos/seed/lifemgr-${d.toISOString().slice(0, 10)}/${w}/${h}`;
export const LOCK_EVENT = 'lifemgr-lock';
/** Opens the lock screen from anywhere (the 🔒 button). */
export const lockNow = () => window.dispatchEvent(new Event(LOCK_EVENT));

/**
 * 🔒 Lock screen: a full-screen photo with just the time and date, over the app. Opens with L (when you're not typing)
 * or the 🔒 button; a tap, click or any key closes it.
 */
export function LockScreen() {
  const [on, setOn] = useState(false);
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const a = document.activeElement as HTMLElement | null;
      const typing = a?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(a?.tagName || '');
      if (on) { if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); setOn(false); } return; }
      if (e.key.toLowerCase() === 'l' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey && !document.querySelector('.modal-bg')) { e.preventDefault(); setOn(true); }
    };
    const open = () => setOn(true);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener(LOCK_EVENT, open);
    return () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener(LOCK_EVENT, open); };
  }, [on]);
  useEffect(() => {
    if (!on) return;
    setNow(new Date());
    const i = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(i);
  }, [on]);
  if (!on) return null;
  return createPortal(
    <div className="lockscr" role="dialog" aria-modal="true" aria-label="Privacy cover — tap or press any key to go back" onClick={() => setOn(false)}
      style={{ backgroundImage: `url(${lockPhoto(now)})` }}>
      <div className="lock-time">
        <b>{now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: is12h() }).replace(/\s?(am|pm)$/i, (m) => m.toUpperCase())}</b>
        <span>{now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
      </div>
      <small className="lock-hint">Privacy cover · Tap or press any key to go back</small>
    </div>,
    document.body,
  );
}
