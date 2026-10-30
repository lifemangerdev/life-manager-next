'use client';
import { useEffect, useRef, useState } from 'react';
import { attDB } from '@/lib/store';

export const MAX_VOICE_SECONDS = 600;
export type VoiceClip = { id: string; name: string; type: string; secs: number; data?: string };
export const fmtSecs = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// what this browser can record: Android and desktop use WebM, iPhones MP4
const mimeType = () => ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) || '';
const toDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(b); });

/** 🎙️ Records one clip at a time, on this device; `onDone` gets it when you stop. */
export function VoiceRecorder({ onDone }: { onDone: (c: VoiceClip) => void }) {
  const [secs, setSecs] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const rec = useRef<MediaRecorder | null>(null);
  const started = useRef(0);
  const timer = useRef<any>(null);
  const stream = useRef<MediaStream | null>(null);
  const release = () => { clearInterval(timer.current); stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; };
  useEffect(() => () => { if (rec.current?.state === 'recording') { rec.current.onstop = null; rec.current.stop(); } release(); }, []);
  const stop = () => { if (rec.current?.state === 'recording') rec.current.stop(); };
  const start = async () => {
    setErr('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setErr('This browser can’t record audio.'); return; }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = mimeType(), r = new MediaRecorder(stream.current, type ? { mimeType: type } : undefined), parts: Blob[] = [];
      r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      r.onstop = async () => {
        const length = Math.max(1, Math.round((Date.now() - started.current) / 1000));
        release(); setSecs(null);
        const blob = new Blob(parts, { type: r.mimeType || type || 'audio/webm' });
        if (!blob.size) { setErr('Nothing was recorded. Try again.'); return; }
        onDone({ id: `voice-${Date.now()}`, name: `Voice note ${fmtSecs(length)}`, type: blob.type, secs: length, data: await toDataUrl(blob) });
      };
      rec.current = r;
      started.current = Date.now();
      r.start();
      setSecs(0);
      timer.current = setInterval(() => {
        const s = Math.round((Date.now() - started.current) / 1000);
        setSecs(s);
        if (s >= MAX_VOICE_SECONDS) stop();
      }, 500);
    } catch (e: any) {
      release();
      setErr(e?.name === 'NotAllowedError' ? 'Allow the microphone for this app, then try again.' : 'Couldn’t start recording. Check your microphone.');
    }
  };
  return (
    <span className="voice-rec">
      {secs === null
        ? <button type="button" className="fclear" onClick={start}>🎙️ Record voice note</button>
        : <button type="button" className="fclear voice-on" onClick={stop}>⏹ Stop {fmtSecs(secs)} / {fmtSecs(MAX_VOICE_SECONDS)}</button>}
      {err ? <small role="alert" style={{ color: 'var(--rd)' }}>{err}</small> : null}
    </span>
  );
}

/** Plays a clip, fetching a saved one only when it's first wanted. */
export function VoicePlayer({ clip, onRemove }: { clip: VoiceClip; onRemove?: () => void }) {
  const [src, setSrc] = useState(clip.data || '');
  const [state, setState] = useState<'' | 'loading' | 'failed'>('');
  const load = async () => {
    setState('loading');
    try { const a = await attDB.get(clip.id); if (a?.data) { setSrc(a.data); setState(''); } else setState('failed'); } catch { setState('failed'); }
  };
  return (
    <span className="voice-clip" onClick={(e) => e.stopPropagation()}>
      {src ? <audio controls autoPlay={!clip.data} src={src} preload="metadata" /> : <button type="button" className="fclear" disabled={state === 'loading'} onClick={load}>▶ {state === 'loading' ? 'Loading…' : `Play ${fmtSecs(clip.secs)}`}</button>}
      {state === 'failed' ? <small style={{ color: 'var(--rd)' }}>Couldn’t load it</small> : null}
      {onRemove ? <button type="button" className="x" aria-label="Remove voice note" onClick={onRemove}>✕</button> : null}
    </span>
  );
}
