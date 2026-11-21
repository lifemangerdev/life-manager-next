'use client';
import { useEffect, useRef, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { useStore } from '@/lib/store';
import { RUN_KEY } from '@/lib/timerCore';
import { breathSession } from '@/lib/breath';
import { dndStep, isMedRun, medDndOn } from '@/lib/medDnd';

const Dnd = registerPlugin<any>('Dnd');
export const dndNative = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
/** has the app been allowed to change Do Not Disturb (null: not the Android app, or an older app without it) */
export async function dndAccess(): Promise<boolean | null> {
  if (!dndNative()) return null;
  try { return !!(await Dnd.status()).granted; } catch { return null; }
}
export const dndRequest = () => Dnd.request().catch(() => {});

/** runs on every page (ShellRuntime): turns DND on while you meditate, off after */
export function MeditationDnd() {
  const { S } = useStore();
  const run = S[RUN_KEY];
  const want = useRef(false);
  want.current = medDndOn(S.prof) && isMedRun(run);
  const on = useRef(false);
  // the app closed mid-session last time: put the phone's mode back (not while a meditation still runs)
  useEffect(() => { if (dndNative() && !want.current && !breathSession.on) Dnd.off().catch(() => {}); }, []);
  useEffect(() => {
    if (!dndNative()) return;
    const check = () => {
      const step = dndStep(on.current, want.current || (medDndOn(S.prof) && breathSession.on));
      if (!step) return;
      on.current = step === 'on';
      (step === 'on' ? Dnd.on() : Dnd.off()).catch(() => {});
    };
    check();
    const t = setInterval(check, 1500);
    return () => clearInterval(t);
  });
  return null;
}

/** 🧘 under Meditations: a nudge to allow DND access, until it's allowed */
export function MeditationDndNudge() {
  const { S } = useStore();
  const [access, setAccess] = useState<boolean | null>(null);
  useEffect(() => {
    const look = () => { dndAccess().then(setAccess); };
    look();
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);
  if (access !== false || !medDndOn(S.prof)) return null;
  return <p className="mu" style={{ margin: '6px 0 0', fontSize: 13 }}>🔕 To turn on Do Not Disturb while you meditate, <button type="button" className="lk" onClick={dndRequest}>allow Do Not Disturb access</button> for Life Manager.</p>;
}

/** ⚙️ Settings › 🔕 Do Not Disturb while meditating */
export function MeditationDndCard() {
  const { S, setKey } = useStore();
  const p = S.prof || {};
  const [access, setAccess] = useState<boolean | null>(null);
  useEffect(() => {
    const look = () => { dndAccess().then(setAccess); };
    look();
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);
  return (
    <>
      <label className="row" style={{ gap: 8, alignItems: 'center' }}>
        <input type="checkbox" checked={medDndOn(p)} onChange={(e) => setKey('prof', { ...p, medDnd: e.target.checked ? 'on' : 'off' })} />
        Turn on Do Not Disturb while I meditate (Android app)
      </label>
      <p className="mu" style={{ marginBottom: 0, fontSize: 13 }}>
        While a 🧘 meditation is open (Breath, Om or Silent) or the ⏱️ timer runs a meditation, the phone goes to Do Not Disturb (your own DND exceptions apply); when it ends, the phone goes back to how it was.
        {access === false ? null : access === null ? ' Works in the Android app.' : ' ✓ Allowed.'}
      </p>
      {access === false && medDndOn(p) ? (
        <p style={{ margin: '8px 0 0' }}>⚠️ Android needs your OK first: <button type="button" className="btn" onClick={dndRequest}>🔕 Allow Do Not Disturb access</button> <span className="mu" style={{ fontSize: 13 }}>then turn on Life Manager in the list.</span></p>
      ) : null}
    </>
  );
}
