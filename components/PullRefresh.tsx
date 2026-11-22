'use client';
import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { canPull, PULL_AT, pullDist } from '@/lib/pullRefresh';

/** ↻ pull down at the top of a page to refresh: in the Android app and the installed home-screen app */
export function PullRefresh() {
  const [d, setD] = useState(0);
  const [busy, setBusy] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const dist = useRef(0);
  useEffect(() => {
    const standalone = typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches;
    if (!Capacitor.isNativePlatform() && !standalone) return;
    const down = (e: TouchEvent) => { start.current = e.touches.length === 1 && canPull(e.target) ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; dist.current = 0; };
    const move = (e: TouchEvent) => {
      const s = start.current;
      if (!s) return;
      const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y;
      // sideways, or scrolling up: not a pull
      if (dy <= 0 || Math.abs(dx) > dy) { if (dist.current) setD((dist.current = 0)); if (dy < -10 || Math.abs(dx) > 30) start.current = null; return; }
      dist.current = pullDist(dy);
      setD(dist.current);
    };
    const up = () => {
      if (start.current && dist.current >= PULL_AT) { setBusy(true); setD(PULL_AT); setTimeout(() => location.reload(), 150); }
      else setD((dist.current = 0));
      start.current = null;
    };
    window.addEventListener('touchstart', down, { passive: true });
    window.addEventListener('touchmove', move, { passive: true });
    window.addEventListener('touchend', up);
    window.addEventListener('touchcancel', up);
    return () => { window.removeEventListener('touchstart', down); window.removeEventListener('touchmove', move); window.removeEventListener('touchend', up); window.removeEventListener('touchcancel', up); };
  }, []);
  if (!d && !busy) return null;
  const ready = d >= PULL_AT;
  return (
    <div className={'ptr' + (busy ? ' busy' : '')} style={{ transform: `translate(-50%, ${d - 44}px)` }} role="status" aria-live="polite">
      <span className="ptr-ic" style={busy ? undefined : { transform: `rotate(${d * 3}deg)` }} aria-hidden="true">↻</span>
      <span className="ptr-t">{busy ? 'Refreshing…' : ready ? 'Release to refresh' : 'Pull to refresh'}</span>
    </div>
  );
}
