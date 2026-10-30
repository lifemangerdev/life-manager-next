'use client';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { today } from '@/lib/util';

/* ---------- ✨ Ask Claude: questions answered from your own Life Manager data ---------- */

// never sent: secrets and ID numbers, and big binary fields (photos, files)
const SECRET = new Set(['pw', 'cvv', 'card', 'acc', 'no', 'pin', 'gmapsKey', 'password', 'otp', 'vault']);
const BINARY = new Set(['photo', 'logo', 'att', 'cert', 'data', 'th', 'cover', 'img']);
const plain = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const clean = (v: any): any => {
  if (Array.isArray(v)) return v.map(clean);
  if (!v || typeof v !== 'object') return v;
  const out: Record<string, any> = {};
  for (const [k, x] of Object.entries(v)) {
    if (SECRET.has(k) || BINARY.has(k) || x === '' || x == null || (Array.isArray(x) && !x.length)) continue;
    out[k === 'html' ? 'text' : k] = k === 'html' && typeof x === 'string' ? plain(x) : clean(x);
  }
  return out;
};

/** Everything the user has added or edited, minus secrets and files, as compact JSON. */
const snapshot = (S: any) => {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(S || {})) {
    if (k.startsWith('_') || k === 'ttRun') continue;
    const c = clean(v);
    if (c && (!Array.isArray(c) || c.length) && (typeof c !== 'object' || Object.keys(c).length)) out[k] = c;
  }
  return JSON.stringify(out);
};

// the website answers; the Android app (its own static copy) asks the website
const ENDPOINT = () => ((window as any).Capacitor?.isNativePlatform?.() ? 'https://life-manager-next.vercel.app/api/ask' : '/api/ask');

type Msg = { role: 'user' | 'assistant'; content: string };

export function AskClaude() {
  const { S } = useStore();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const end = useRef<HTMLDivElement>(null);
  // 🎤 speak the question (the browser's speech recognition; Chrome / Edge / Safari / Android)
  const [listening, setListening] = useState(false);
  const rec = useRef<any>(null);
  const SR = typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null;
  const voice = () => {
    if (listening) { rec.current?.stop(); return; }
    if (!SR) return;
    const r = new SR();
    r.lang = navigator.language || 'en-IN';
    r.interimResults = true;
    r.continuous = false;
    const before = q.trim();
    r.onresult = (e: any) => {
      const said = Array.from(e.results).map((x: any) => x[0].transcript).join('');
      setQ((before ? before + ' ' : '') + said);
    };
    r.onerror = (e: any) => { if (e.error === 'not-allowed') setErr('Allow the microphone for this site to ask by voice.'); };
    r.onend = () => setListening(false);
    rec.current = r;
    setErr('');
    setListening(true);
    r.start();
  };
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, busy]);

  const ask = async (e?: FormEvent) => {
    e?.preventDefault();
    const text = q.trim();
    if (!text || busy) return;
    const next: Msg[] = [...msgs, { role: 'user', content: text }];
    setMsgs(next); setQ(''); setErr(''); setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const r = await fetch(ENDPOINT(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
        body: JSON.stringify({ messages: next, data: snapshot(S), today: today() }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.answer) throw new Error(d.error || `Something went wrong (${r.status}).`);
      setMsgs([...next, { role: 'assistant', content: d.answer }]);
    } catch (x: any) {
      setErr(x?.message || 'Couldn’t reach Claude. Try again.');
      setMsgs(msgs); setQ(text); // put the question back to retry
    } finally { setBusy(false); }
  };

  return (
    <>
      <button type="button" className="ask-fab" onClick={() => setOpen(!open)} title="Ask Claude about your data" aria-expanded={open}>✨ Ask Claude</button>
      {open ? (
        <div className="ask-panel" role="dialog" aria-label="Ask Claude">
          <div className="ask-hd">
            <b>✨ Ask Claude</b>
            <span>
              {msgs.length ? <button type="button" className="fclear" onClick={() => { setMsgs([]); setErr(''); }}>New chat</button> : null}
              <button type="button" className="x" aria-label="Close" onClick={() => setOpen(false)}>✕</button>
            </span>
          </div>
          <div className="ask-body">
            {!msgs.length ? (
              <div className="mu" style={{ fontSize: 13 }}>
                Ask anything about what you’ve added in Life Manager — Claude answers only from your own data.
                <div className="ask-eg">
                  {['How much did I spend on food this month?', 'Which habits did I miss most this week?', 'What tasks are overdue?', 'How am I doing on my goals?'].map((x) => (
                    <button key={x} type="button" className="tag" onClick={() => setQ(x)}>{x}</button>
                  ))}
                </div>
                <small>Passwords, card, bank-account and ID numbers, and photos are never sent.</small>
              </div>
            ) : null}
            {msgs.map((m, i) => <div key={i} className={'ask-msg ' + m.role}>{m.content}</div>)}
            {busy ? <div className="ask-msg assistant mu">Thinking…</div> : null}
            {err ? <p role="alert" style={{ color: 'var(--rd)', fontSize: 13, margin: 0 }}>{err}</p> : null}
            <div ref={end} />
          </div>
          <form className="ask-in" onSubmit={ask}>
            <textarea value={q} rows={2} placeholder="Ask about your tasks, money, habits, goals…" onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(); } }} />
            {SR ? <button type="button" className={'fclear ask-mic' + (listening ? ' on' : '')} onClick={voice} title={listening ? 'Stop listening' : 'Ask by voice'} aria-label={listening ? 'Stop listening' : 'Ask by voice'} aria-pressed={listening}>{listening ? '⏺' : '🎤'}</button> : null}
            <button className="btn" disabled={busy || !q.trim()}>Ask</button>
          </form>
        </div>
      ) : null}
    </>
  );
}
