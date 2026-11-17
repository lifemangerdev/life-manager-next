'use client';
import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { CD_KEY, fmtCountdownLen, fmtLeft, stopCountdown } from '@/lib/countdown';

/** ⏳ The running countdown, ticking in a chip (✕ cancels); at the end a "time's up" card with a chime and a buzz. */
export function Countdown() {
  const { S, setKey } = useStore();
  const run = S[CD_KEY];
  const [now, setNow] = useState(() => Date.now());
  const rang = useRef('');
  useEffect(() => {
    if (!run?.end) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [run?.end]);
  const left = run?.end ? new Date(run.end).getTime() - now : 0;
  const over = !!run?.end && left <= 0;
  useEffect(() => {
    if (!over || rang.current === run.end) return;
    rang.current = run.end;
    try { navigator.vibrate?.([300, 150, 300, 150, 600]); } catch {}
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      [0, 0.35, 0.7].forEach((at) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.25, ctx.currentTime + at); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + 0.3); o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + 0.3); });
    } catch {}
    if (document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try { new Notification(`⏰ ${run.name || 'Timer'}: time's up`, { body: `Your ${fmtCountdownLen(+run.mins || 0)} timer has finished.` }); } catch {}
    }
  }, [over, run?.end]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!run?.end) return null;
  if (over) return (
    <div className="mood-ask cd-done" role="alertdialog" aria-label="Timer finished">
      <div className="mood-ask-h"><b>⏰ {run.name || 'Timer'}: time’s up</b></div>
      <p style={{ margin: '4px 0 8px' }}>Your {fmtCountdownLen(+run.mins || 0)} timer has finished.</p>
      <div className="mood-ask-act"><button type="button" className="btn" onClick={() => stopCountdown(setKey)}>OK</button></div>
    </div>
  );
  return (
    <div className="cd-chip" role="timer" aria-live="off" aria-label={`${run.name || 'Timer'}: ${fmtLeft(left)} left`}>
      <span aria-hidden="true">⏳</span> <b>{fmtLeft(left)}</b> <span className="mu">{run.name || 'Timer'}</span>
      <button type="button" className="x" aria-label="Cancel the countdown" onClick={() => stopCountdown(setKey)}>✕</button>
    </div>
  );
}
